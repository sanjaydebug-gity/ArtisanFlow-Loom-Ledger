import { Router } from 'express';
import { z } from 'zod';
import {
  AttendanceAnomalyModel,
  AttendanceExceptionModel,
  AttendanceRecordModel,
  BonusRuleModel,
  HolidayModel,
  LeaveRequestModel,
  PieceRateModel,
  ShiftModel,
  TeamTaskModel,
  WorkLogDisputeModel,
  WorkLogModel,
  WorkshopModel,
} from '../../db/models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/rbac.js';
import { assertRecordClusterAccess, buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { idempotency } from '../../middleware/idempotency.js';
import { validate } from '../../middleware/validate.js';
import { haversineDistanceMeters, todayIsoDateIST } from '../../utils/dates.js';
import { rupeesToPaise } from '../../utils/money.js';
import { serializeWorkLog } from '../../utils/dto.js';
import { AppError, parsePagination, sendSuccess } from '../../utils/response.js';

export const attendanceWorklogsRouter = Router();

// -------------------- ATTENDANCE --------------------
attendanceWorklogsRouter.get('/attendance/live', requireAuth, clusterScope, async (req, res) => {
  const today = todayIsoDateIST();
  const rows = await AttendanceRecordModel.find(buildClusterQuery(req, { date: today })).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows);
});

attendanceWorklogsRouter.get('/attendance/register', requireAuth, clusterScope, async (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : todayIsoDateIST();
  const rows = await AttendanceRecordModel.find(buildClusterQuery(req, { date })).lean();
  return sendSuccess(res, rows);
});

attendanceWorklogsRouter.get('/attendance/heatmap/:memberId', requireAuth, async (req, res) => {
  const rows = await AttendanceRecordModel.find({ memberId: req.params.memberId }).sort({ date: -1 }).limit(90).lean();
  return sendSuccess(res, rows);
});

attendanceWorklogsRouter.get('/attendance/anomalies', requireAuth, clusterScope, async (req, res) => {
  const rows = await AttendanceRecordModel.find(buildClusterQuery(req, { anomalyFlag: { $exists: true, $ne: null } })).limit(50).lean();
  return sendSuccess(res, rows);
});

attendanceWorklogsRouter.post(
  '/attendance/check-in',
  requireAuth,
  clusterScope,
  requirePermission('attendance:checkin'),
  idempotency({ required: false }),
  validate({
    body: z.object({
      memberId: z.string().default('ART-001'),
      memberName: z.string().default('Artisan'),
      clusterId: z.string().default('CL-01'),
      workshopId: z.string().default('WS-01'),
      method: z.enum(['geo_selfie', 'qr_gate', 'manual', 'biometric', 'offline_sync']).default('geo_selfie'),
      lat: z.number().optional(),
      lng: z.number().optional(),
      selfieHash: z.string().optional(),
      withinGeoFence: z.boolean().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const today = todayIsoDateIST();
      const existing = await AttendanceRecordModel.findOne({ memberId: req.body.memberId, date: today });
      if (existing && existing.checkInTime) {
        throw new AppError('CONFLICT', 'Artisan has already checked in today', 409);
      }

      const workshop = await WorkshopModel.findOne({ id: req.body.workshopId }).lean();
      let withinGeoFence = req.body.withinGeoFence ?? true;
      let anomalyFlag: string | undefined;

      if (workshop?.lat && workshop?.lng && typeof req.body.lat === 'number' && typeof req.body.lng === 'number') {
        const dist = haversineDistanceMeters(req.body.lat, req.body.lng, workshop.lat, workshop.lng);
        const radius = workshop.geoFenceMeters ?? 250;
        if (dist > radius) {
          withinGeoFence = false;
          anomalyFlag = `Checked in ${dist}m outside workshop geo-fence (limit ${radius}m)`;
        }
      }

      if (req.body.selfieHash) {
        const duplicateSelfie = await AttendanceRecordModel.findOne({
          date: today,
          selfieHash: req.body.selfieHash,
          memberId: { $ne: req.body.memberId },
        }).lean();
        if (duplicateSelfie) {
          anomalyFlag = `Buddy-punching check: selfie hash matches ${duplicateSelfie.memberName}`;
        }
      }

      const rec = await AttendanceRecordModel.findOneAndUpdate(
        { memberId: req.body.memberId, date: today },
        {
          $set: {
            id: `ATT-${today}-${req.body.memberId}`,
            memberId: req.body.memberId,
            memberName: req.body.memberName,
            clusterId: req.body.clusterId,
            workshopId: req.body.workshopId,
            date: today,
            checkInTime: new Date().toISOString(),
            method: req.body.method,
            status: 'present',
            withinGeoFence,
            selfieHash: req.body.selfieHash,
            anomalyFlag,
            createdBy: req.user!.id,
          },
        },
        { new: true, upsert: true },
      ).lean();

      if (anomalyFlag) {
        await AttendanceAnomalyModel.create({
          id: `ANOM-${Date.now()}`,
          memberId: req.body.memberId,
          clusterId: req.body.clusterId,
          date: today,
          reason: anomalyFlag,
          resolved: false,
        });
      }

      return sendSuccess(res, rec, undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

attendanceWorklogsRouter.post('/attendance/check-out', requireAuth, async (req, res) => {
  const today = todayIsoDateIST();
  const rec = await AttendanceRecordModel.findOneAndUpdate(
    { memberId: String(req.body?.memberId || req.user!.memberId || 'ART-001'), date: today },
    { $set: { checkOutTime: new Date().toISOString() } },
    { new: true },
  ).lean();
  return sendSuccess(res, rec ?? { checkedOut: true, time: new Date().toISOString() });
});

attendanceWorklogsRouter.get('/shifts', requireAuth, async (req, res) => {
  return sendSuccess(res, await ShiftModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.get('/holidays', requireAuth, async (req, res) => {
  return sendSuccess(res, await HolidayModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.get('/leaves', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await LeaveRequestModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.post('/leaves', requireAuth, async (req, res) => {
  const doc = await LeaveRequestModel.create({
    id: `LVE-${Date.now()}`,
    memberId: req.body?.memberId ?? req.user!.memberId ?? 'ART-001',
    clusterId: req.body?.clusterId ?? req.user!.clusterIds[0] ?? 'CL-01',
    type: req.body?.type ?? 'festival',
    date: req.body?.date ?? todayIsoDateIST(),
    reason: req.body?.reason ?? '',
    status: 'pending',
  });
  return sendSuccess(res, doc.toObject(), undefined, 201);
});
attendanceWorklogsRouter.get('/attendance/exceptions', requireAuth, async (req, res) => {
  return sendSuccess(res, await AttendanceExceptionModel.find(buildClusterQuery(req)).lean());
});

// -------------------- WORK TRACKING --------------------
attendanceWorklogsRouter.get('/work-logs', requireAuth, clusterScope, requirePermission('worklogs:read'), async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query as Record<string, unknown>);
  const filter = buildClusterQuery(req);
  if (typeof req.query.status === 'string') filter.approvalStatus = req.query.status;
  const [rows, total] = await Promise.all([
    WorkLogModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    WorkLogModel.countDocuments(filter),
  ]);
  return sendSuccess(res, rows.map(serializeWorkLog), { page, limit, total });
});

attendanceWorklogsRouter.post(
  '/work-logs',
  requireAuth,
  clusterScope,
  requirePermission('worklogs:create'),
  idempotency({ required: false }),
  validate({
    body: z.object({
      memberId: z.string().default('ART-001'),
      memberName: z.string().default('Artisan'),
      clusterId: z.string().default('CL-01'),
      workOrderId: z.string().default('WO-0001'),
      woNumber: z.string().default('WO-26-0001'),
      productName: z.string().default('Handcrafted Item'),
      stage: z.string().default('Weaving'),
      quantity: z.coerce.number().positive(),
      unit: z.string().default('piece'),
      pieceRate: z.coerce.number().nonnegative(),
      qualityGrade: z.enum(['A', 'B', 'C']).default('A'),
    }),
  }),
  async (req, res) => {
    const pieceRatePaise = rupeesToPaise(req.body.pieceRate);
    const amountPaise = Math.round(req.body.quantity * pieceRatePaise);
    const created = await WorkLogModel.create({
      id: `WL-${Date.now()}`,
      ...req.body,
      pieceRatePaise,
      amountPaise,
      workDate: todayIsoDateIST(),
      loggedAt: new Date(),
      approvalStatus: 'pending',
      createdBy: req.user!.id,
    });
    return sendSuccess(res, serializeWorkLog(created.toObject()), undefined, 201);
  },
);

attendanceWorklogsRouter.patch(
  '/work-logs/:id/approve',
  requireAuth,
  requirePermission('worklogs:approve'),
  async (req, res, next) => {
    try {
      const wl = await WorkLogModel.findOne({ id: req.params.id });
      if (!wl) throw new AppError('NOT_FOUND', 'Work log not found', 404);
      assertRecordClusterAccess(req, wl.clusterId);
      if (wl.approvalStatus === 'approved') {
        throw new AppError('INVALID_STATE_TRANSITION', 'Approved work log is immutable; use reversal', 409);
      }
      wl.approvalStatus = 'approved';
      wl.updatedBy = req.user!.id;
      await wl.save();
      return sendSuccess(res, serializeWorkLog(wl.toObject()));
    } catch (err) {
      next(err);
    }
  },
);

attendanceWorklogsRouter.patch(
  '/work-logs/:id/reverse',
  requireAuth,
  requirePermission('worklogs:approve'),
  async (req, res, next) => {
    try {
      const orig = await WorkLogModel.findOne({ id: req.params.id });
      if (!orig) throw new AppError('NOT_FOUND', 'Work log not found', 404);
      assertRecordClusterAccess(req, orig.clusterId);
      if (orig.approvalStatus !== 'approved') {
        throw new AppError('INVALID_STATE_TRANSITION', 'Only approved logs can be reversed', 400);
      }
      const reversal = await WorkLogModel.create({
        id: `WL-REV-${Date.now()}`,
        memberId: orig.memberId,
        memberName: orig.memberName,
        clusterId: orig.clusterId,
        workOrderId: orig.workOrderId,
        woNumber: orig.woNumber,
        productName: orig.productName,
        stage: orig.stage,
        quantity: -Math.abs(orig.quantity),
        unit: orig.unit,
        pieceRatePaise: orig.pieceRatePaise,
        amountPaise: -Math.abs(orig.amountPaise),
        qualityGrade: orig.qualityGrade,
        workDate: todayIsoDateIST(),
        loggedAt: new Date(),
        approvalStatus: 'approved',
        reversedFromId: orig.id,
        createdBy: req.user!.id,
      });
      return sendSuccess(res, serializeWorkLog(reversal.toObject()), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

attendanceWorklogsRouter.post(
  '/work-logs/bulk-approve',
  requireAuth,
  requirePermission('worklogs:approve'),
  async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
    const result = await WorkLogModel.updateMany(
      { id: { $in: ids }, approvalStatus: 'pending' },
      { $set: { approvalStatus: 'approved', updatedBy: req.user!.id } },
    );
    return sendSuccess(res, { approvedCount: result.modifiedCount });
  },
);

attendanceWorklogsRouter.get('/piece-rates', requireAuth, async (req, res) => {
  return sendSuccess(res, await PieceRateModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.get('/bonus-rules', requireAuth, async (req, res) => {
  return sendSuccess(res, await BonusRuleModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.get('/team-tasks', requireAuth, async (req, res) => {
  return sendSuccess(res, await TeamTaskModel.find(buildClusterQuery(req)).lean());
});
attendanceWorklogsRouter.get('/work-logs/:id/disputes', requireAuth, async (req, res) => {
  return sendSuccess(res, await WorkLogDisputeModel.find({ workLogId: req.params.id }).lean());
});
