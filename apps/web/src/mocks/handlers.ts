import { http, HttpResponse, delay } from 'msw';
import { getDb } from './seed';
import { calculateGST, calculateNetPayroll, roundToPaisa } from '@/lib/money';
import { DEFAULT_ROLE_MATRICES, ROLE_META, type RoleId } from '@/lib/permissions';
import { maskAadhaarLikeId, maskBankAccount, maskUpiId } from '@/lib/masking';
import type {
  ArtisanMember,
  AttendanceRecord,
  Order,
  OrderStatus,
  Product,
  PurchaseOrder,
  QualityInspection,
  WorkLog,
  WorkOrder,
} from '@/api/types';

const BASE = '/api/v1';

const idempotencyStore = new Map<string, unknown>();

function ok<T>(data: T, meta?: { page: number; limit: number; total: number }, status = 200) {
  return HttpResponse.json(
    {
      success: true,
      data,
      meta: meta ?? { page: 1, limit: Array.isArray(data) ? data.length : 1, total: Array.isArray(data) ? data.length : 1 },
      error: null,
    },
    { status },
  );
}

function fail(code: string, message: string, status = 400, details: Array<{ field?: string; message: string }> = []) {
  return HttpResponse.json(
    {
      success: false,
      data: null,
      error: { code, message, details },
    },
    { status },
  );
}

async function guardLatencyAndFailure(request: Request): Promise<Response | null> {
  if (import.meta.env.MODE !== 'test') {
    await delay(180);
  }
  if (request.headers.get('X-Simulate-Failure') === '1') {
    return fail(
      'SIMULATED_SERVER_ERROR',
      "Couldn't reach server right now. Offline queue will keep your field entries safe.",
      503,
    );
  }
  return null;
}

function filterByCluster<T extends { clusterId?: string }>(items: T[], url: URL): T[] {
  const clusterId = url.searchParams.get('clusterId');
  if (!clusterId || clusterId === 'ALL') return items;
  return items.filter((item) => item.clusterId === clusterId);
}

function paginate<T>(items: T[], url: URL): { rows: T[]; meta: { page: number; limit: number; total: number } } {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit') ?? 500)));
  const start = (page - 1) * limit;
  return {
    rows: items.slice(start, start + limit),
    meta: { page, limit, total: items.length },
  };
}

const cartItems: Array<{ productId: string; variantId: string; name: string; price: number; qty: number }> = [];
const wishlistIds = new Set<string>(['PROD-001', 'PROD-005']);
const roleMatrices: Record<RoleId, typeof DEFAULT_ROLE_MATRICES['super_admin']> = structuredClone(DEFAULT_ROLE_MATRICES);
const featureFlags: Record<string, boolean> = {
  ai_demand_forecast: true,
  ai_visual_qc: true,
  ai_voice_log: true,
  buyer_b2b_rfq: true,
  whatsapp_wage_slips: true,
  offline_sync_v2: true,
};
const activeSessions = [
  { id: 'SES-1', device: 'Chrome on Windows 11 (Kanchipuram Office)', ip: '103.48.xx.12', current: true, lastActiveAt: new Date().toISOString() },
  { id: 'SES-2', device: 'Android Field App (Redmi 12)', ip: '49.37.xx.88', current: false, lastActiveAt: new Date(Date.now() - 3600_000).toISOString() },
];
const clusterRegistrations: Array<Record<string, unknown>> = [
  {
    id: 'REG-2026-001',
    clusterName: 'Pochampally Ikat Weaver Society',
    craft: 'handloom',
    state: 'Telangana',
    membersCount: 65,
    status: 'Under Review',
    submittedAt: '2026-12-06T10:15:00Z',
  },
];
const supportTickets: Array<Record<string, unknown>> = [
  {
    id: 'TKT-101',
    subject: 'Printer setup for GST QR labels in Molela',
    module: 'logistics',
    priority: 'medium',
    status: 'open',
    createdAt: '2026-12-08T11:00:00Z',
  },
];

export const handlers = [
  // -------------------- SYSTEM --------------------
  http.get(`${BASE}/health`, () => ok({ status: 'ok', mode: 'mock', timestamp: new Date().toISOString() })),
  http.get(`${BASE}/version`, () => ok({ version: '1.0.0-phase1', apiContract: 'v1' })),
  http.get(`${BASE}/me/offline-manifest`, () => {
    const db = getDb();
    return ok({
      cachedAt: new Date().toISOString(),
      workOrders: db.workOrders.slice(0, 20),
      members: db.members.slice(0, 40),
      products: db.products.slice(0, 20),
      pieceRates: db.workOrders.slice(0, 15).map((w) => ({
        productId: w.productId,
        stage: w.currentStage,
        rate: w.pieceRatePerUnit,
      })),
    });
  }),

  http.post(`${BASE}/sync`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const body = (await request.json()) as {
      items: Array<{ id: string; entityType: string; payload: Record<string, unknown> }>;
    };
    const db = getDb();

    const results = (body.items ?? []).map((item) => {
      if (item.payload.simulateConflict && !item.payload.conflictResolution) {
        return {
          id: item.id,
          status: 'conflict' as const,
          message: 'A supervisor updated this record on the server 4 minutes ago.',
          serverRecord: { ...item.payload, updatedBy: 'Supervisor Selvamani K', qty: Number(item.payload.quantity ?? 1) + 1 },
        };
      }

      if (item.entityType === 'attendance') {
        const rec: AttendanceRecord = {
          id: `ATT-SYNC-${item.id.slice(0, 8)}`,
          memberId: String(item.payload.memberId ?? 'ART-001'),
          memberName: String(item.payload.memberName ?? 'Meenakshi Sundaram'),
          clusterId: String(item.payload.clusterId ?? 'CL-01'),
          workshopId: String(item.payload.workshopId ?? 'WS-01'),
          date: new Date().toISOString().slice(0, 10),
          checkInTime: String(item.payload.clientTimestamp ?? new Date().toISOString()),
          method: 'offline_sync',
          status: 'present',
          withinGeoFence: true,
        };
        db.attendance.unshift(rec);
      } else if (item.entityType === 'work_log') {
        const qty = Number(item.payload.quantity ?? 1);
        const rate = Number(item.payload.pieceRate ?? 350);
        const wl: WorkLog = {
          id: `WL-SYNC-${item.id.slice(0, 8)}`,
          memberId: String(item.payload.memberId ?? 'ART-001'),
          memberName: String(item.payload.memberName ?? 'Meenakshi Sundaram'),
          clusterId: String(item.payload.clusterId ?? 'CL-01'),
          workOrderId: String(item.payload.workOrderId ?? 'WO-0001'),
          woNumber: String(item.payload.woNumber ?? 'WO-26-0001'),
          productName: String(item.payload.productName ?? 'Kanchipuram Korvai Pure Silk Saree'),
          stage: String(item.payload.stage ?? 'Weaving'),
          quantity: qty,
          unit: String(item.payload.unit ?? 'piece'),
          pieceRate: rate,
          amount: roundToPaisa(qty * rate),
          qualityGrade: 'A',
          loggedAt: String(item.payload.clientTimestamp ?? new Date().toISOString()),
          approvalStatus: 'pending',
        };
        db.workLogs.unshift(wl);
      }

      return { id: item.id, status: 'synced' as const };
    });

    return ok({ results });
  }),

  // -------------------- AUTH --------------------
  http.post(`${BASE}/auth/login`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const { identifier, password, roleHint } = (await request.json()) as {
      identifier?: string;
      password?: string;
      roleHint?: RoleId;
    };
    const db = getDb();

    if (identifier === 'locked@artisanflow.in') {
      return fail('ACCOUNT_LOCKED', 'Account locked after 5 failed attempts. Contact Super Admin or reset password.', 423);
    }

    let user = db.users.find(
      (u) => u.email.toLowerCase() === String(identifier ?? '').toLowerCase() || (roleHint && u.role === roleHint),
    );
    if (!user && identifier && password) {
      user = db.users[0];
    }
    if (!user || !password || password.length < 4) {
      return fail('INVALID_CREDENTIALS', 'Invalid email/username or password.', 401);
    }

    return ok({
      requires2FA: user.twoFactorEnabled,
      user: {
        ...user,
        memberId: user.role === 'artisan' ? 'ART-001' : undefined,
        preferredLocale: 'en',
        customPermissions: roleMatrices[user.role],
      },
    });
  }),

  http.post(`${BASE}/auth/otp/request`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const { mobile } = (await request.json()) as { mobile: string };
    if (!/^\d{10}$/.test(mobile)) {
      return fail('VALIDATION_ERROR', 'Enter a valid 10-digit Indian mobile number.', 422, [
        { field: 'mobile', message: 'Must be 10 digits' },
      ]);
    }
    return ok({ sent: true, demoOtp: '123456', expiresInSeconds: 120 });
  }),

  http.post(`${BASE}/auth/otp/verify`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const { mobile, otp } = (await request.json()) as { mobile: string; otp: string };
    if (otp !== '123456' && otp.length !== 6) {
      return fail('INVALID_OTP', 'Incorrect OTP. Use 123456 in demo mode.', 401);
    }
    const db = getDb();
    const matchedUser =
      db.users.find((u) => u.mobile === mobile) ??
      db.users.find((u) => u.role === 'artisan') ??
      db.users[7];
    return ok({
      user: {
        ...matchedUser,
        mobile,
        memberId: matchedUser.role === 'artisan' ? 'ART-001' : undefined,
        preferredLocale: 'en',
      },
    });
  }),

  http.post(`${BASE}/auth/pin/login`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const { mobile, pin } = (await request.json()) as { mobile: string; pin: string };
    const db = getDb();
    const artisan = db.members.find((m) => m.mobile === mobile) ?? db.members[0];
    if (pin !== '1234' && pin !== artisan.pin) {
      return fail('INVALID_PIN', 'Incorrect 4-digit PIN. Demo PIN is 1234.', 401);
    }
    return ok({
      user: {
        id: 'USR-08',
        name: artisan.name,
        email: 'artisan@artisanflow.in',
        mobile: artisan.mobile,
        role: 'artisan' as RoleId,
        clusterIds: [artisan.clusterId],
        memberId: artisan.id,
        twoFactorEnabled: false,
        preferredLocale: 'en',
      },
    });
  }),

  http.post(`${BASE}/auth/pin/reset/request`, () => ok({ sent: true, demoOtp: '123456' })),
  http.post(`${BASE}/auth/pin/reset/confirm`, () => ok({ reset: true })),
  http.post(`${BASE}/auth/passkey/register/options`, () => ok({ challenge: 'demo-passkey-challenge' })),
  http.post(`${BASE}/auth/passkey/register/verify`, () => ok({ verified: true })),
  http.post(`${BASE}/auth/passkey/login/options`, () => ok({ challenge: 'demo-login-challenge' })),
  http.post(`${BASE}/auth/passkey/login/verify`, () => {
    const db = getDb();
    return ok({ user: { ...db.users[7], memberId: 'ART-001', preferredLocale: 'en' } });
  }),
  http.post(`${BASE}/auth/2fa/setup`, () =>
    ok({
      secret: 'JBSWY3DPEHPK3PXP',
      otpauthUrl: 'otpauth://totp/ArtisanFlow:admin@artisanflow.in?secret=JBSWY3DPEHPK3PXP&issuer=ArtisanFlow',
      recoveryCodes: ['AF-8821-90', 'AF-4120-55', 'AF-7731-12', 'AF-6409-33'],
    }),
  ),
  http.post(`${BASE}/auth/2fa/verify`, async ({ request }) => {
    const { code } = (await request.json()) as { code: string };
    if (code !== '123456' && !code.startsWith('AF-')) {
      return fail('INVALID_2FA', 'Invalid TOTP code. Use 123456 in demo mode.', 401);
    }
    return ok({ verified: true });
  }),
  http.post(`${BASE}/auth/2fa/recovery`, () => ok({ verified: true })),
  http.post(`${BASE}/auth/refresh`, () => ok({ refreshed: true })),
  http.post(`${BASE}/auth/logout`, () => ok({ loggedOut: true })),
  http.post(`${BASE}/auth/logout-all`, () => ok({ loggedOutAll: true })),
  http.post(`${BASE}/auth/password/forgot`, () => ok({ sent: true })),
  http.post(`${BASE}/auth/password/reset`, () => ok({ reset: true })),
  http.get(`${BASE}/auth/me`, () => ok(getDb().users[0])),
  http.get(`${BASE}/auth/sessions`, () => ok(activeSessions)),
  http.delete(`${BASE}/auth/sessions/:id`, ({ params }) => {
    const idx = activeSessions.findIndex((s) => s.id === params.id);
    if (idx >= 0) activeSessions.splice(idx, 1);
    return ok({ revoked: true });
  }),
  http.post(`${BASE}/auth/impersonate`, async ({ request }) => {
    const { userId } = (await request.json()) as { userId: string };
    const u = getDb().users.find((x) => x.id === userId) ?? getDb().users[1];
    return ok({ targetUser: { ...u, preferredLocale: 'en' } });
  }),
  http.post(`${BASE}/auth/impersonate/stop`, () => ok({ stopped: true })),

  // -------------------- CLUSTERS, VILLAGES, WORKSHOPS --------------------
  http.get(`${BASE}/orgs`, () => ok([{ id: 'ORG-01', name: 'ArtisanFlow Producer Federation', gstin: '33AAACA1234F1Z5', state: 'Tamil Nadu' }])),
  http.patch(`${BASE}/orgs/:orgId`, async ({ request }) => ok(await request.json())),

  http.get(`${BASE}/clusters`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    return ok(getDb().clusters);
  }),
  http.post(`${BASE}/clusters`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const created = {
      id: `CL-0${getDb().clusters.length + 1}`,
      code: String(body.code ?? 'NEW-CL'),
      name: String(body.name ?? 'New Artisan Cluster'),
      craft: (body.craft as 'handloom') ?? 'handloom',
      emblem: 'loom' as const,
      state: String(body.state ?? 'Tamil Nadu'),
      district: String(body.district ?? 'Kanchipuram'),
      giTagStatus: 'APPLIED' as const,
      certifications: ['Cluster Verified'],
      membersCount: 0,
      villagesCount: 1,
      workshopsCount: 1,
      lat: 12.83,
      lng: 79.7,
      geoFenceMeters: 250,
      coordinatorName: String(body.coordinatorName ?? 'Coordinator'),
      activeOrdersCount: 0,
      monthlyCapacityUnits: 400,
    };
    getDb().clusters.push(created);
    return ok(created, undefined, 201);
  }),
  http.get(`${BASE}/clusters/:clusterId/map`, ({ params }) => {
    const db = getDb();
    return ok({
      cluster: db.clusters.find((c) => c.id === params.clusterId) ?? db.clusters[0],
      villages: db.villages.filter((v) => v.clusterId === params.clusterId),
      workshops: db.workshops.filter((w) => w.clusterId === params.clusterId),
    });
  }),
  http.get(`${BASE}/villages`, ({ request }) => ok(filterByCluster(getDb().villages, new URL(request.url)))),
  http.get(`${BASE}/workshops`, ({ request }) => ok(filterByCluster(getDb().workshops, new URL(request.url)))),
  http.post(`${BASE}/cluster-registrations`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const reg = {
      id: `REG-2026-${String(clusterRegistrations.length + 1).padStart(3, '0')}`,
      ...body,
      status: 'Pending Review',
      submittedAt: new Date().toISOString(),
    };
    clusterRegistrations.unshift(reg);
    return ok(reg, undefined, 201);
  }),
  http.get(`${BASE}/cluster-registrations/:id`, ({ params }) => {
    const found = clusterRegistrations.find((r) => r.id === params.id) ?? clusterRegistrations[0];
    return ok(found);
  }),

  // -------------------- MEMBERS --------------------
  http.get(`${BASE}/members`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const url = new URL(request.url);
    const filtered = filterByCluster(getDb().members, url);
    const { rows, meta } = paginate(filtered, url);
    return ok(rows, meta);
  }),
  http.post(`${BASE}/members`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const body = (await request.json()) as Partial<ArtisanMember>;
    const db = getDb();
    const created: ArtisanMember = {
      id: `ART-${String(db.members.length + 1).padStart(3, '0')}`,
      code: `NEW-${db.members.length + 1}`,
      clusterId: body.clusterId ?? 'CL-01',
      villageId: body.villageId ?? 'V-01',
      workshopId: body.workshopId ?? 'WS-01',
      name: body.name ?? 'New Artisan',
      gender: body.gender ?? 'F',
      age: body.age ?? 28,
      mobile: body.mobile ?? '9876500000',
      craftRole: body.craftRole ?? 'Pit-Loom Weaver',
      primaryCraft: body.primaryCraft ?? 'handloom',
      payType: body.payType ?? 'piece_rate',
      dailyBaseRate: body.dailyBaseRate ?? 480,
      skillLevel: body.skillLevel ?? 'novice',
      skills: [{ stageId: 'ST-WEAVE', stageName: 'Weaving', level: 2 }],
      certifications: ['Cluster Verified'],
      bankAccountMasked: maskBankAccount('440011229988'),
      upiIdMasked: maskUpiId('artisan@okaxis'),
      aadhaarMasked: maskAadhaarLikeId('551122334455'),
      joinedDate: new Date().toISOString().slice(0, 10),
      status: 'active',
      consentSigned: true,
      avatarColor: '#2E3A8C',
      pin: '1234',
    };
    db.members.unshift(created);
    return ok(created, undefined, 201);
  }),
  http.get(`${BASE}/members/:memberId`, ({ params }) => {
    const m = getDb().members.find((x) => x.id === params.memberId);
    if (!m) return fail('NOT_FOUND', 'Artisan not found', 404);
    return ok(m);
  }),
  http.patch(`${BASE}/members/:memberId`, async ({ params, request }) => {
    const body = (await request.json()) as Partial<ArtisanMember>;
    const m = getDb().members.find((x) => x.id === params.memberId);
    if (!m) return fail('NOT_FOUND', 'Artisan not found', 404);
    Object.assign(m, body);
    return ok(m);
  }),
  http.get(`${BASE}/members/:memberId/earnings`, ({ params }) => {
    const db = getDb();
    const logs = db.workLogs.filter((w) => w.memberId === params.memberId);
    const totalEarned = logs.filter((l) => l.approvalStatus === 'approved').reduce((a, b) => a + b.amount, 0);
    const pendingAmount = logs.filter((l) => l.approvalStatus === 'pending').reduce((a, b) => a + b.amount, 0);
    const advances = db.advances.filter((a) => a.memberId === params.memberId);
    return ok({ totalEarned: roundToPaisa(totalEarned), pendingAmount: roundToPaisa(pendingAmount), logs, advances });
  }),
  http.get(`${BASE}/members/:memberId/attendance`, ({ params }) => {
    const recs = getDb().attendance.filter((a) => a.memberId === params.memberId);
    return ok(recs);
  }),
  http.get(`${BASE}/skills`, () =>
    ok([
      { id: 'ST-YARN', name: 'Yarn Preparation', craft: 'handloom' },
      { id: 'ST-DYE', name: 'Natural Dyeing', craft: 'handloom' },
      { id: 'ST-WARP', name: 'Warping', craft: 'handloom' },
      { id: 'ST-WEAVE', name: 'Korvai Weaving', craft: 'handloom' },
      { id: 'ST-KILN', name: 'Kiln Firing', craft: 'pottery' },
      { id: 'ST-CARVE', name: 'Lathe Turning & Lacquer', craft: 'woodcraft' },
    ]),
  ),

  // -------------------- CRM --------------------
  http.get(`${BASE}/customers`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    return ok(getDb().customers);
  }),
  http.post(`${BASE}/customers`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const db = getDb();
    const created = {
      id: `CUST-${String(db.customers.length + 1).padStart(3, '0')}`,
      name: String(body.name ?? 'New Buyer'),
      type: (body.type as 'Retailer') ?? 'Retailer',
      state: String(body.state ?? 'Maharashtra'),
      city: String(body.city ?? 'Pune'),
      gstin: String(body.gstin ?? '27AABCU9603R1ZM'),
      pan: 'AABCU9603R',
      paymentTermsDays: 30,
      creditLimit: 300000,
      outstandingBalance: 0,
      preferredLanguage: 'en',
      email: String(body.email ?? 'buyer@example.in'),
      phone: String(body.phone ?? '9820012345'),
      healthScore: 88,
      riskBand: 'low' as const,
      reorderProbability: 0.72,
      totalOrders: 0,
      totalSpend: 0,
      notes: '',
    };
    db.customers.unshift(created);
    return ok(created, undefined, 201);
  }),
  http.get(`${BASE}/leads`, ({ request }) => ok(filterByCluster(getDb().leads, new URL(request.url)))),
  http.patch(`${BASE}/leads/:id/stage`, async ({ params, request }) => {
    const { stage } = (await request.json()) as { stage: string };
    const lead = getDb().leads.find((l) => l.id === params.id);
    if (!lead) return fail('NOT_FOUND', 'Lead not found', 404);
    lead.stage = stage as typeof lead.stage;
    lead.lastActivityAt = new Date().toISOString();
    return ok(lead);
  }),

  // -------------------- CATALOG --------------------
  http.get(`${BASE}/products`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    return ok(filterByCluster(getDb().products, new URL(request.url)));
  }),
  http.get(`${BASE}/products/:id`, ({ params }) => {
    const p = getDb().products.find((x) => x.id === params.id || x.slug === params.id);
    if (!p) return fail('NOT_FOUND', 'Product not found', 404);
    return ok(p);
  }),
  http.post(`${BASE}/products`, async ({ request }) => {
    const body = (await request.json()) as Partial<Product>;
    const db = getDb();
    const id = `PROD-${String(db.products.length + 1).padStart(3, '0')}`;
    const created: Product = {
      id,
      slug: `product-${db.products.length + 1}`,
      clusterId: body.clusterId ?? 'CL-01',
      craft: body.craft ?? 'handloom',
      category: body.category ?? 'Stole',
      name: body.name ?? 'New Handcrafted Product',
      localName: body.localName ?? '',
      hsnCode: body.hsnCode ?? '5007',
      gstRatePercent: body.gstRatePercent ?? 5,
      originVillage: body.originVillage ?? 'Pillaiyarpalayam',
      artisanCredit: body.artisanCredit ?? 'Cluster Collective',
      giTags: ['GI Tagged'],
      lifecycle: 'active',
      baseCost: body.baseCost ?? 450,
      laborCost: body.laborCost ?? 350,
      overheadCost: 110,
      mrp: body.mrp ?? 1600,
      wholesalePrice: body.wholesalePrice ?? 1150,
      unit: body.unit ?? 'piece',
      description: body.description ?? 'Handcrafted by village cluster artisans.',
      careInstructions: 'Gentle care.',
      imagePlaceholderColor: '#2E3A8C',
      variants: [
        {
          id: `${id}-V1`,
          sku: `AF-NEW-${db.products.length + 1}`,
          size: 'Standard',
          color: 'Natural',
          finish: 'Traditional',
          mrp: body.mrp ?? 1600,
          wholesalePrice: body.wholesalePrice ?? 1150,
          stockAvailable: 20,
          stockReserved: 0,
        },
      ],
      bom: [],
    };
    db.products.unshift(created);
    return ok(created, undefined, 201);
  }),
  http.post(`${BASE}/products/:id/description/generate`, async ({ params }) => {
    const p = getDb().products.find((x) => x.id === params.id);
    return ok({
      en: `Handcrafted in ${p?.originVillage ?? 'the cluster'} by ${p?.artisanCredit ?? 'master artisans'}, this ${p?.name ?? 'piece'} blends heritage natural materials with certified ${p?.giTags.join(', ') ?? 'GI'} craftsmanship.`,
      hi: `${p?.originVillage ?? 'गाँव'} के कुशल कारीगरों द्वारा पारंपरिक विधि से निर्मित प्रमाणित हस्तशिल्प उत्पाद।`,
      confidence: 0.91,
    });
  }),

  // -------------------- QUOTATIONS, ORDERS, INVOICES --------------------
  http.get(`${BASE}/quotations`, ({ request }) => ok(filterByCluster(getDb().quotations, new URL(request.url)))),
  http.post(`${BASE}/quotations/:id/convert`, ({ params }) => {
    const db = getDb();
    const q = db.quotations.find((x) => x.id === params.id);
    if (!q) return fail('NOT_FOUND', 'Quotation not found', 404);
    q.status = 'converted';
    const orderNum = `AF-2026-${String(db.orders.length + 1).padStart(4, '0')}`;
    const newOrder: Order = {
      id: `ORD-${String(db.orders.length + 1).padStart(4, '0')}`,
      orderNumber: orderNum,
      clusterId: q.clusterId,
      customerId: q.customerId,
      customerName: q.customerName,
      customerState: 'Maharashtra',
      isExport: false,
      status: 'Confirmed',
      priority: 'normal',
      riskLevel: 'green',
      orderDate: new Date().toISOString(),
      dueDate: new Date(Date.now() + 14 * 86400_000).toISOString(),
      subtotal: roundToPaisa(q.totalAmount / 1.05),
      cgst: 0,
      sgst: 0,
      igst: roundToPaisa(q.totalAmount - q.totalAmount / 1.05),
      totalAmount: q.totalAmount,
      paidAmount: 0,
      paymentStatus: 'unpaid',
      isCustomOrder: false,
      lines: q.lines,
    };
    db.orders.unshift(newOrder);
    return ok(newOrder, undefined, 201);
  }),

  http.get(`${BASE}/orders`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const url = new URL(request.url);
    const filtered = filterByCluster(getDb().orders, url);
    const { rows, meta } = paginate(filtered, url);
    return ok(rows, meta);
  }),
  http.get(`${BASE}/orders/:id`, ({ params }) => {
    const order = getDb().orders.find((o) => o.id === params.id || o.orderNumber === params.id);
    if (!order) return fail('NOT_FOUND', 'Order not found', 404);
    return ok(order);
  }),
  http.post(`${BASE}/orders`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const idem = request.headers.get('Idempotency-Key');
    if (idem && idempotencyStore.has(idem)) {
      return ok(idempotencyStore.get(idem), undefined, 201);
    }
    const body = (await request.json()) as {
      clusterId: string;
      customerId: string;
      productId: string;
      quantity: number;
      priority?: Order['priority'];
      dueDate?: string;
    };
    const db = getDb();
    const cluster = db.clusters.find((c) => c.id === body.clusterId) ?? db.clusters[0];
    const customer = db.customers.find((c) => c.id === body.customerId) ?? db.customers[0];
    const prod = db.products.find((p) => p.id === body.productId) ?? db.products[0];
    const variant = prod.variants[0];
    const qty = Math.max(1, Number(body.quantity ?? 1));
    const subtotal = roundToPaisa(qty * variant.wholesalePrice);
    const gst = calculateGST({
      taxableAmount: subtotal,
      gstRatePercent: prod.gstRatePercent,
      clusterState: cluster.state,
      buyerState: customer.state,
      isExport: customer.state === 'Export',
    });

    const seq = db.orders.length + 1;
    const order: Order = {
      id: `ORD-${String(seq).padStart(4, '0')}`,
      orderNumber: `AF-2026-${String(seq).padStart(4, '0')}`,
      clusterId: cluster.id,
      customerId: customer.id,
      customerName: customer.name,
      customerState: customer.state,
      isExport: customer.state === 'Export',
      status: 'Confirmed',
      priority: body.priority ?? 'normal',
      riskLevel: 'green',
      orderDate: new Date().toISOString(),
      dueDate: body.dueDate ?? new Date(Date.now() + 14 * 86400_000).toISOString(),
      subtotal,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      totalAmount: gst.grandTotal,
      paidAmount: 0,
      paymentStatus: 'unpaid',
      isCustomOrder: false,
      lines: [
        {
          id: `OL-${seq}-1`,
          productId: prod.id,
          productName: prod.name,
          sku: variant.sku,
          variantLabel: `${variant.size} • ${variant.color}`,
          quantity: qty,
          unitPrice: variant.wholesalePrice,
          gstRatePercent: prod.gstRatePercent,
          lineTotal: subtotal,
          productionProgressPct: 0,
        },
      ],
    };
    db.orders.unshift(order);

    // Auto-create linked GST Invoice
    db.invoices.unshift({
      id: `INV-${String(seq).padStart(4, '0')}`,
      invoiceNumber: `INV-AF-26-${String(seq).padStart(4, '0')}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      clusterId: cluster.id,
      customerId: customer.id,
      customerName: customer.name,
      customerGstin: customer.gstin,
      issueDate: order.orderDate,
      dueDate: order.dueDate,
      taxType: gst.taxType,
      subtotal,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      totalAmount: gst.grandTotal,
      paidAmount: 0,
      status: 'issued',
    });

    if (idem) idempotencyStore.set(idem, order);
    return ok(order, undefined, 201);
  }),
  http.post(`${BASE}/orders/:id/status`, async ({ params, request }) => {
    const { status } = (await request.json()) as { status: OrderStatus };
    const order = getDb().orders.find((o) => o.id === params.id);
    if (!order) return fail('NOT_FOUND', 'Order not found', 404);
    order.status = status;
    return ok(order);
  }),

  http.get(`${BASE}/invoices`, ({ request }) => ok(filterByCluster(getDb().invoices, new URL(request.url)))),
  http.post(`${BASE}/payments-received`, async ({ request }) => {
    const { invoiceId, amount } = (await request.json()) as { invoiceId: string; amount: number; mode: string };
    const inv = getDb().invoices.find((i) => i.id === invoiceId);
    if (!inv) return fail('NOT_FOUND', 'Invoice not found', 404);
    inv.paidAmount = Math.min(inv.totalAmount, roundToPaisa(inv.paidAmount + Number(amount)));
    inv.status = inv.paidAmount >= inv.totalAmount ? 'paid' : 'partial';
    return ok(inv);
  }),

  // -------------------- PROCUREMENT & INVENTORY --------------------
  http.get(`${BASE}/suppliers`, () => ok(getDb().suppliers)),
  http.get(`${BASE}/purchase-orders`, ({ request }) => ok(filterByCluster(getDb().purchaseOrders, new URL(request.url)))),
  http.post(`${BASE}/purchase-orders`, async ({ request }) => {
    const body = (await request.json()) as { clusterId: string; supplierId: string; materialId: string; qty: number };
    const db = getDb();
    const sup = db.suppliers.find((s) => s.id === body.supplierId) ?? db.suppliers[0];
    const mat = db.materials.find((m) => m.id === body.materialId) ?? db.materials[0];
    const total = roundToPaisa(body.qty * mat.unitCost);
    const po: PurchaseOrder = {
      id: `PO-${String(db.purchaseOrders.length + 1).padStart(4, '0')}`,
      poNumber: `PO-AF-26-${String(db.purchaseOrders.length + 1).padStart(3, '0')}`,
      clusterId: body.clusterId || mat.clusterId,
      supplierId: sup.id,
      supplierName: sup.name,
      status: total > 50000 ? 'Pending Approval' : 'Sent',
      orderDate: new Date().toISOString(),
      expectedDate: new Date(Date.now() + sup.leadTimeDays * 86400_000).toISOString(),
      totalAmount: total,
      requiresHeadApproval: total > 50000,
      items: [{ materialId: mat.id, materialName: mat.name, qty: body.qty, unit: mat.unit, unitPrice: mat.unitCost }],
    };
    db.purchaseOrders.unshift(po);
    return ok(po, undefined, 201);
  }),
  http.post(`${BASE}/purchase-orders/:id/approve`, ({ params }) => {
    const po = getDb().purchaseOrders.find((p) => p.id === params.id);
    if (!po) return fail('NOT_FOUND', 'PO not found', 404);
    po.status = 'Sent';
    return ok(po);
  }),
  http.get(`${BASE}/procurement/suggestions`, () => {
    const low = getDb().materials.filter((m) => m.lowStock);
    return ok(
      low.map((m) => ({
        materialId: m.id,
        materialName: m.name,
        clusterId: m.clusterId,
        currentQty: m.stockQty,
        reorderLevel: m.reorderLevel,
        suggestedQty: m.maxLevel - m.stockQty,
        estimatedCost: roundToPaisa((m.maxLevel - m.stockQty) * m.unitCost),
        unit: m.unit,
      })),
    );
  }),
  http.get(`${BASE}/materials`, ({ request }) => ok(filterByCluster(getDb().materials, new URL(request.url)))),
  http.get(`${BASE}/stock/summary`, ({ request }) => {
    const mats = filterByCluster(getDb().materials, new URL(request.url));
    const totalValue = mats.reduce((acc, m) => acc + m.stockQty * m.unitCost, 0);
    return ok({
      totalStockValue: roundToPaisa(totalValue),
      lowStockCount: mats.filter((m) => m.lowStock).length,
      expiryAlertCount: mats.filter((m) => Boolean(m.expiryAlert)).length,
      materialsCount: mats.length,
    });
  }),
  http.post(`${BASE}/stock-movements`, async ({ request }) => {
    const body = (await request.json()) as { materialId: string; type: 'receive' | 'issue' | 'wastage'; qty: number };
    const mat = getDb().materials.find((m) => m.id === body.materialId);
    if (!mat) return fail('NOT_FOUND', 'Material not found', 404);
    if (body.type === 'receive') mat.stockQty += Number(body.qty);
    else mat.stockQty = Math.max(0, mat.stockQty - Number(body.qty));
    mat.lowStock = mat.stockQty <= mat.reorderLevel;
    return ok(mat, undefined, 201);
  }),

  // -------------------- PRODUCTION --------------------
  http.get(`${BASE}/work-orders`, ({ request }) => ok(filterByCluster(getDb().workOrders, new URL(request.url)))),
  http.get(`${BASE}/production/board`, ({ request }) => ok(filterByCluster(getDb().workOrders, new URL(request.url)))),
  http.patch(`${BASE}/work-orders/:id/stages/:stageId`, async ({ params, request }) => {
    const body = (await request.json()) as { stage?: WorkOrder['currentStage']; status?: WorkOrder['status']; completedQty?: number };
    const wo = getDb().workOrders.find((w) => w.id === params.id);
    if (!wo) return fail('NOT_FOUND', 'Work order not found', 404);
    if (body.stage) wo.currentStage = body.stage;
    if (body.status) wo.status = body.status;
    if (typeof body.completedQty === 'number') wo.completedQty = body.completedQty;
    return ok(wo);
  }),
  http.get(`${BASE}/production/bottlenecks`, () => {
    const wos = getDb().workOrders;
    const counts = new Map<string, number>();
    for (const w of wos) counts.set(w.currentStage, (counts.get(w.currentStage) ?? 0) + 1);
    return ok(Array.from(counts.entries()).map(([stage, wipCount]) => ({ stage, wipCount })));
  }),

  // -------------------- QUALITY --------------------
  http.get(`${BASE}/inspections`, ({ request }) => ok(filterByCluster(getDb().inspections, new URL(request.url)))),
  http.post(`${BASE}/inspections`, async ({ request }) => {
    const body = (await request.json()) as Partial<QualityInspection>;
    const db = getDb();
    const created: QualityInspection = {
      id: `INSP-${String(db.inspections.length + 1).padStart(4, '0')}`,
      inspectionNumber: `QC-26-${String(db.inspections.length + 1).padStart(4, '0')}`,
      clusterId: body.clusterId ?? 'CL-01',
      workOrderId: body.workOrderId ?? 'WO-0001',
      woNumber: body.woNumber ?? 'WO-26-0001',
      productName: body.productName ?? 'Kanchipuram Korvai Pure Silk Saree',
      batchCode: `B-${Date.now().toString().slice(-4)}`,
      inspectorName: body.inspectorName ?? 'Anitha Velu (QC)',
      sampleSize: body.sampleSize ?? 10,
      passedCount: body.passedCount ?? 10,
      failedCount: body.failedCount ?? 0,
      grade: body.grade ?? 'A',
      certificateCode: body.grade === 'A' || body.grade === 'B' ? `AF-CERT-${2026000 + db.inspections.length + 1}` : undefined,
      inspectedAt: new Date().toISOString(),
      status: 'completed',
    };
    db.inspections.unshift(created);
    return ok(created, undefined, 201);
  }),
  http.get(`${BASE}/defects`, ({ request }) => ok(filterByCluster(getDb().defects, new URL(request.url)))),
  http.get(`${BASE}/certificates/verify/:code`, ({ params }) => {
    const insp = getDb().inspections.find((i) => i.certificateCode === params.code) ?? getDb().inspections[0];
    return ok(insp);
  }),

  // -------------------- ATTENDANCE & WORK TRACKING --------------------
  http.get(`${BASE}/attendance/live`, ({ request }) => {
    const today = new Date().toISOString().slice(0, 10);
    const list = filterByCluster(getDb().attendance, new URL(request.url)).filter((a) => a.date === today);
    return ok(list);
  }),
  http.get(`${BASE}/attendance/register`, ({ request }) => {
    const url = new URL(request.url);
    const date = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
    return ok(filterByCluster(getDb().attendance, url).filter((a) => a.date === date));
  }),
  http.get(`${BASE}/attendance/anomalies`, ({ request }) =>
    ok(filterByCluster(getDb().attendance, new URL(request.url)).filter((a) => Boolean(a.anomalyFlag))),
  ),
  http.post(`${BASE}/attendance/check-in`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const body = (await request.json()) as {
      memberId: string;
      memberName: string;
      clusterId: string;
      workshopId: string;
      method: AttendanceRecord['method'];
      withinGeoFence?: boolean;
    };
    const db = getDb();
    const today = new Date().toISOString().slice(0, 10);
    const rec: AttendanceRecord = {
      id: `ATT-${Date.now()}`,
      memberId: body.memberId || 'ART-001',
      memberName: body.memberName || 'Meenakshi Sundaram',
      clusterId: body.clusterId || 'CL-01',
      workshopId: body.workshopId || 'WS-01',
      date: today,
      checkInTime: new Date().toISOString(),
      method: body.method ?? 'geo_selfie',
      status: 'present',
      withinGeoFence: body.withinGeoFence ?? true,
    };
    db.attendance.unshift(rec);
    return ok(rec, undefined, 201);
  }),
  http.post(`${BASE}/attendance/check-out`, async ({ request }) => {
    const body = (await request.json()) as { memberId: string };
    const today = new Date().toISOString().slice(0, 10);
    const rec = getDb().attendance.find((a) => a.memberId === body.memberId && a.date === today);
    if (rec) rec.checkOutTime = new Date().toISOString();
    return ok(rec ?? { checkedOut: true, time: new Date().toISOString() });
  }),

  http.get(`${BASE}/work-logs`, ({ request }) => {
    const url = new URL(request.url);
    const filtered = filterByCluster(getDb().workLogs, url);
    const { rows, meta } = paginate(filtered, url);
    return ok(rows, meta);
  }),
  http.post(`${BASE}/work-logs`, async ({ request }) => {
    const blocked = await guardLatencyAndFailure(request);
    if (blocked) return blocked;
    const body = (await request.json()) as {
      memberId: string;
      memberName: string;
      clusterId: string;
      workOrderId: string;
      woNumber: string;
      productName: string;
      stage: string;
      quantity: number;
      unit: string;
      pieceRate: number;
      qualityGrade?: 'A' | 'B' | 'C';
    };
    const qty = Math.max(1, Number(body.quantity ?? 1));
    const rate = Number(body.pieceRate ?? 350);
    const wl: WorkLog = {
      id: `WL-${Date.now()}`,
      memberId: body.memberId || 'ART-001',
      memberName: body.memberName || 'Meenakshi Sundaram',
      clusterId: body.clusterId || 'CL-01',
      workOrderId: body.workOrderId || 'WO-0001',
      woNumber: body.woNumber || 'WO-26-0001',
      productName: body.productName || 'Kanchipuram Korvai Pure Silk Saree',
      stage: body.stage || 'Weaving',
      quantity: qty,
      unit: body.unit || 'piece',
      pieceRate: rate,
      amount: roundToPaisa(qty * rate),
      qualityGrade: body.qualityGrade ?? 'A',
      loggedAt: new Date().toISOString(),
      approvalStatus: 'pending',
    };
    getDb().workLogs.unshift(wl);
    return ok(wl, undefined, 201);
  }),
  http.patch(`${BASE}/work-logs/:id/approve`, ({ params }) => {
    const wl = getDb().workLogs.find((x) => x.id === params.id);
    if (!wl) return fail('NOT_FOUND', 'Work log not found', 404);
    wl.approvalStatus = 'approved';
    return ok(wl);
  }),
  http.post(`${BASE}/work-logs/bulk-approve`, async ({ request }) => {
    const { ids } = (await request.json()) as { ids: string[] };
    for (const wl of getDb().workLogs) {
      if (ids.includes(wl.id)) wl.approvalStatus = 'approved';
    }
    return ok({ approvedCount: ids.length });
  }),

  // -------------------- PAYROLL & FINANCE --------------------
  http.get(`${BASE}/pay-periods`, ({ request }) => ok(filterByCluster(getDb().payPeriods, new URL(request.url)))),
  http.get(`${BASE}/payroll/:periodId/lines`, ({ params }) =>
    ok(getDb().payrollLines.filter((l) => l.payPeriodId === params.periodId)),
  ),
  http.post(`${BASE}/pay-periods/:id/calculate`, ({ params }) => {
    const db = getDb();
    const period = db.payPeriods.find((p) => p.id === params.id);
    if (!period) return fail('NOT_FOUND', 'Pay period not found', 404);
    const lines = db.payrollLines.filter((l) => l.payPeriodId === period.id);
    // Re-evaluate via pure payroll engine
    let gross = 0;
    let ded = 0;
    let net = 0;
    for (const l of lines) {
      const calc = calculateNetPayroll({
        pieceRateEarnings: l.pieceRateEarnings,
        attendanceEarnings: l.attendanceEarnings,
        bonuses: l.bonuses,
        tdsStatutory: l.tdsStatutory,
        advanceDeduction: l.advanceDeduction,
        toolOrDamageDeduction: l.toolOrDamageDeduction,
        savingsContribution: l.savingsContribution,
      });
      l.grossPay = calc.grossPay;
      l.totalDeductions = calc.appliedDeductions.totalDeductions;
      l.netPayable = calc.netPayable;
      gross = roundToPaisa(gross + l.grossPay);
      ded = roundToPaisa(ded + l.totalDeductions);
      net = roundToPaisa(net + l.netPayable);
    }
    period.status = 'calculated';
    period.totalGross = gross;
    period.totalDeductions = ded;
    period.totalNet = net;
    return ok({ period, lines });
  }),
  http.get(`${BASE}/payment-runs`, ({ request }) => ok(filterByCluster(getDb().paymentRuns, new URL(request.url)))),
  http.post(`${BASE}/payment-runs/:id/approve`, ({ params }) => {
    const run = getDb().paymentRuns.find((r) => r.id === params.id);
    if (!run) return fail('NOT_FOUND', 'Payment run not found', 404);
    run.status = 'Paid';
    run.approvedBy = 'Cluster Head';
    run.executedAt = new Date().toISOString();
    return ok(run);
  }),
  http.get(`${BASE}/advances`, ({ request }) => ok(filterByCluster(getDb().advances, new URL(request.url)))),
  http.post(`${BASE}/advances`, async ({ request }) => {
    const body = (await request.json()) as { memberId: string; memberName: string; clusterId: string; amount: number; reason: string };
    const created = {
      id: `ADV-${Date.now()}`,
      memberId: body.memberId || 'ART-001',
      memberName: body.memberName || 'Meenakshi Sundaram',
      clusterId: body.clusterId || 'CL-01',
      amount: Number(body.amount),
      outstanding: Number(body.amount),
      installmentPerPeriod: Math.round(Number(body.amount) / 6),
      reason: body.reason || 'Workshop material advance',
      status: 'pending' as const,
      requestedAt: new Date().toISOString(),
    };
    getDb().advances.unshift(created);
    return ok(created, undefined, 201);
  }),

  http.get(`${BASE}/tax/gst-summary`, () => {
    const invs = getDb().invoices;
    const cgst = roundToPaisa(invs.reduce((a, b) => a + b.cgst, 0));
    const sgst = roundToPaisa(invs.reduce((a, b) => a + b.sgst, 0));
    const igst = roundToPaisa(invs.reduce((a, b) => a + b.igst, 0));
    const taxable = roundToPaisa(invs.reduce((a, b) => a + b.subtotal, 0));
    return ok({ taxableValue: taxable, cgst, sgst, igst, totalTax: roundToPaisa(cgst + sgst + igst), invoiceCount: invs.length });
  }),

  // -------------------- AI & DASHBOARDS & IMPACT --------------------
  http.get(`${BASE}/dashboards/:role`, ({ request }) => {
    const db = getDb();
    const url = new URL(request.url);
    const range = url.searchParams.get('range') || '30d';
    const now = Date.now();
    const days = range === 'today' ? 1 : range === '7d' ? 7 : range === 'season' ? 120 : 30;
    const cutoff = now - days * 86400_000;
    const allOrders = filterByCluster(db.orders, url);
    const orders = allOrders.filter((o) => new Date(o.orderDate).getTime() >= cutoff);
    const wos = filterByCluster(db.workOrders, url);
    const mats = filterByCluster(db.materials, url);
    const today = new Date().toISOString().slice(0, 10);
    const attToday = filterByCluster(db.attendance, url).filter((a) => a.date === today);
    const presentCount = attToday.filter((a) => a.status === 'present' || a.status === 'late').length;

    return ok({
      kpis: {
        ordersInProgress: orders.filter((o) => o.status === 'In Production' || o.status === 'Confirmed').length,
        totalOrdersInRange: orders.length,
        revenueInRange: roundToPaisa(orders.reduce((a, b) => a + b.totalAmount, 0)),
        onTimeDeliveryPct: 91.4,
        productionOutputWeek: wos.reduce((a, b) => a + b.completedQty, 0),
        wagesDueWeek: db.payPeriods[1].totalNet,
        stockValue: roundToPaisa(mats.reduce((a, b) => a + b.stockQty * b.unitCost, 0)),
        defectRatePct: 2.4,
        presentToday: presentCount,
        totalArtisans: filterByCluster(db.members, url).length,
      },
      trendSeries: [
        { month: range === 'today' ? 'Morning' : 'Period 1', handloom: 180000, pottery: 95000, woodcraft: 75000 },
        { month: range === 'today' ? 'Midday' : 'Period 2', handloom: 240000, pottery: 135000, woodcraft: 110000 },
        { month: range === 'today' ? 'Afternoon' : 'Current', handloom: roundToPaisa(orders.reduce((a, b) => a + b.totalAmount, 0)), pottery: 165000, woodcraft: 130000 },
      ],
      pipelineFunnel: [
        { stage: 'Confirmed', count: orders.filter((o) => o.status === 'Confirmed').length },
        { stage: 'In Production', count: orders.filter((o) => o.status === 'In Production').length },
        { stage: 'Quality Check', count: orders.filter((o) => o.status === 'Quality Check').length },
        { stage: 'Ready Dispatch', count: orders.filter((o) => o.status === 'Ready to Dispatch' || o.status === 'Delivered').length },
      ],
      aiInsights: filterByCluster(db.aiInsights, url),
    });
  }),

  http.get(`${BASE}/ai/forecast/demand`, () => ok(getDb().aiInsights)),
  http.patch(`${BASE}/ai/anomalies/:id/feedback`, async ({ params, request }) => {
    const { status } = (await request.json()) as { status: 'pending' | 'accepted' | 'overridden' | 'dismissed' };
    const ins = getDb().aiInsights.find((a) => a.id === params.id);
    if (ins) ins.status = status;
    return ok(ins);
  }),
  http.post(`${BASE}/ai/assistant/chat`, async ({ request }) => {
    const { prompt } = (await request.json()) as { prompt: string };
    const p = prompt.toLowerCase();
    let reply = 'I checked your authorized cluster workspace: 148 active orders, 91.4% on-time delivery, and 40 artisans scheduled this week.';
    if (p.includes('earn') || p.includes('wage') || p.includes('कमाई')) {
      reply = 'Your approved piece-rate earnings this week are ₹3,850.00 across 11 logged pieces, with ₹700.00 pending supervisor verification.';
    } else if (p.includes('order')) {
      reply = 'Order AF-2026-0001 (FabHeritage Retail) is currently in Weaving (65% complete), due in 6 days.';
    }
    return ok({ reply, confidence: 0.92, sources: ['Authorized Work Logs', 'Cluster Payroll Ledger'] });
  }),
  http.post(`${BASE}/ai/voice/parse`, async ({ request }) => {
    const { transcript } = (await request.json()) as { transcript: string };
    const numMatch = transcript.match(/\d+/);
    return ok({
      transcript,
      parsed: {
        quantity: numMatch ? Number(numMatch[0]) : 2,
        unit: transcript.toLowerCase().includes('meter') ? 'meter' : 'piece',
        stage: 'Weaving',
        productName: 'Kanchipuram Korvai Pure Silk Saree',
      },
      confidence: 0.88,
    });
  }),
  http.post(`${BASE}/ai/vision/defects`, () =>
    ok({
      findings: [
        { label: 'Minor weft density variation', confidence: 0.86, box: { x: 24, y: 38, w: 28, h: 18 }, severity: 'minor' },
        { label: 'Natural dye edge fade', confidence: 0.74, box: { x: 60, y: 18, w: 20, h: 22 }, severity: 'minor' },
      ],
      recommendedGrade: 'B',
    }),
  ),

  http.get(`${BASE}/impact/summary`, () => {
    const db = getDb();
    const womenCount = db.members.filter((m) => m.gender === 'F').length;
    return ok({
      totalArtisansSupported: db.members.length,
      womenParticipationPct: Math.round((womenCount / db.members.length) * 100),
      totalWagesDisbursedYtd: 4865400,
      avgMonthlyIncomeUpliftPct: 28.5,
      certifiedMasterArtisans: db.members.filter((m) => m.skillLevel === 'master').length,
      giTaggedClusters: db.clusters.length,
    });
  }),

  // -------------------- BUYER PORTAL & TRACEABILITY --------------------
  http.get(`${BASE}/buyer/catalog`, () => ok(getDb().products.filter((p) => p.lifecycle === 'active'))),
  http.get(`${BASE}/buyer/products/:slug`, ({ params }) => {
    const p = getDb().products.find((x) => x.slug === params.slug || x.id === params.slug);
    return p ? ok(p) : fail('NOT_FOUND', 'Product not found', 404);
  }),
  http.get(`${BASE}/cart`, () => ok(cartItems)),
  http.post(`${BASE}/cart`, async ({ request }) => {
    const item = (await request.json()) as (typeof cartItems)[number];
    const existing = cartItems.find((c) => c.productId === item.productId);
    if (existing) existing.qty += item.qty;
    else cartItems.push(item);
    return ok(cartItems);
  }),
  http.post(`${BASE}/checkout`, async ({ request }) => {
    const body = (await request.json()) as { customerName: string; paymentMethod: string };
    const total = cartItems.reduce((a, b) => a + b.price * b.qty, 0);
    cartItems.length = 0;
    return ok({ orderNumber: `AF-2026-WEB-${Date.now().toString().slice(-4)}`, customerName: body.customerName, totalPaid: total, status: 'Confirmed' }, undefined, 201);
  }),
  http.get(`${BASE}/wishlist`, () => ok(Array.from(wishlistIds))),
  http.post(`${BASE}/wishlist`, async ({ request }) => {
    const { productId } = (await request.json()) as { productId: string };
    if (wishlistIds.has(productId)) wishlistIds.delete(productId);
    else wishlistIds.add(productId);
    return ok(Array.from(wishlistIds));
  }),
  http.get(`${BASE}/trace/:code`, ({ params }) => {
    const db = getDb();
    const insp = db.inspections.find((i) => i.certificateCode === params.code) ?? db.inspections[0];
    const prod = db.products.find((p) => p.clusterId === insp.clusterId) ?? db.products[0];
    const cluster = db.clusters.find((c) => c.id === insp.clusterId) ?? db.clusters[0];
    return ok({
      code: params.code,
      productName: insp.productName,
      clusterName: cluster.name,
      originVillage: prod.originVillage,
      artisanName: prod.artisanCredit,
      certifications: cluster.certifications,
      grade: insp.grade,
      inspectedAt: insp.inspectedAt,
      materials: prod.bom.map((b) => b.materialName),
    });
  }),

  // -------------------- NOTIFICATIONS, SETTINGS, RBAC, AUDIT, SUPPORT --------------------
  http.get(`${BASE}/notifications`, () => ok(getDb().notifications)),
  http.patch(`${BASE}/notifications/:id/read`, ({ params }) => {
    const n = getDb().notifications.find((x) => x.id === params.id);
    if (n) n.read = true;
    return ok(n);
  }),
  http.get(`${BASE}/users`, () => ok(getDb().users)),
  http.get(`${BASE}/roles`, () =>
    ok(
      (Object.keys(ROLE_META) as RoleId[]).map((id) => ({
        id,
        ...ROLE_META[id],
        permissions: roleMatrices[id],
      })),
    ),
  ),
  http.patch(`${BASE}/roles/:id`, async ({ params, request }) => {
    const id = params.id as RoleId;
    const { permissions } = (await request.json()) as { permissions: typeof DEFAULT_ROLE_MATRICES['super_admin'] };
    roleMatrices[id] = permissions;
    return ok({ id, permissions });
  }),
  http.get(`${BASE}/audit-logs`, () => ok(getDb().auditLogs)),
  http.get(`${BASE}/feature-flags`, () => ok(featureFlags)),
  http.put(`${BASE}/feature-flags`, async ({ request }) => {
    const updates = (await request.json()) as Record<string, boolean>;
    Object.assign(featureFlags, updates);
    return ok(featureFlags);
  }),
  http.get(`${BASE}/tickets`, () => ok(supportTickets)),
  http.post(`${BASE}/tickets`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const t = { id: `TKT-${100 + supportTickets.length + 1}`, ...body, status: 'open', createdAt: new Date().toISOString() };
    supportTickets.unshift(t);
    return ok(t, undefined, 201);
  }),
];
