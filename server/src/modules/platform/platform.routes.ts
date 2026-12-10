import { Router } from 'express';
import mongoose from 'mongoose';
import {
  AiFeedbackModel,
  AiSuggestionModel,
  AnnouncementModel,
  AttendanceRecordModel,
  AuditLogModel,
  B2bRfqModel,
  BroadcastModel,
  CartModel,
  ChannelModel,
  ClusterModel,
  CourseModel,
  DispatchPlanModel,
  FeatureFlagModel,
  GrievanceModel,
  HelpArticleModel,
  InspectionModel,
  MaterialModel,
  MemberModel,
  NotificationModel,
  OrderModel,
  PayPeriodModel,
  PollModel,
  ProductModel,
  ReviewModel,
  RoleModel,
  ShipmentModel,
  TicketModel,
  TraceabilityCodeModel,
  UserModel,
  WishlistModel,
  WorkLogModel,
  WorkOrderModel,
} from '../../db/models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/rbac.js';
import { buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { idempotency } from '../../middleware/idempotency.js';
import { paiseToRupees } from '../../utils/money.js';
import { todayIsoDateIST } from '../../utils/dates.js';
import { serializeProduct } from '../../utils/dto.js';
import { sendSuccess } from '../../utils/response.js';
import { callAiService } from '../../services/ai.client.js';
import { streamExcelWorkbook } from '../../services/excel.service.js';
import { streamSimplePdf } from '../../services/pdf.service.js';
import { createPaymentIntent } from '../../services/providers.service.js';

export const platformRouter = Router();

// -------------------- SYSTEM & SYNC --------------------
const healthPayload = () => ({
  status: 'ok',
  db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  database: mongoose.connection.name || 'artisanflow',
  mode: 'live',
  timestamp: new Date().toISOString(),
});

platformRouter.get('/health', (_req, res) => sendSuccess(res, healthPayload()));
platformRouter.get('/system/health', (_req, res) => sendSuccess(res, healthPayload()));
platformRouter.get('/version', (_req, res) => sendSuccess(res, { version: '1.0.0', apiContract: 'v1' }));

platformRouter.get('/me/offline-manifest', requireAuth, clusterScope, async (req, res) => {
  const [workOrders, members, products] = await Promise.all([
    WorkOrderModel.find(buildClusterQuery(req)).limit(25).lean(),
    MemberModel.find(buildClusterQuery(req)).limit(40).lean(),
    ProductModel.find(buildClusterQuery(req)).limit(25).lean(),
  ]);
  return sendSuccess(res, { cachedAt: new Date().toISOString(), workOrders, members, products });
});

platformRouter.post('/sync', requireAuth, idempotency({ required: false }), async (req, res) => {
  const items = Array.isArray(req.body?.items)
    ? (req.body.items as Array<{ id?: string; clientId?: string; entityType?: string; type?: string; payload: Record<string, any> }>)
    : [];

  const results = [];
  for (const item of items) {
    const id = item.id ?? item.clientId ?? `SYNC-${Date.now()}`;
    const kind = item.entityType ?? item.type ?? 'work_log';
    const payload = item.payload ?? {};

    if (payload.simulateConflict && !payload.conflictResolution) {
      results.push({
        id,
        status: 'conflict',
        message: 'Server version was updated by a supervisor.',
        serverRecord: { ...payload, qty: Number(payload.quantity ?? 1) + 1 },
      });
      continue;
    }

    if (kind === 'attendance') {
      const today = todayIsoDateIST();
      const existing = await AttendanceRecordModel.findOne({ memberId: payload.memberId ?? 'ART-001', date: today }).lean();
      if (existing && !payload.conflictResolution) {
        results.push({ id, status: 'duplicate' });
        continue;
      }
      await AttendanceRecordModel.updateOne(
        { memberId: payload.memberId ?? 'ART-001', date: today },
        {
          $setOnInsert: {
            id: `ATT-SYNC-${id.slice(0, 8)}`,
            memberId: payload.memberId ?? 'ART-001',
            memberName: payload.memberName ?? req.user!.name,
            clusterId: payload.clusterId ?? req.user!.clusterIds[0] ?? 'CL-01',
            workshopId: payload.workshopId ?? 'WS-01',
            date: today,
            checkInTime: payload.clientTimestamp ?? new Date().toISOString(),
            method: 'offline_sync',
            status: 'present',
            withinGeoFence: true,
          },
        },
        { upsert: true },
      );
      results.push({ id, status: 'synced' });
    } else if (kind === 'work_log') {
      const qty = Number(payload.quantity ?? 1);
      const ratePaise = Math.round(Number(payload.pieceRate ?? 350) * 100);
      await WorkLogModel.updateOne(
        { id: `WL-SYNC-${id.slice(0, 10)}` },
        {
          $setOnInsert: {
            id: `WL-SYNC-${id.slice(0, 10)}`,
            memberId: payload.memberId ?? req.user!.memberId ?? 'ART-001',
            memberName: payload.memberName ?? req.user!.name,
            clusterId: payload.clusterId ?? req.user!.clusterIds[0] ?? 'CL-01',
            workOrderId: payload.workOrderId ?? 'WO-0001',
            woNumber: payload.woNumber ?? 'WO-26-0001',
            productName: payload.productName ?? 'Handcrafted Item',
            stage: payload.stage ?? 'Weaving',
            quantity: qty,
            unit: payload.unit ?? 'piece',
            pieceRatePaise: ratePaise,
            amountPaise: Math.round(qty * ratePaise),
            workDate: todayIsoDateIST(),
            loggedAt: new Date(),
            approvalStatus: 'pending',
          },
        },
        { upsert: true },
      );
      results.push({ id, status: 'synced' });
    } else {
      results.push({ id, status: 'synced' });
    }
  }

  return sendSuccess(res, { results });
});

// -------------------- DASHBOARDS, REPORTS & IMPACT --------------------
function getRangeWindow(range: string, fromParam?: string, toParam?: string) {
  const now = new Date();
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const istMidnightUtc = new Date(
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - IST_OFFSET_MS,
  );

  let start: Date;
  let end: Date = now;
  if (range === 'today') {
    start = istMidnightUtc;
  } else if (range === '7d') {
    start = new Date(istMidnightUtc.getTime() - 6 * 86400_000);
  } else if (range === 'season') {
    start = new Date(istMidnightUtc.getTime() - 120 * 86400_000);
  } else if (range === 'custom' && fromParam) {
    const parsedFrom = new Date(`${fromParam}T00:00:00+05:30`);
    const parsedTo = toParam ? new Date(`${toParam}T23:59:59+05:30`) : now;
    start = Number.isNaN(parsedFrom.getTime()) ? new Date(istMidnightUtc.getTime() - 29 * 86400_000) : parsedFrom;
    if (!Number.isNaN(parsedTo.getTime())) end = parsedTo;
  } else {
    start = new Date(istMidnightUtc.getTime() - 29 * 86400_000);
  }
  return { start, end, istMidnightUtc, IST_OFFSET_MS };
}

platformRouter.get('/dashboards/:role', requireAuth, clusterScope, async (req, res) => {
  const clusterFilter = buildClusterQuery(req);
  const today = todayIsoDateIST();
  const range = String(req.query.range ?? '30d');
  const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
  const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;
  const { start: rangeStart, end: rangeEnd, istMidnightUtc, IST_OFFSET_MS } = getRangeWindow(range, fromParam, toParam);

  const rangeDateMatch = {
    orderDate: { $gte: rangeStart, $lte: rangeEnd },
  };
  const startIso = new Date(rangeStart.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const endIso = new Date(rangeEnd.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

  const [
    rangeOrders,
    rangeWorkOrders,
    rangeInspections,
    rangeWorkLogs,
    mats,
    presentToday,
    totalArtisans,
    latestPeriod,
    aiInsights,
    allClusters,
  ] = await Promise.all([
    OrderModel.find({ ...clusterFilter, ...rangeDateMatch })
      .select('clusterId status riskLevel orderDate createdAt totalAmountPaise lines')
      .lean(),
    WorkOrderModel.find({
      ...clusterFilter,
      startDate: { $gte: rangeStart, $lte: rangeEnd },
    })
      .select('completedQty targetQty status')
      .lean(),
    InspectionModel.find({
      ...clusterFilter,
      inspectedAt: { $gte: rangeStart, $lte: rangeEnd },
    })
      .select('grade')
      .lean(),
    WorkLogModel.find({
      ...clusterFilter,
      workDate: { $gte: startIso, $lte: endIso },
    })
      .select('amountPaise approvalStatus')
      .lean(),
    MaterialModel.find(clusterFilter).select('stockQty unitCostPaise').lean(),
    AttendanceRecordModel.countDocuments({ ...clusterFilter, date: today, status: { $in: ['present', 'late'] } }),
    MemberModel.countDocuments(clusterFilter),
    PayPeriodModel.findOne(clusterFilter).sort({ startDate: -1 }).lean(),
    AiSuggestionModel.find(clusterFilter).sort({ id: 1 }).limit(6).lean(),
    ClusterModel.find().select('id craft').lean(),
  ]);

  const activeStatuses = new Set(['Draft', 'Confirmed', 'Materials Planned', 'In Production', 'Quality Check']);
  const ordersInProgress = rangeOrders.filter((o) => activeStatuses.has(o.status)).length;
  const revenueInRangePaise = rangeOrders.reduce((acc, o) => acc + (o.totalAmountPaise ?? 0), 0);
  const nonRedOrders = rangeOrders.filter((o) => o.riskLevel !== 'red').length;
  const onTimeDeliveryPct = rangeOrders.length ? Number(((nonRedOrders / rangeOrders.length) * 100).toFixed(1)) : 100;

  const defectiveCount = rangeInspections.filter((i) => i.grade === 'C' || i.grade === 'Reject').length;
  const defectRatePct = rangeInspections.length
    ? Number(((defectiveCount / rangeInspections.length) * 100).toFixed(1))
    : 0;

  const stockValuePaise = mats.reduce((acc, m) => acc + (m.stockQty ?? 0) * (m.unitCostPaise ?? 0), 0);
  const workLogWagesPaise = rangeWorkLogs.reduce((acc, w) => acc + (w.amountPaise ?? 0), 0);
  const wagesDuePaise =
    range === 'today' || range === '7d'
      ? workLogWagesPaise
      : workLogWagesPaise > 0
        ? workLogWagesPaise
        : latestPeriod?.totalNetPaise ?? 0;

  const productionOutputWeek = rangeWorkOrders.reduce(
    (a, b) => a + (b.completedQty && b.completedQty > 0 ? b.completedQty : b.targetQty ?? 0),
    0,
  );

  // Build real trendSeries aggregated by craft across selected date range
  const craftByCluster = new Map<string, string>(allClusters.map((c) => [c.id, c.craft]));
  const buckets: Array<{ label: string; start: number; end: number; handloom: number; pottery: number; woodcraft: number }> = [];

  if (range === 'today') {
    const baseMs = istMidnightUtc.getTime();
    const labels = ['Morning', 'Midday', 'Afternoon', 'Evening'];
    for (let i = 0; i < 4; i++) {
      buckets.push({
        label: labels[i],
        start: baseMs + i * 6 * 3600_000,
        end: baseMs + (i + 1) * 6 * 3600_000,
        handloom: 0,
        pottery: 0,
        woodcraft: 0,
      });
    }
  } else if (range === '7d') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 6; i >= 0; i--) {
      const s = istMidnightUtc.getTime() - i * 86400_000;
      const d = new Date(s + IST_OFFSET_MS);
      buckets.push({
        label: `${String(d.getUTCDate()).padStart(2, '0')} ${months[d.getUTCMonth()]}`,
        start: s,
        end: s + 86400_000,
        handloom: 0,
        pottery: 0,
        woodcraft: 0,
      });
    }
  } else if (range === 'season' || range === 'custom') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const totalMs = Math.max(86400_000, rangeEnd.getTime() - rangeStart.getTime());
    const step = totalMs / 6;
    for (let i = 0; i < 6; i++) {
      const s = rangeStart.getTime() + i * step;
      const d = new Date(s + IST_OFFSET_MS);
      buckets.push({
        label: `${months[d.getUTCMonth()]} ${d.getUTCDate()}`,
        start: s,
        end: s + step + (i === 5 ? 60_000 : 0),
        handloom: 0,
        pottery: 0,
        woodcraft: 0,
      });
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const s = rangeStart.getTime() + i * 6 * 86400_000;
      buckets.push({
        label: i === 4 ? 'This Week' : `Wk ${i + 1}`,
        start: s,
        end: i === 4 ? rangeEnd.getTime() + 60_000 : s + 6 * 86400_000,
        handloom: 0,
        pottery: 0,
        woodcraft: 0,
      });
    }
  }

  for (const o of rangeOrders) {
    const ts = new Date((o as Record<string, any>).orderDate ?? (o as Record<string, any>).createdAt ?? Date.now()).getTime();
    const bucket = buckets.find((b) => ts >= b.start && ts < b.end) ?? buckets[buckets.length - 1];
    if (!bucket) continue;
    const craft = craftByCluster.get(o.clusterId) ?? 'handloom';
    const rupees = paiseToRupees(o.totalAmountPaise ?? 0);
    if (craft === 'pottery') bucket.pottery = Math.round(bucket.pottery + rupees);
    else if (craft === 'woodcraft') bucket.woodcraft = Math.round(bucket.woodcraft + rupees);
    else bucket.handloom = Math.round(bucket.handloom + rupees);
  }

  const pipelineFunnel = [
    {
      stage: 'Confirmed',
      count: rangeOrders.filter((o) => o.status === 'Confirmed' || o.status === 'Materials Planned' || o.status === 'Draft').length,
    },
    {
      stage: 'In Production',
      count: rangeOrders.filter((o) => o.status === 'In Production').length,
    },
    {
      stage: 'Quality Check',
      count: rangeOrders.filter((o) => o.status === 'Quality Check').length,
    },
    {
      stage: 'Ready Dispatch',
      count: rangeOrders.filter((o) => o.status === 'Ready to Dispatch' || o.status === 'Dispatched' || o.status === 'Delivered').length,
    },
  ];

  return sendSuccess(res, {
    kpis: {
      ordersInProgress,
      totalOrdersInRange: rangeOrders.length,
      revenueInRange: paiseToRupees(revenueInRangePaise),
      onTimeDeliveryPct,
      productionOutputWeek,
      wagesDueWeek: paiseToRupees(wagesDuePaise),
      stockValue: paiseToRupees(stockValuePaise),
      defectRatePct,
      presentToday,
      totalArtisans,
    },
    trendSeries: buckets.map(({ label, handloom, pottery, woodcraft }) => ({
      month: label,
      handloom,
      pottery,
      woodcraft,
    })),
    pipelineFunnel,
    aiInsights,
  });
});

platformRouter.get('/impact/summary', requireAuth, requirePermission('impact:read'), async (_req, res) => {
  const [totalArtisans, womenCount, masterCount, clustersCount] = await Promise.all([
    MemberModel.countDocuments(),
    MemberModel.countDocuments({ gender: 'F' }),
    MemberModel.countDocuments({ skillLevel: 'master' }),
    ClusterModel.countDocuments(),
  ]);
  return sendSuccess(res, {
    totalArtisansSupported: totalArtisans,
    womenParticipationPct: totalArtisans ? Math.round((womenCount / totalArtisans) * 100) : 0,
    totalWagesDisbursedYtd: 4865400,
    avgMonthlyIncomeUpliftPct: 28.5,
    certifiedMasterArtisans: masterCount,
    giTaggedClusters: clustersCount,
  });
});

platformRouter.get('/impact/export', requireAuth, requirePermission('reports:export'), async (req, res) => {
  const format = String(req.query.format ?? 'xlsx');
  const clusters = await ClusterModel.find().lean();
  if (format === 'pdf') {
    return streamSimplePdf(
      res,
      'artisanflow-impact.pdf',
      'Anonymized Cluster Livelihood Impact Report',
      clusters.map((c) => ({ label: c.name, value: `${c.membersCount} artisans • ${c.state}` })),
    );
  }
  return streamExcelWorkbook(
    res,
    'artisanflow-impact.xlsx',
    'Impact Summary',
    [
      { header: 'Cluster', key: 'name', width: 32 },
      { header: 'Craft', key: 'craft', width: 16 },
      { header: 'State', key: 'state', width: 18 },
      { header: 'Artisans', key: 'membersCount', width: 12 },
    ],
    clusters.map((c) => ({ name: c.name, craft: c.craft, state: c.state, membersCount: c.membersCount })),
  );
});

// -------------------- AI GATEWAY --------------------
platformRouter.get('/ai/forecast/demand', requireAuth, clusterScope, async (req, res) => {
  const rows = await AiSuggestionModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(res, rows);
});

platformRouter.patch('/ai/anomalies/:id/feedback', requireAuth, async (req, res) => {
  const allowed = new Set(['pending', 'accepted', 'overridden', 'dismissed']);
  const nextStatus = String(req.body?.status ?? 'accepted');
  const status = allowed.has(nextStatus) ? nextStatus : 'accepted';
  const updated = await AiSuggestionModel.findOneAndUpdate(
    { id: req.params.id },
    { $set: { status } },
    { new: true },
  ).lean();
  if (!updated) {
    return res.status(404).json({
      success: false,
      data: null,
      error: { code: 'NOT_FOUND', message: `AI suggestion ${req.params.id} not found`, details: [] },
    });
  }
  await AiFeedbackModel.create({
    suggestionId: req.params.id,
    actorId: req.user!.id,
    decision: status,
  });
  return sendSuccess(res, updated);
});

platformRouter.post('/ai/assistant/chat', requireAuth, async (req, res) => {
  const prompt = String(req.body?.prompt ?? '');
  const result = await callAiService(
    '/assistant/chat',
    { prompt, clusterId: req.user!.clusterIds[0] },
    {
      reply:
        prompt.toLowerCase().includes('earn') || prompt.toLowerCase().includes('wage')
          ? 'Your approved piece-rate earnings this week are ₹3,850.00 with ₹700.00 pending approval.'
          : 'Cluster operations are tracking at 91.4% on-time delivery across active work orders.',
      confidence: 0.9,
      sources: ['Cluster Ledger'],
    },
  );
  return sendSuccess(res, result);
});

platformRouter.post('/ai/voice/parse', requireAuth, async (req, res) => {
  const transcript = String(req.body?.transcript ?? '');
  const digits = transcript.match(/\d+/);
  const result = await callAiService(
    '/voice/parse',
    { transcript },
    {
      transcript,
      parsed: {
        quantity: digits ? Number(digits[0]) : 2,
        unit: transcript.toLowerCase().includes('meter') ? 'meter' : 'piece',
        stage: 'Weaving',
        productName: 'Kanchipuram Korvai Pure Silk Saree',
      },
      confidence: 0.88,
    },
  );
  return sendSuccess(res, result);
});

platformRouter.post('/ai/vision/defects', requireAuth, async (req, res) => {
  const result = await callAiService(
    '/vision/defects',
    req.body ?? {},
    {
      findings: [
        { label: 'Minor weft density variation', confidence: 0.86, box: { x: 24, y: 38, w: 28, h: 18 }, severity: 'minor' },
      ],
      recommendedGrade: 'B',
    },
  );
  return sendSuccess(res, result);
});

// -------------------- BUYER PORTAL, MARKETPLACE & TRACEABILITY --------------------
platformRouter.get('/buyer/catalog', async (_req, res) => {
  const rows = await ProductModel.find({ lifecycle: 'active' }).lean();
  return sendSuccess(res, rows.map(serializeProduct));
});

platformRouter.get('/buyer/products/:slug', async (req, res) => {
  const p = await ProductModel.findOne({ $or: [{ slug: req.params.slug }, { id: req.params.slug }] }).lean();
  return sendSuccess(res, p ? serializeProduct(p) : null);
});

platformRouter.get('/cart', async (_req, res) => {
  const cart = await CartModel.findOne({ userId: 'buyer-session' }).lean();
  return sendSuccess(res, cart?.items ?? []);
});

platformRouter.post('/cart', async (req, res) => {
  const cart = await CartModel.findOne({ userId: 'buyer-session' });
  const items = (cart?.items ?? []) as Array<{ productId: string; variantId: string; name: string; price: number; qty: number }>;
  const existing = items.find((i) => i.productId === req.body?.productId);
  if (existing) existing.qty += Number(req.body?.qty ?? 1);
  else items.push(req.body);
  await CartModel.findOneAndUpdate(
    { userId: 'buyer-session' },
    { $set: { items } },
    { upsert: true },
  );
  return sendSuccess(res, items);
});

platformRouter.post('/checkout', async (req, res) => {
  const cart = await CartModel.findOne({ userId: 'buyer-session' });
  const items = (cart?.items ?? []) as Array<{ price: number; qty: number }>;
  const total = items.reduce((a, b) => a + b.price * b.qty, 0);
  const orderNumber = `AF-2026-WEB-${Date.now().toString().slice(-4)}`;
  const intent = await createPaymentIntent(Math.round(total * 100), orderNumber);
  if (cart) {
    cart.items = [];
    await cart.save();
  }
  return sendSuccess(res, { orderNumber, customerName: req.body?.customerName ?? 'Buyer', totalPaid: total, status: 'Confirmed', paymentIntent: intent }, undefined, 201);
});

platformRouter.get('/wishlist', async (_req, res) => {
  const w = await WishlistModel.findOne({ userId: 'buyer-session' }).lean();
  return sendSuccess(res, w?.productIds ?? ['PROD-001', 'PROD-005']);
});

platformRouter.post('/wishlist', async (req, res) => {
  const pid = String(req.body?.productId ?? '');
  const w = await WishlistModel.findOne({ userId: 'buyer-session' });
  const set = new Set<string>(w?.productIds ?? ['PROD-001', 'PROD-005']);
  if (set.has(pid)) set.delete(pid);
  else if (pid) set.add(pid);
  const next = Array.from(set);
  await WishlistModel.findOneAndUpdate({ userId: 'buyer-session' }, { $set: { productIds: next } }, { upsert: true });
  return sendSuccess(res, next);
});

platformRouter.post('/b2b-rfq', async (req, res) => {
  const created = await B2bRfqModel.create({ id: `BRFQ-${Date.now()}`, ...req.body, status: 'submitted' });
  return sendSuccess(res, created.toObject(), undefined, 201);
});

platformRouter.get('/trace/:code', async (req, res) => {
  const trace = await TraceabilityCodeModel.findOne({ code: req.params.code }).lean();
  const insp = await InspectionModel.findOne(trace ? { id: trace.inspectionId } : { certificateCode: req.params.code }).lean()
    ?? (await InspectionModel.findOne().lean());
  const prod = await ProductModel.findOne(trace ? { id: trace.productId } : { clusterId: insp?.clusterId ?? 'CL-01' }).lean()
    ?? (await ProductModel.findOne().lean());
  const cluster = await ClusterModel.findOne({ id: prod?.clusterId ?? 'CL-01' }).lean();

  return sendSuccess(res, {
    code: req.params.code,
    productName: insp?.productName ?? prod?.name ?? 'Handcrafted Product',
    clusterName: cluster?.name ?? 'Kanchipuram Handloom Collective',
    originVillage: prod?.originVillage ?? 'Pillaiyarpalayam',
    artisanName: prod?.artisanCredit ?? 'Cluster Artisan',
    certifications: cluster?.certifications ?? ['GI Tag'],
    grade: insp?.grade ?? 'A',
    inspectedAt: insp?.inspectedAt ?? new Date().toISOString(),
    materials: (prod?.bom ?? []).map((b: Record<string, any>) => b.materialName),
  });
});

platformRouter.get('/channels', requireAuth, async (_req, res) => {
  return sendSuccess(res, await ChannelModel.find().lean());
});
platformRouter.get('/reviews', async (_req, res) => {
  return sendSuccess(res, await ReviewModel.find().lean());
});

// -------------------- LOGISTICS, TRAINING, NOTIFICATIONS, SETTINGS, SUPPORT --------------------
platformRouter.get('/dispatch-plans', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await DispatchPlanModel.find(buildClusterQuery(req)).lean());
});
platformRouter.get('/shipments', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await ShipmentModel.find(buildClusterQuery(req)).lean());
});
platformRouter.get('/training/courses', requireAuth, async (_req, res) => {
  return sendSuccess(res, await CourseModel.find().lean());
});
platformRouter.get('/announcements', requireAuth, async (_req, res) => {
  return sendSuccess(res, await AnnouncementModel.find().lean());
});
platformRouter.get('/polls', requireAuth, async (_req, res) => {
  return sendSuccess(res, await PollModel.find().lean());
});
platformRouter.get('/grievances', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await GrievanceModel.find(buildClusterQuery(req)).lean());
});

platformRouter.get('/notifications', requireAuth, async (_req, res) => {
  return sendSuccess(res, await NotificationModel.find().sort({ createdAt: -1 }).limit(60).lean());
});
platformRouter.patch('/notifications/:id/read', requireAuth, async (req, res) => {
  const n = await NotificationModel.findOneAndUpdate(
    { id: req.params.id },
    { $set: { read: true, readAt: new Date() } },
    { new: true },
  ).lean();
  return sendSuccess(res, n);
});
platformRouter.post('/broadcasts', requireAuth, async (req, res) => {
  const b = await BroadcastModel.create({ id: `BC-${Date.now()}`, ...req.body, sentAt: new Date() });
  return sendSuccess(res, b.toObject(), undefined, 201);
});

platformRouter.get('/users', requireAuth, requirePermission('settings:read'), async (_req, res) => {
  const users = await UserModel.find().select('-passwordHash -pinHash -twoFactorSecretEnc -recoveryCodesHash').lean();
  return sendSuccess(res, users);
});

platformRouter.get('/roles', requireAuth, async (_req, res) => {
  return sendSuccess(res, await RoleModel.find().lean());
});

platformRouter.patch('/roles/:id', requireAuth, requirePermission('settings:write'), async (req, res) => {
  const updated = await RoleModel.findOneAndUpdate(
    { id: req.params.id },
    { $set: { permissions: req.body?.permissions ?? {} } },
    { new: true },
  ).lean();
  return sendSuccess(res, updated);
});

platformRouter.get('/audit-logs', requireAuth, requirePermission('settings:read'), async (_req, res) => {
  const logs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(100).lean();
  return sendSuccess(
    res,
    logs.map((l) => ({
      ...l,
      entity: l.entityType,
      timestamp: (l as Record<string, any>).createdAt,
    })),
  );
});

platformRouter.get('/feature-flags', requireAuth, async (_req, res) => {
  const flags = await FeatureFlagModel.find().lean();
  const obj: Record<string, boolean> = {};
  for (const f of flags) obj[f.key] = f.enabled;
  return sendSuccess(res, obj);
});

platformRouter.put('/feature-flags', requireAuth, requirePermission('settings:write'), async (req, res) => {
  const updates = req.body as Record<string, boolean>;
  for (const [key, enabled] of Object.entries(updates)) {
    await FeatureFlagModel.updateOne({ key }, { $set: { enabled } }, { upsert: true });
  }
  const flags = await FeatureFlagModel.find().lean();
  const obj: Record<string, boolean> = {};
  for (const f of flags) obj[f.key] = f.enabled;
  return sendSuccess(res, obj);
});

platformRouter.get('/help/articles', async (_req, res) => {
  return sendSuccess(res, await HelpArticleModel.find().lean());
});
platformRouter.get('/tickets', requireAuth, async (_req, res) => {
  return sendSuccess(res, await TicketModel.find().sort({ createdAt: -1 }).lean());
});
platformRouter.post('/tickets', requireAuth, async (req, res) => {
  const count = await TicketModel.countDocuments();
  const created = await TicketModel.create({
    id: `TKT-${101 + count}`,
    subject: String(req.body?.subject ?? 'Support Request'),
    module: String(req.body?.module ?? 'general'),
    priority: String(req.body?.priority ?? 'medium'),
    status: 'open',
  });
  return sendSuccess(res, created.toObject(), undefined, 201);
});
