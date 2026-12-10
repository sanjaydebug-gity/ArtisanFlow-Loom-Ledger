import { Router } from 'express';
import { z } from 'zod';
import {
  AdvanceModel,
  AttendanceRecordModel,
  ClusterModel,
  ClusterRegistrationModel,
  MemberModel,
  OrganizationModel,
  SkillModel,
  UserModel,
  VillageModel,
  WorkLogModel,
  WorkshopModel,
} from '../../db/models/index.js';
import { getEnv } from '../../config/env.js';
import { requireAuth, signAccessToken } from '../../middleware/auth.js';
import { checkRoleHasPermission, requirePermission } from '../../middleware/rbac.js';
import { assertRecordClusterAccess, buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { recordAudit } from '../../middleware/rateLimitAndAudit.js';
import { validate } from '../../middleware/validate.js';
import { decryptField, encryptField, maskAadhaarLikeId, maskLast4, maskPhone, maskUpi } from '../../utils/crypto.js';
import { paiseToRupees, rupeesToPaise } from '../../utils/money.js';
import { serializeMember } from '../../utils/dto.js';
import { AppError, parsePagination, sendSuccess } from '../../utils/response.js';
import { nextEntitySeq } from '../../utils/tx.js';
import { streamSimplePdf } from '../../services/pdf.service.js';
import { uploadMiddleware, storageService } from '../../services/storage.service.js';

export const clustersRouter = Router();

clustersRouter.get('/orgs', requireAuth, async (_req, res) => {
  const orgs = await OrganizationModel.find().lean();
  return sendSuccess(res, orgs);
});

clustersRouter.patch('/orgs/:orgId', requireAuth, requirePermission('settings:write'), async (req, res) => {
  const updated = await OrganizationModel.findOneAndUpdate({ id: req.params.orgId }, req.body, { new: true }).lean();
  return sendSuccess(res, updated);
});

clustersRouter.get('/clusters', requireAuth, clusterScope, async (req, res) => {
  let query: Record<string, unknown> = {};
  if (req.user!.role !== 'super_admin' && req.user!.role !== 'auditor' && req.user!.role !== 'buyer') {
    const userDoc = await UserModel.findOne({ id: req.user!.id }).select('clusterIds').lean();
    const allowedIds = Array.from(new Set([...(req.user!.clusterIds ?? []), ...((userDoc?.clusterIds as string[]) ?? [])]));
    req.user!.clusterIds = allowedIds;
    query = { $or: [{ id: { $in: allowedIds } }, { createdBy: req.user!.id }] };
  }
  const clusters = await ClusterModel.find(query).sort({ id: 1 }).lean();
  return sendSuccess(res, clusters);
});

clustersRouter.post(
  '/clusters',
  requireAuth,
  requirePermission('clusters:write'),
  validate({
    body: z.object({
      name: z.string().trim().min(2),
      code: z.string().trim().min(2),
      craft: z.enum(['handloom', 'pottery', 'woodcraft']),
      state: z.string().trim().min(2),
      district: z.string().trim().optional().default('District'),
      coordinatorName: z.string().trim().optional().default('Cluster Coordinator'),
    }),
  }),
  async (req, res, next) => {
    try {
      const seq = await nextEntitySeq('CLUSTER', await ClusterModel.countDocuments());
      const clusterId = `CL-${String(seq).padStart(2, '0')}`;
      const created = await ClusterModel.create({
        id: clusterId,
        orgId: 'ORG-01',
        ...req.body,
        district: req.body.district || req.body.state,
        emblem: req.body.craft === 'handloom' ? 'loom' : req.body.craft === 'pottery' ? 'kiln' : 'chisel',
        giTagStatus: 'APPLIED',
        certifications: ['Cluster Verified'],
        membersCount: 0,
        villagesCount: 1,
        workshopsCount: 1,
        activeOrdersCount: 0,
        lat: 12.83,
        lng: 79.7,
        geoFenceMeters: 250,
        createdBy: req.user!.id,
      });

      // Grant immediate access to the creating user and refresh access cookie clusterIds
      await UserModel.updateOne({ id: req.user!.id }, { $addToSet: { clusterIds: clusterId } });
      const updatedClusterIds = Array.from(new Set([...(req.user!.clusterIds ?? []), clusterId]));
      req.user!.clusterIds = updatedClusterIds;
      const newAccess = signAccessToken({
        id: req.user!.id,
        email: req.user!.email,
        name: req.user!.name,
        role: req.user!.role,
        clusterIds: updatedClusterIds,
        memberId: req.user!.memberId,
        impersonatorId: req.user!.impersonatorId,
        sessionId: req.user!.sessionId,
      });
      res.cookie('af_access', newAccess, {
        httpOnly: true,
        secure: getEnv().NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 15 * 60 * 1000,
      });

      return sendSuccess(res, created.toObject(), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

clustersRouter.get('/clusters/:clusterId/map', requireAuth, clusterScope, async (req, res, next) => {
  try {
    assertRecordClusterAccess(req, String(req.params.clusterId));
    const cluster = await ClusterModel.findOne({ id: req.params.clusterId }).lean();
    if (!cluster) throw new AppError('NOT_FOUND', 'Cluster not found', 404);
    const [villages, workshops] = await Promise.all([
      VillageModel.find({ clusterId: cluster.id }).lean(),
      WorkshopModel.find({ clusterId: cluster.id }).lean(),
    ]);
    return sendSuccess(res, { cluster, villages, workshops });
  } catch (err) {
    next(err);
  }
});

clustersRouter.get('/villages', requireAuth, clusterScope, async (req, res) => {
  const rows = await VillageModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(res, rows);
});

clustersRouter.get('/workshops', requireAuth, clusterScope, async (req, res) => {
  const rows = await WorkshopModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(res, rows);
});

clustersRouter.post('/cluster-registrations', async (req, res) => {
  const count = await ClusterRegistrationModel.countDocuments();
  const created = await ClusterRegistrationModel.create({
    id: `REG-2026-${String(count + 1).padStart(3, '0')}`,
    clusterName: String(req.body?.clusterName ?? 'New Cluster'),
    craft: String(req.body?.craft ?? 'handloom'),
    state: String(req.body?.state ?? 'Tamil Nadu'),
    membersCount: Number(req.body?.membersCount ?? 25),
    upiIdMasked: req.body?.upiId ? maskUpi(String(req.body.upiId)) : undefined,
    status: 'Pending Review',
  });
  return sendSuccess(res, created.toObject(), undefined, 201);
});

clustersRouter.get('/cluster-registrations/:id', async (req, res) => {
  const doc = await ClusterRegistrationModel.findOne({ id: req.params.id }).lean();
  return sendSuccess(res, doc ?? { id: req.params.id, status: 'Under Review' });
});

// -------------------- MEMBERS --------------------
clustersRouter.get('/members', requireAuth, clusterScope, requirePermission('members:read'), async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query as Record<string, unknown>);
  const filter = buildClusterQuery(req);
  if (typeof req.query.status === 'string') filter.status = req.query.status;
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    filter.name = { $regex: req.query.q.trim(), $options: 'i' };
  }
  const [rows, total] = await Promise.all([
    MemberModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    MemberModel.countDocuments(filter),
  ]);
  return sendSuccess(res, rows.map(serializeMember), { page, limit, total });
});

clustersRouter.post(
  '/members',
  requireAuth,
  clusterScope,
  requirePermission('members:create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      mobile: z.string().min(10),
      clusterId: z.string().default('CL-01'),
      craftRole: z.string().default('Pit-Loom Weaver'),
      payType: z.enum(['piece_rate', 'daily', 'monthly', 'hybrid']).default('piece_rate'),
      dailyBaseRate: z.coerce.number().positive().default(500),
      gender: z.enum(['F', 'M', 'O']).default('F'),
      age: z.coerce.number().int().min(18).max(80).default(30),
    }),
  }),
  async (req, res, next) => {
    try {
      const seq = await nextEntitySeq('MEMBER', await MemberModel.countDocuments());
      const id = `ART-${String(seq).padStart(3, '0')}`;
      const created = await MemberModel.create({
        id,
        code: `${req.body.clusterId}-${String(seq).padStart(3, '0')}`,
        clusterId: req.body.clusterId,
        villageId: 'V-01',
        workshopId: 'WS-01',
        name: req.body.name,
        gender: req.body.gender,
        age: req.body.age,
        phone: req.body.mobile,
        phoneMasked: maskPhone(req.body.mobile),
        craftRole: req.body.craftRole,
        primaryCraft: req.body.clusterId === 'CL-02' ? 'pottery' : req.body.clusterId === 'CL-03' ? 'woodcraft' : 'handloom',
        payType: req.body.payType,
        dailyBaseRatePaise: rupeesToPaise(req.body.dailyBaseRate),
        skillLevel: 'novice',
        skills: [{ stageId: 'ST-WEAVE', stageName: 'Weaving', level: 2 }],
        certifications: ['Cluster Verified'],
        bankAccountEnc: encryptField('320100999999'),
        bankAccountMasked: maskLast4('320100999999'),
        upiIdEnc: encryptField(`artisan${seq}@okaxis`),
        upiIdMasked: maskUpi(`artisan${seq}@okaxis`),
        aadhaarMasked: maskAadhaarLikeId('548920119999'),
        joinedDate: new Date().toISOString().slice(0, 10),
        status: 'active',
        consentSigned: true,
        avatarColor: '#2E3A8C',
        createdBy: req.user!.id,
      });
      await ClusterModel.updateOne({ id: req.body.clusterId }, { $inc: { membersCount: 1 } });
      return sendSuccess(res, serializeMember(created.toObject()), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

clustersRouter.get('/members/:memberId', requireAuth, requirePermission('members:read'), async (req, res, next) => {
  try {
    const m = await MemberModel.findOne({ id: req.params.memberId }).lean();
    if (!m) throw new AppError('NOT_FOUND', 'Artisan not found', 404);
    assertRecordClusterAccess(req, m.clusterId);
    return sendSuccess(res, serializeMember(m));
  } catch (err) {
    next(err);
  }
});

clustersRouter.post('/members/:memberId/reveal', requireAuth, async (req, res, next) => {
  try {
    const canReveal = await checkRoleHasPermission(req.user!.role, 'pii:reveal');
    if (!canReveal) throw new AppError('FORBIDDEN', 'Permission pii:reveal required', 403);
    const m = await MemberModel.findOne({ id: req.params.memberId }).lean();
    if (!m) throw new AppError('NOT_FOUND', 'Artisan not found', 404);
    assertRecordClusterAccess(req, m.clusterId);
    await recordAudit({
      req,
      action: 'REVEALED_MASKED_BANK_ACCOUNT',
      entityType: 'ArtisanMember',
      entityId: m.id,
      clusterId: m.clusterId,
    });
    return sendSuccess(res, {
      bankAccount: m.bankAccountEnc ? decryptField(m.bankAccountEnc) : m.bankAccountMasked,
      upiId: m.upiIdEnc ? decryptField(m.upiIdEnc) : m.upiIdMasked,
      phone: m.phone,
    });
  } catch (err) {
    next(err);
  }
});

clustersRouter.post('/members/:memberId/photo', requireAuth, uploadMiddleware.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError('VALIDATION_ERROR', 'Photo file is required', 400);
    const saved = await storageService.saveFile(req.file.originalname, req.file.buffer);
    await MemberModel.updateOne({ id: req.params.memberId }, { $set: { photoUrl: saved.url } });
    return sendSuccess(res, { photoUrl: saved.url });
  } catch (err) {
    next(err);
  }
});

clustersRouter.get('/members/:memberId/earnings', requireAuth, async (req, res) => {
  const [logs, advances] = await Promise.all([
    WorkLogModel.find({ memberId: req.params.memberId }).sort({ loggedAt: -1 }).limit(30).lean(),
    AdvanceModel.find({ memberId: req.params.memberId }).lean(),
  ]);
  const totalPaise = logs.filter((l) => l.approvalStatus === 'approved').reduce((a, b) => a + (b.amountPaise ?? 0), 0);
  const pendingPaise = logs.filter((l) => l.approvalStatus === 'pending').reduce((a, b) => a + (b.amountPaise ?? 0), 0);
  return sendSuccess(res, {
    totalEarned: paiseToRupees(totalPaise),
    pendingAmount: paiseToRupees(pendingPaise),
    logs: logs.map((l) => ({
      ...l,
      pieceRate: paiseToRupees(l.pieceRatePaise ?? 0),
      amount: paiseToRupees(l.amountPaise ?? 0),
    })),
    advances: advances.map((a) => ({
      ...a,
      amount: paiseToRupees(a.amountPaise ?? 0),
      outstanding: paiseToRupees(a.outstandingPaise ?? 0),
      installmentPerPeriod: paiseToRupees(a.installmentPerPeriodPaise ?? 0),
    })),
  });
});

clustersRouter.get('/members/:memberId/attendance', requireAuth, async (req, res) => {
  const recs = await AttendanceRecordModel.find({ memberId: req.params.memberId }).sort({ date: -1 }).limit(90).lean();
  return sendSuccess(res, recs);
});

clustersRouter.get('/members/:memberId/id-card', requireAuth, async (req, res, next) => {
  try {
    const m = await MemberModel.findOne({ id: req.params.memberId }).lean();
    if (!m) throw new AppError('NOT_FOUND', 'Artisan not found', 404);
    streamSimplePdf(res, `id-card-${m.code}.pdf`, `Artisan ID Card — ${m.name}`, [
      { label: 'Member Code', value: m.code },
      { label: 'Cluster', value: m.clusterId },
      { label: 'Craft Role', value: m.craftRole ?? 'Artisan' },
      { label: 'Skill Tier', value: m.skillLevel },
      { label: 'QR Gate Token', value: `QR-${m.id}` },
    ]);
  } catch (err) {
    next(err);
  }
});

clustersRouter.get('/skills', requireAuth, async (_req, res) => {
  const skills = await SkillModel.find().lean();
  return sendSuccess(res, skills);
});
