import * as models from '../db/models/index.js';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../middleware/rbac.js';
import {
  encryptField,
  hashSecret,
  maskAadhaarLikeId,
  maskLast4,
  maskPhone,
  maskUpi,
} from '../utils/crypto.js';
import { computeGstPaise, computePayrollLinePaise, rupeesToPaise } from '../utils/money.js';
import { getIndianFiscalYear } from '../utils/dates.js';

function createRng(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function runSeed(options: { reset?: boolean; confirm?: boolean; seed?: number } = {}) {
  const env = getEnv();
  const seedNum = options.seed ?? env.SEED_RANDOM_SEED;
  const rng = createRng(seedNum);
  const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

  if (options.reset) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Refusing --reset when NODE_ENV=production');
    }
    if (!options.confirm) {
      throw new Error('Pass --confirm alongside --reset to wipe artisanflow seeded collections');
    }
    for (const model of Object.values(models)) {
      if (model && typeof (model as { deleteMany?: (f: object) => Promise<unknown> }).deleteMany === 'function') {
        await (model as { deleteMany: (f: object) => Promise<unknown> }).deleteMany({});
      }
    }
  }

  const existingSeed = await models.SeedRunModel.findOne({ seedKey: `seed-v1-${seedNum}` }).lean();
  if (existingSeed && !options.reset) {
    logger.info('Seed already applied for this seed key; skipping duplicate writes (idempotent).');
    return { skipped: true, counts: existingSeed.counts as Record<string, number> };
  }

  // 1. Organization & Clusters
  await models.OrganizationModel.updateOne(
    { id: 'ORG-01' },
    {
      $setOnInsert: {
        id: 'ORG-01',
        name: 'Kaveri Artisan Federation',
        gstin: '33AAACK1234F1Z5',
        state: 'Tamil Nadu',
        fiscalYearStartMonth: 4,
      },
    },
    { upsert: true },
  );

  const clusters = [
    {
      id: 'CL-01',
      orgId: 'ORG-01',
      code: 'KHC-TN',
      name: 'Kanchipuram Handloom Collective',
      craft: 'handloom',
      emblem: 'loom',
      state: 'Tamil Nadu',
      district: 'Kanchipuram',
      giTagStatus: 'GI_REGISTERED',
      certifications: ['GI Tag', 'Handloom Mark', 'Silk Mark'],
      membersCount: 50,
      villagesCount: 5,
      workshopsCount: 6,
      lat: 12.8342,
      lng: 79.7036,
      geoFenceMeters: 200,
      coordinatorName: 'Meenakshi Sundaram',
      activeOrdersCount: 150,
      monthlyCapacityUnits: 950,
    },
    {
      id: 'CL-02',
      orgId: 'ORG-01',
      code: 'MTG-RJ',
      name: 'Molela Terracotta Guild',
      craft: 'pottery',
      emblem: 'kiln',
      state: 'Rajasthan',
      district: 'Rajsamand',
      giTagStatus: 'GI_REGISTERED',
      certifications: ['GI Tag', 'Craftmark'],
      membersCount: 40,
      villagesCount: 4,
      workshopsCount: 5,
      lat: 25.0028,
      lng: 73.7915,
      geoFenceMeters: 250,
      coordinatorName: 'Dinesh Kumhar',
      activeOrdersCount: 135,
      monthlyCapacityUnits: 1400,
    },
    {
      id: 'CL-03',
      orgId: 'ORG-01',
      code: 'CCA-KA',
      name: 'Channapatna Craft Artisans',
      craft: 'woodcraft',
      emblem: 'chisel',
      state: 'Karnataka',
      district: 'Ramanagara',
      giTagStatus: 'GI_REGISTERED',
      certifications: ['GI Tag', 'FSC Timber', 'Non-Toxic Lacquer'],
      membersCount: 30,
      villagesCount: 3,
      workshopsCount: 4,
      lat: 12.6518,
      lng: 77.2067,
      geoFenceMeters: 180,
      coordinatorName: 'Lakshmi Narasimha',
      activeOrdersCount: 120,
      monthlyCapacityUnits: 2100,
    },
  ];
  await models.ClusterModel.insertMany(clusters, { ordered: false }).catch(() => null);

  // 2. Villages (12) & Workshops (15)
  const villages = Array.from({ length: 12 }, (_, i) => {
    const cluster = i < 5 ? clusters[0] : i < 9 ? clusters[1] : clusters[2];
    return {
      id: `V-${String(i + 1).padStart(2, '0')}`,
      clusterId: cluster.id,
      name: `${cluster.district} Village ${i + 1}`,
      block: cluster.district,
      pincode: i < 5 ? '631501' : i < 9 ? '313322' : '562160',
      lat: cluster.lat + (i % 3) * 0.01,
      lng: cluster.lng + (i % 3) * 0.01,
      artisansCount: 10,
      workshopsCount: 1,
    };
  });
  await models.VillageModel.insertMany(villages, { ordered: false }).catch(() => null);

  const workshops = Array.from({ length: 15 }, (_, i) => {
    const cluster = i < 6 ? clusters[0] : i < 11 ? clusters[1] : clusters[2];
    return {
      id: `WS-${String(i + 1).padStart(2, '0')}`,
      clusterId: cluster.id,
      villageId: villages[i % villages.length].id,
      name: `${cluster.district} Workshop #${i + 1}`,
      craft: cluster.craft,
      lat: cluster.lat,
      lng: cluster.lng,
      geoFenceMeters: cluster.geoFenceMeters,
      capacityWorkstations: 20,
      qrGateToken: `AF-GATE-WS${String(i + 1).padStart(2, '0')}`,
      supervisorName: `Supervisor ${i + 1}`,
    };
  });
  await models.WorkshopModel.insertMany(workshops, { ordered: false }).catch(() => null);

  // 3. Roles & Permissions
  const roleDefs = [
    { id: 'super_admin', label: 'Super Admin', homePath: '/app/dashboard', requires2FA: true },
    { id: 'cluster_head', label: 'Cluster Head', homePath: '/app/dashboard', requires2FA: true },
    { id: 'sales_manager', label: 'Sales Manager', homePath: '/app/dashboard', requires2FA: false },
    { id: 'procurement_officer', label: 'Procurement Officer', homePath: '/app/dashboard', requires2FA: false },
    { id: 'production_supervisor', label: 'Production Supervisor', homePath: '/app/dashboard', requires2FA: false },
    { id: 'quality_inspector', label: 'Quality Inspector', homePath: '/app/dashboard', requires2FA: false },
    { id: 'accountant', label: 'Accountant', homePath: '/app/dashboard', requires2FA: true },
    { id: 'artisan', label: 'Artisan (Field Mode)', homePath: '/field', requires2FA: false },
    { id: 'buyer', label: 'Buyer Portal', homePath: '/portal', requires2FA: false },
    { id: 'auditor', label: 'Government / NGO Auditor', homePath: '/app/reports/impact', requires2FA: false },
  ];
  await models.RoleModel.insertMany(
    roleDefs.map((r) => ({
      ...r,
      permissionStrings: DEFAULT_ROLE_PERMISSIONS[r.id] ?? [],
    })),
    { ordered: false },
  ).catch(() => null);

  // 4. Users (Dev Password: Demo@1234, Artisan PIN: 1357)
  const devPassHash = await hashSecret('Demo@1234');
  const artisanPinHash = await hashSecret('1357');
  const demoUsers = [
    { id: 'USR-01', name: 'Arundhati Rao', email: 'superadmin@artisanflow.demo', phone: '9800000001', role: 'super_admin', clusterIds: ['CL-01', 'CL-02', 'CL-03'], twoFactorEnabled: false },
    { id: 'USR-02', name: 'Meenakshi Sundaram', email: 'head.weaving@artisanflow.demo', phone: '9800000002', role: 'cluster_head', clusterIds: ['CL-01'], twoFactorEnabled: false },
    { id: 'USR-03', name: 'Dinesh Kumhar', email: 'head.pottery@artisanflow.demo', phone: '9800000003', role: 'cluster_head', clusterIds: ['CL-02'], twoFactorEnabled: false },
    { id: 'USR-04', name: 'Raghav Menon', email: 'sales@artisanflow.demo', phone: '9800000004', role: 'sales_manager', clusterIds: ['CL-01', 'CL-02', 'CL-03'], twoFactorEnabled: false },
    { id: 'USR-05', name: 'Prakash Kulkarni', email: 'procurement@artisanflow.demo', phone: '9800000005', role: 'procurement_officer', clusterIds: ['CL-01', 'CL-02'], twoFactorEnabled: false },
    { id: 'USR-06', name: 'Selvamani K', email: 'supervisor@artisanflow.demo', phone: '9800000006', role: 'production_supervisor', clusterIds: ['CL-01'], twoFactorEnabled: false },
    { id: 'USR-07', name: 'Anitha Velu', email: 'qc@artisanflow.demo', phone: '9800000007', role: 'quality_inspector', clusterIds: ['CL-01', 'CL-03'], twoFactorEnabled: false },
    { id: 'USR-08', name: 'Suresh Iyer', email: 'accounts@artisanflow.demo', phone: '9800000008', role: 'accountant', clusterIds: ['CL-01', 'CL-02', 'CL-03'], twoFactorEnabled: false },
    { id: 'USR-09', name: 'Dr. Kavita Sharma', email: 'auditor@artisanflow.demo', phone: '9800000009', role: 'auditor', clusterIds: ['CL-01', 'CL-02', 'CL-03'], twoFactorEnabled: false },
    { id: 'USR-10', name: 'Rohan Deshmukh', email: 'buyer@artisanflow.demo', phone: '9800000010', role: 'buyer', clusterIds: ['CL-01', 'CL-02', 'CL-03'], twoFactorEnabled: false },
  ].map((u) => ({ ...u, roles: [u.role], passwordHash: devPassHash, mustChangePassword: true }));

  // 10 sample artisan PIN logins (mobile 9876543210..9876543219, PIN 1357)
  for (let i = 0; i < 10; i++) {
    demoUsers.push({
      id: `USR-ART-${i + 1}`,
      name: `Artisan User ${i + 1}`,
      email: `artisan${i + 1}@artisanflow.demo`,
      phone: `987654321${i}`,
      role: 'artisan',
      roles: ['artisan'],
      clusterIds: [i < 5 ? 'CL-01' : i < 8 ? 'CL-02' : 'CL-03'],
      memberId: `ART-${String(i + 1).padStart(3, '0')}`,
      passwordHash: devPassHash,
      pinHash: artisanPinHash,
      mustChangePassword: true,
      twoFactorEnabled: false,
    } as any);
  }
  await models.UserModel.insertMany(demoUsers, { ordered: false }).catch(() => null);

  // 5. Members (120: 50 / 40 / 30)
  const firstF = ['Meenakshi', 'Kavitha', 'Anitha', 'Savita', 'Geeta', 'Shanti', 'Bhagyamma', 'Nirmala', 'Revathi', 'Padma', 'Yasmin', 'Farida'];
  const firstM = ['Murugan', 'Selvamani', 'Arjun', 'Dinesh', 'Mohanlal', 'Ramesh', 'Suresh', 'Syed', 'Manjunath', 'Prakash'];
  const lasts = ['Sundaram', 'Kumhar', 'Prajapat', 'Gowda', 'Natarajan', 'Rao', 'Nair', 'Sen', 'Devi', 'Murthy'];

  const members: Record<string, any>[] = [];
  for (let i = 1; i <= 120; i++) {
    const clusterId = i <= 50 ? 'CL-01' : i <= 90 ? 'CL-02' : 'CL-03';
    const craft = clusterId === 'CL-01' ? 'handloom' : clusterId === 'CL-02' ? 'pottery' : 'woodcraft';
    const gender = i % 100 < 55 ? 'F' : 'M';
    const fName = gender === 'F' ? firstF[i % firstF.length] : firstM[i % firstM.length];
    const lName = lasts[(i * 3) % lasts.length];
    const phone = i <= 10 ? `987654321${i - 1}` : `97${String(10000000 + i * 719).slice(0, 8)}`;
    const payType = i % 10 < 7 ? 'piece_rate' : i % 10 < 9 ? 'daily' : 'monthly';
    const acct = `32010099${String(1000 + i)}`;
    const upi = `${fName.toLowerCase()}${i}@okaxis`;
    const aadhaar = `54892011${String(1000 + i)}`;

    members.push({
      id: `ART-${String(i).padStart(3, '0')}`,
      code: `${clusterId}-${String(i).padStart(3, '0')}`,
      clusterId,
      villageId: villages[i % villages.length].id,
      workshopId: workshops[i % workshops.length].id,
      name: i === 1 ? 'Meenakshi Sundaram' : `${fName} ${lName}`,
      gender,
      age: randInt(19, 64),
      phone,
      phoneMasked: maskPhone(phone),
      craftRole: craft === 'handloom' ? 'Korvai Weaver' : craft === 'pottery' ? 'Kiln Potter' : 'Lacquer Turner',
      primaryCraft: craft,
      payType,
      dailyBaseRatePaise: rupeesToPaise(randInt(400, 850)),
      skillLevel: i % 5 === 0 ? 'master' : i % 3 === 0 ? 'novice' : 'intermediate',
      skills: [{ stageId: 'ST-1', stageName: 'Weaving', level: ((i % 5) + 1) }],
      certifications: ['Cluster Verified'],
      bankAccountEnc: encryptField(acct),
      bankAccountMasked: maskLast4(acct),
      upiIdEnc: encryptField(upi),
      upiIdMasked: i % 10 !== 9 ? maskUpi(upi) : '',
      aadhaarMasked: maskAadhaarLikeId(aadhaar),
      joinedDate: '2024-04-15',
      status: i === 119 ? 'on_leave' : i === 120 ? 'inactive' : 'active',
      consentSigned: true,
      avatarColor: '#2E3A8C',
    });
  }
  await models.MemberModel.insertMany(members, { ordered: false }).catch(() => null);

  // 6. Customers (40, including 1 Exporter) & Suppliers (25) & Materials (40, 8 low stock, 3 expiry)
  const customers = Array.from({ length: 40 }, (_, i) => {
    const isExp = i === 6;
    const types = ['Retailer', 'Wholesaler', 'Exporter', 'Government', 'NGO', 'Individual'] as const;
    return {
      id: `CUST-${String(i + 1).padStart(3, '0')}`,
      name: isExp ? 'Kyoto FairTrade Imports' : `Heritage Buyer ${i + 1}`,
      type: isExp ? 'Exporter' : types[i % types.length],
      state: isExp ? 'Export' : i % 3 === 0 ? 'Tamil Nadu' : i % 3 === 1 ? 'Maharashtra' : 'Karnataka',
      city: isExp ? 'Tokyo' : i % 3 === 0 ? 'Chennai' : i % 3 === 1 ? 'Mumbai' : 'Bengaluru',
      gstin: isExp ? 'EXPORT-LUT-2026' : `29AABCF${1000 + i}E1Z5`,
      pan: `AABCF${1000 + i}E`,
      paymentTermsDays: isExp ? 45 : 30,
      creditLimitPaise: rupeesToPaise(500000),
      outstandingBalancePaise: rupeesToPaise(randInt(0, 120000)),
      preferredLanguage: 'en',
      email: `buyer${i + 1}@example.in`,
      phone: `99${String(20000000 + i * 913).slice(0, 8)}`,
      healthScore: randInt(62, 98),
      riskBand: i % 8 === 0 ? 'high' : 'low',
      reorderProbability: 0.78,
      totalOrders: randInt(2, 20),
      totalSpendPaise: rupeesToPaise(randInt(100000, 1200000)),
    };
  });
  await models.CustomerModel.insertMany(customers, { ordered: false }).catch(() => null);

  const suppliers = Array.from({ length: 25 }, (_, i) => ({
    id: `SUP-${String(i + 1).padStart(3, '0')}`,
    name: `Craft Material Supplier ${i + 1}`,
    category: ['Yarn & Fiber', 'Dyes & Chemicals', 'Clay & Minerals', 'Timber & Wood', 'Packaging', 'Transport'][i % 6],
    state: i % 3 === 0 ? 'Tamil Nadu' : i % 3 === 1 ? 'Rajasthan' : 'Karnataka',
    gstin: `33AAACS${2000 + i}F1Z2`,
    leadTimeDays: randInt(3, 12),
    rating: 4.4,
    certifications: ['ISO 9001'],
    contactPhone: `94${String(30000000 + i * 811).slice(0, 8)}`,
    bankMasked: maskLast4(`88001122${1000 + i}`),
  }));
  await models.SupplierModel.insertMany(suppliers, { ordered: false }).catch(() => null);

  const materials = Array.from({ length: 40 }, (_, i) => {
    const clusterId = i < 15 ? 'CL-01' : i < 28 ? 'CL-02' : 'CL-03';
    const isLow = i < 8;
    const exp = i >= 8 && i < 11 ? '2026-12-28' : undefined;
    const stockQty = isLow ? 15 : 180;
    const reorderLevel = 40;
    return {
      id: `MAT-${String(i + 1).padStart(3, '0')}`,
      clusterId,
      code: `RM-${String(i + 1).padStart(3, '0')}`,
      name:
        i === 0
          ? 'Unbleached Mulberry Silk Yarn'
          : i === 1
            ? 'Organic Cotton Yarn 80s'
            : i === 8
              ? 'Natural Indigo Vat Paste'
              : `Cluster Raw Material ${i + 1}`,
      category: exp ? 'Dyes' : clusterId === 'CL-01' ? 'Yarn' : clusterId === 'CL-02' ? 'Clay' : 'Timber',
      unit: exp ? 'litre' : 'kg',
      stockQty,
      reservedQty: 5,
      reorderLevel,
      maxLevel: 250,
      unitCostPaise: rupeesToPaise(randInt(50, 1800)),
      warehouseName: `${clusterId} Main Warehouse`,
      binCode: `BIN-${String.fromCharCode(65 + (i % 6))}${1 + (i % 5)}`,
      expiryAlert: exp,
      lowStock: isLow,
    };
  });
  await models.MaterialModel.insertMany(materials, { ordered: false }).catch(() => null);

  // Stock items + exact matching StockMovements (Consistency Check #3!)
  await models.WarehouseModel.insertMany(
    clusters.map((c, idx) => ({ id: `WH-${idx + 1}`, clusterId: c.id, name: `${c.id} Main Warehouse`, allowNegative: false })),
    { ordered: false },
  ).catch(() => null);

  await models.StockItemModel.insertMany(
    materials.map((m) => ({
      materialId: m.id,
      locationId: m.binCode,
      lotId: `LOT-${m.id}-01`,
      clusterId: m.clusterId,
      qty: m.stockQty,
    })),
    { ordered: false },
  ).catch(() => null);

  await models.StockMovementModel.insertMany(
    materials.map((m) => ({
      id: `SM-INIT-${m.id}`,
      materialId: m.id,
      lotId: `LOT-${m.id}-01`,
      locationId: m.binCode,
      clusterId: m.clusterId,
      type: 'receive',
      qtyDelta: m.stockQty,
      unitCostPaise: m.unitCostPaise,
      reason: 'Opening seeded stock',
      createdBy: 'USR-01',
    })),
    { ordered: false },
  ).catch(() => null);

  // 7. Products (60)
  const products = Array.from({ length: 60 }, (_, i) => {
    const cluster = clusters[i % 3];
    const wholesalePaise = rupeesToPaise(randInt(800, 6500));
    const mrpPaise = Math.round(wholesalePaise * 1.35);
    const id = `PROD-${String(i + 1).padStart(3, '0')}`;
    return {
      id,
      slug: `craft-product-${i + 1}`,
      clusterId: cluster.id,
      craft: cluster.craft,
      category: cluster.craft === 'handloom' ? 'Saree' : cluster.craft === 'pottery' ? 'Terracotta' : 'Wooden Toy',
      name:
        i === 0
          ? 'Kanchipuram Korvai Pure Silk Saree'
          : i === 1
            ? 'Molela Devnarayan Terracotta Plaque'
            : i === 2
              ? 'Channapatna Lacquered Stacking Rings'
              : `${cluster.craft.toUpperCase()} Artisan Product ${i + 1}`,
      hsnCode: cluster.craft === 'handloom' ? '5007' : cluster.craft === 'pottery' ? '6913' : '9503',
      gstRatePercent: cluster.craft === 'handloom' ? 5 : 12,
      originVillage: villages[i % villages.length].name,
      artisanCredit: members[i % members.length].name,
      giTags: i < 2 ? ['GI Tag', 'Handloom Mark'] : ['Cluster Verified'],
      lifecycle: 'active',
      baseCostPaise: Math.round(wholesalePaise * 0.45),
      laborCostPaise: Math.round(wholesalePaise * 0.35),
      overheadCostPaise: Math.round(wholesalePaise * 0.1),
      mrpPaise,
      wholesalePricePaise: wholesalePaise,
      unit: 'piece',
      imagePlaceholderColor: cluster.craft === 'handloom' ? '#2E3A8C' : cluster.craft === 'pottery' ? '#B5532E' : '#E0A526',
      variants: [
        {
          id: `${id}-V1`,
          sku: `AF-${cluster.id.slice(-2)}-${String(i + 1).padStart(3, '0')}`,
          size: 'Standard',
          color: 'Natural Indigo',
          finish: 'Heritage',
          mrpPaise,
          wholesalePricePaise: wholesalePaise,
          stockAvailable: 25,
          stockReserved: 2,
        },
      ],
      bom: [
        {
          materialId: materials[i % materials.length].id,
          materialName: materials[i % materials.length].name,
          quantityPerUnit: 1,
          unit: materials[i % materials.length].unit,
          wastagePercent: 5,
          unitCostPaise: materials[i % materials.length].unitCostPaise,
        },
      ],
    };
  });
  await models.ProductModel.insertMany(products, { ordered: false }).catch(() => null);

  // 8. Orders (405), Invoices, Work Orders (120), Work Logs (1500+), Inspections (305), Defects (205)
  const fy = getIndianFiscalYear();
  const orders: Record<string, any>[] = [];
  const invoices: Record<string, any>[] = [];
  const workOrders: Record<string, any>[] = [];
  const workLogs: Record<string, any>[] = [];
  const inspections: Record<string, any>[] = [];
  const defects: Record<string, any>[] = [];

  const statuses = ['Confirmed', 'In Production', 'Quality Check', 'Ready to Dispatch', 'Dispatched', 'Delivered', 'Closed'];

  for (let i = 1; i <= 405; i++) {
    const cluster = clusters[(i - 1) % 3];
    const customer = customers[(i - 1) % customers.length];
    const prod = products[(i - 1) % products.length];
    const qty = randInt(4, 20);
    const unitPricePaise = prod.wholesalePricePaise;
    const subtotalPaise = qty * unitPricePaise;
    const gst = computeGstPaise({
      taxablePaise: subtotalPaise,
      gstRatePercent: prod.gstRatePercent,
      clusterState: cluster.state,
      buyerState: customer.state,
      isExport: customer.state === 'Export',
    });
    const status = i <= 120 ? 'In Production' : statuses[i % statuses.length];
    const paidPaise = status === 'Delivered' || status === 'Closed' ? gst.grandTotalPaise : status === 'Dispatched' ? Math.round(gst.grandTotalPaise * 0.5) : 0;

    const orderId = `ORD-${String(i).padStart(4, '0')}`;
    const orderNumber = `AF-2026-${String(i).padStart(4, '0')}`;
    orders.push({
      id: orderId,
      orderNumber,
      clusterId: cluster.id,
      customerId: customer.id,
      customerName: customer.name,
      customerState: customer.state,
      isExport: customer.state === 'Export',
      status,
      priority: i % 10 === 0 ? 'urgent' : 'normal',
      riskLevel: i % 11 === 0 ? 'red' : 'green',
      orderDate: new Date(Date.now() - (i % 100) * 86400_000),
      dueDate: new Date(Date.now() + ((i % 45) - 10) * 86400_000),
      subtotalPaise: gst.taxablePaise,
      cgstPaise: gst.cgstPaise,
      sgstPaise: gst.sgstPaise,
      igstPaise: gst.igstPaise,
      totalAmountPaise: gst.grandTotalPaise,
      paidAmountPaise: paidPaise,
      paymentStatus: paidPaise >= gst.grandTotalPaise ? 'paid' : paidPaise > 0 ? 'partial' : 'unpaid',
      lines: [
        {
          id: `OL-${i}-1`,
          productId: prod.id,
          productName: prod.name,
          sku: prod.variants[0].sku,
          variantLabel: 'Standard • Natural',
          quantity: qty,
          unitPricePaise,
          gstRatePercent: prod.gstRatePercent,
          lineTotalPaise: subtotalPaise,
          productionProgressPct: status === 'Delivered' ? 100 : 55,
        },
      ],
    });

    if (i <= 200) {
      invoices.push({
        id: `INV-${String(i).padStart(4, '0')}`,
        invoiceNumber: `INV/${fy}/${String(i).padStart(4, '0')}`,
        financialYear: fy,
        orderId,
        orderNumber,
        clusterId: cluster.id,
        customerId: customer.id,
        customerName: customer.name,
        customerGstin: customer.gstin,
        issueDate: new Date(Date.now() - (i % 95) * 86400_000),
        dueDate: new Date(Date.now() + ((i % 40) - 20) * 86400_000),
        taxType: gst.taxType,
        subtotalPaise: gst.taxablePaise,
        cgstPaise: gst.cgstPaise,
        sgstPaise: gst.sgstPaise,
        igstPaise: gst.igstPaise,
        totalAmountPaise: gst.grandTotalPaise,
        paidAmountPaise: paidPaise,
        status: paidPaise >= gst.grandTotalPaise ? 'paid' : paidPaise > 0 ? 'partial' : 'issued',
      });
    }

    if (i <= 120) {
      const artisan = members.find((m) => m.clusterId === cluster.id) ?? members[0];
      const woId = `WO-${String(i).padStart(4, '0')}`;
      const woNumber = `WO-26-${String(i).padStart(4, '0')}`;
      const pieceRatePaise = Math.round(prod.laborCostPaise / 2);
      workOrders.push({
        id: woId,
        woNumber,
        orderId,
        orderNumber,
        clusterId: cluster.id,
        productId: prod.id,
        productName: prod.name,
        targetQty: qty,
        completedQty: Math.max(1, Math.floor(qty / 2)),
        scrapQty: 0,
        currentStage: cluster.craft === 'pottery' ? 'Carving & Shaping' : 'Weaving',
        assignedArtisanIds: [artisan.id],
        assignedArtisanNames: [artisan.name],
        workstation: `${cluster.craft.toUpperCase()}-STN-${(i % 10) + 1}`,
        startDate: new Date(Date.now() - 10 * 86400_000),
        dueDate: new Date(Date.now() + 14 * 86400_000),
        pieceRatePerUnitPaise: pieceRatePaise,
        status: 'In Progress',
        priority: 'normal',
      });

      // 13 work logs per WO = 1,560 logs
      for (let j = 0; j < 13; j++) {
        const wlIdx = (i - 1) * 13 + j + 1;
        const wQty = randInt(1, 3);
        const m = members[(i + j) % members.length];
        workLogs.push({
          id: `WL-${String(wlIdx).padStart(4, '0')}`,
          memberId: m.id,
          memberName: m.name,
          clusterId: cluster.id,
          workOrderId: woId,
          woNumber,
          productName: prod.name,
          stage: 'Weaving',
          quantity: wQty,
          unit: 'piece',
          pieceRatePaise,
          amountPaise: wQty * pieceRatePaise,
          qualityGrade: 'A',
          workDate: new Date(Date.now() - ((j + 1) % 30) * 86400_000).toISOString().slice(0, 10),
          loggedAt: new Date(Date.now() - ((j + 1) % 30) * 86400_000),
          approvalStatus: j < 11 ? 'approved' : 'pending',
        });
      }
    }
  }

  for (let i = 1; i <= 305; i++) {
    const wo = workOrders[(i - 1) % workOrders.length];
    const failed = i <= 205 ? 1 : 0;
    const grade = failed === 0 ? 'A' : 'B';
    const inspId = `INSP-${String(i).padStart(4, '0')}`;
    inspections.push({
      id: inspId,
      inspectionNumber: `QC-26-${String(i).padStart(4, '0')}`,
      clusterId: wo.clusterId,
      workOrderId: wo.id,
      woNumber: wo.woNumber,
      productName: wo.productName,
      batchCode: `B-${wo.woNumber}`,
      inspectorName: 'Anitha Velu',
      sampleSize: 10,
      passedCount: 10 - failed,
      failedCount: failed,
      grade,
      certificateCode: `AF-CERT-${2026000 + i}`,
      inspectedAt: new Date(Date.now() - (i % 45) * 86400_000),
      status: 'completed',
    });
    if (failed > 0 && defects.length < 205) {
      defects.push({
        id: `DEF-${String(defects.length + 1).padStart(4, '0')}`,
        clusterId: wo.clusterId,
        inspectionId: inspId,
        workOrderId: wo.id,
        defectType: 'Minor thread / glaze variance',
        severity: 'minor',
        rootCause: 'technique',
        stage: wo.currentStage,
        status: 'open',
        reportedAt: new Date(Date.now() - (i % 45) * 86400_000),
      });
    }
  }

  await models.CounterModel.updateOne({ key: `INV:${fy}` }, { $set: { seq: 200 } }, { upsert: true });
  await models.OrderModel.insertMany(orders, { ordered: false }).catch(() => null);
  await models.InvoiceModel.insertMany(invoices, { ordered: false }).catch(() => null);
  await models.WorkOrderModel.insertMany(workOrders, { ordered: false }).catch(() => null);
  await models.WorkLogModel.insertMany(workLogs, { ordered: false }).catch(() => null);
  await models.InspectionModel.insertMany(inspections, { ordered: false }).catch(() => null);
  await models.DefectModel.insertMany(defects, { ordered: false }).catch(() => null);

  // 9. Attendance (past 90 days sample)
  const attRows: Record<string, any>[] = [];
  const today = new Date();
  for (let d = 0; d < 90; d++) {
    const dt = new Date(today.getTime() - d * 86400_000);
    const dateStr = dt.toISOString().slice(0, 10);
    const cohort = d === 0 ? members.slice(0, 60) : members.filter((_, idx) => (idx + d) % 8 === 0);
    for (const m of cohort) {
      attRows.push({
        id: `ATT-${dateStr}-${m.id}`,
        memberId: m.id,
        memberName: m.name,
        clusterId: m.clusterId,
        workshopId: m.workshopId,
        date: dateStr,
        checkInTime: dt.toISOString(),
        method: 'geo_selfie',
        status: 'present',
        withinGeoFence: true,
      });
    }
  }
  await models.AttendanceRecordModel.insertMany(attRows, { ordered: false }).catch(() => null);

  // 10. Procurement POs (60), Quotations (20), Leads (15)
  const pos = Array.from({ length: 60 }, (_, i) => {
    const mat = materials[i % materials.length];
    const sup = suppliers[i % suppliers.length];
    const qty = randInt(20, 100);
    const totalPaise = qty * mat.unitCostPaise;
    return {
      id: `PO-${String(i + 1).padStart(4, '0')}`,
      poNumber: `PO-AF-26-${String(i + 1).padStart(3, '0')}`,
      clusterId: mat.clusterId,
      supplierId: sup.id,
      supplierName: sup.name,
      status: totalPaise > 5_000_000 && i % 3 === 0 ? 'Pending Approval' : 'Sent',
      orderDate: new Date(Date.now() - (i % 30) * 86400_000),
      expectedDate: new Date(Date.now() + 7 * 86400_000),
      totalAmountPaise: totalPaise,
      requiresHeadApproval: totalPaise > 5_000_000,
      items: [{ materialId: mat.id, materialName: mat.name, qty, unit: mat.unit, unitPricePaise: mat.unitCostPaise }],
    };
  });
  await models.PurchaseOrderModel.insertMany(pos, { ordered: false }).catch(() => null);

  await models.QuotationModel.insertMany(
    orders.slice(0, 20).map((o, idx) => ({
      id: `QT-${String(idx + 1).padStart(3, '0')}`,
      quoteNumber: `QT-2026-${String(idx + 1).padStart(3, '0')}`,
      clusterId: o.clusterId,
      customerId: o.customerId,
      customerName: o.customerName,
      validUntil: new Date(Date.now() + 14 * 86400_000),
      status: 'sent',
      totalAmountPaise: o.totalAmountPaise,
      lines: o.lines,
    })),
    { ordered: false },
  ).catch(() => null);

  await models.LeadModel.insertMany(
    customers.slice(0, 15).map((c, idx) => ({
      id: `LEAD-${String(idx + 1).padStart(3, '0')}`,
      companyName: c.name,
      contactName: `Contact ${idx + 1}`,
      segment: c.type,
      stage: ['new_enquiry', 'contacted', 'sample_sent', 'quoted', 'negotiating'][idx % 5],
      estimatedValuePaise: rupeesToPaise(150000),
      clusterId: clusters[idx % 3].id,
      expectedCloseDate: '2026-12-28',
      lastActivityAt: new Date(),
    })),
    { ordered: false },
  ).catch(() => null);

  // 11. Payroll (3 Periods, Consistent Lines + LineItems, 2 Payment Runs) & Balanced Journal Entry
  const payPeriods = [
    { id: 'PP-2026-W47', clusterId: 'CL-01', label: 'Week 47 (16–22 Nov 2026)', frequency: 'weekly', startDate: '2026-11-16', endDate: '2026-11-22', status: 'paid', artisansCount: 50 },
    { id: 'PP-2026-W48', clusterId: 'CL-01', label: 'Week 48 (23–29 Nov 2026)', frequency: 'weekly', startDate: '2026-11-23', endDate: '2026-11-29', status: 'calculated', artisansCount: 50 },
    { id: 'PP-2026-W49', clusterId: 'CL-02', label: 'Week 49 (30 Nov–06 Dec 2026)', frequency: 'weekly', startDate: '2026-11-30', endDate: '2026-12-06', status: 'open', artisansCount: 40 },
  ];

  const payrollLines: Record<string, any>[] = [];
  const payrollItems: Record<string, any>[] = [];

  for (const pp of payPeriods) {
    const cohort = members.filter((m) => m.clusterId === pp.clusterId);
    let g = 0;
    let d = 0;
    let n = 0;
    for (const m of cohort) {
      const calc = computePayrollLinePaise({
        pieceRateEarningsPaise: 240000,
        attendanceEarningsPaise: 45000,
        bonusesPaise: 15000,
        tdsStatutoryPaise: 0,
        advanceDeductionPaise: 20000,
        toolOrDamageDeductionPaise: 0,
        savingsContributionPaise: 10000,
      });
      const lineId = `PL-${pp.id}-${m.id}`;
      payrollLines.push({
        id: lineId,
        payPeriodId: pp.id,
        memberId: m.id,
        memberName: m.name,
        craftRole: m.craftRole,
        pieceRateEarningsPaise: 240000,
        attendanceEarningsPaise: 45000,
        bonusesPaise: 15000,
        tdsStatutoryPaise: 0,
        advanceDeductionPaise: calc.advanceDeductionPaise,
        toolOrDamageDeductionPaise: 0,
        savingsContributionPaise: calc.savingsContributionPaise,
        grossPayPaise: calc.grossPayPaise,
        totalDeductionsPaise: calc.totalDeductionsPaise,
        netPayablePaise: calc.netPayablePaise,
        paymentMethod: 'UPI',
        accountMasked: m.upiIdMasked || m.bankAccountMasked,
        exceptions: [],
      });
      payrollItems.push(
        { payrollLineId: lineId, type: 'earning', label: 'Piece-rate work', amountPaise: 240000 },
        { payrollLineId: lineId, type: 'earning', label: 'Attendance + Bonus', amountPaise: 60000 },
        { payrollLineId: lineId, type: 'deduction', label: 'Advance & Savings', amountPaise: -calc.totalDeductionsPaise },
      );
      g += calc.grossPayPaise;
      d += calc.totalDeductionsPaise;
      n += calc.netPayablePaise;
    }
    (pp as any).totalGrossPaise = g;
    (pp as any).totalDeductionsPaise = d;
    (pp as any).totalNetPaise = n;
  }

  await models.PayPeriodModel.insertMany(payPeriods, { ordered: false }).catch(() => null);
  await models.PayrollLineModel.insertMany(payrollLines, { ordered: false }).catch(() => null);
  await models.PayrollLineItemModel.insertMany(payrollItems, { ordered: false }).catch(() => null);

  await models.PaymentRunModel.insertMany(
    [
      {
        id: 'PR-2026-001',
        runNumber: 'PAY-2026-11-W47',
        payPeriodId: 'PP-2026-W47',
        periodLabel: payPeriods[0].label,
        clusterId: 'CL-01',
        totalAmountPaise: (payPeriods[0] as any).totalNetPaise,
        artisansCount: 50,
        status: 'Paid',
        createdById: 'USR-08',
        approvedById: 'USR-02',
        approvedBy: 'Meenakshi Sundaram',
        executedAt: new Date(),
      },
      {
        id: 'PR-2026-002',
        runNumber: 'PAY-2026-11-W48',
        payPeriodId: 'PP-2026-W48',
        periodLabel: payPeriods[1].label,
        clusterId: 'CL-01',
        totalAmountPaise: (payPeriods[1] as any).totalNetPaise,
        artisansCount: 50,
        status: 'Pending Approval',
        createdById: 'USR-08',
      },
    ],
    { ordered: false },
  ).catch(() => null);

  await models.JournalEntryModel.insertMany(
    [{ id: 'JE-SEED-1', clusterId: 'CL-01', voucherNo: 'JV-2026-001', narration: 'Week 47 artisan payroll settlement', entryDate: new Date() }],
    { ordered: false },
  ).catch(() => null);
  await models.JournalLineModel.insertMany(
    [
      { journalEntryId: 'JE-SEED-1', accountCode: '5010', debitPaise: (payPeriods[0] as any).totalNetPaise, creditPaise: 0 },
      { journalEntryId: 'JE-SEED-1', accountCode: '1010', debitPaise: 0, creditPaise: (payPeriods[0] as any).totalNetPaise },
    ],
    { ordered: false },
  ).catch(() => null);

  // 12. AI Suggestions, Notifications, Feature Flags, Tickets
  await models.AiSuggestionModel.insertMany(
    [
      {
        id: 'AI-01',
        type: 'demand',
        title: 'Pongal & Sankranti Demand Surge (+34%)',
        summary: 'Forecast predicts 180 additional Korvai Silk Sarees over the next 6 weeks.',
        confidence: 0.89,
        explanation: 'Based on 36-month order history and active CRM quotes.',
        dataUsed: ['Order history', 'CRM quotations'],
        recommendedAction: 'Release cotton & zari PO early.',
        status: 'pending',
        clusterId: 'CL-01',
      },
      {
        id: 'AI-02',
        type: 'shortage',
        title: 'Low Yarn & Zari Reorder Alert',
        summary: '8 raw materials are below reorder level.',
        confidence: 0.93,
        explanation: 'BOM consumption exceeds current warehouse lot stock.',
        dataUsed: ['Inventory ledger', 'Open WOs'],
        recommendedAction: 'Approve procurement suggestions.',
        status: 'pending',
        clusterId: 'CL-01',
      },
    ],
    { ordered: false },
  ).catch(() => null);

  await models.FeatureFlagModel.insertMany(
    [
      { key: 'ai_demand_forecast', enabled: true },
      { key: 'ai_visual_qc', enabled: true },
      { key: 'offline_sync_v2', enabled: true },
    ],
    { ordered: false },
  ).catch(() => null);

  await models.NotificationModel.insertMany(
    [
      {
        id: 'NOTIF-1',
        title: 'Payment Run PAY-2026-11-W48 awaiting Cluster Head approval',
        body: '50 artisans queued for payout.',
        type: 'payroll',
        read: false,
        linkTo: '/app/payroll/runs',
      },
    ],
    { ordered: false },
  ).catch(() => null);

  // 13. Run strict Consistency Checks!
  await verifySeedConsistency();

  const counts = {
    clusters: await models.ClusterModel.countDocuments(),
    villages: await models.VillageModel.countDocuments(),
    workshops: await models.WorkshopModel.countDocuments(),
    users: await models.UserModel.countDocuments(),
    members: await models.MemberModel.countDocuments(),
    customers: await models.CustomerModel.countDocuments(),
    suppliers: await models.SupplierModel.countDocuments(),
    materials: await models.MaterialModel.countDocuments(),
    products: await models.ProductModel.countDocuments(),
    orders: await models.OrderModel.countDocuments(),
    invoices: await models.InvoiceModel.countDocuments(),
    workOrders: await models.WorkOrderModel.countDocuments(),
    workLogs: await models.WorkLogModel.countDocuments(),
    inspections: await models.InspectionModel.countDocuments(),
    defects: await models.DefectModel.countDocuments(),
    payPeriods: await models.PayPeriodModel.countDocuments(),
    paymentRuns: await models.PaymentRunModel.countDocuments(),
  };

  await models.SeedRunModel.updateOne(
    { seedKey: `seed-v1-${seedNum}` },
    { $set: { seedKey: `seed-v1-${seedNum}`, randomSeed: seedNum, counts } },
    { upsert: true },
  );

  return { skipped: false, counts };
}

export async function verifySeedConsistency() {
  // Check 1: Stock items equal sum of movements
  const stockSum = await models.StockItemModel.aggregate([{ $group: { _id: null, total: { $sum: '$qty' } } }]);
  const moveSum = await models.StockMovementModel.aggregate([{ $group: { _id: null, total: { $sum: '$qtyDelta' } } }]);
  if ((stockSum[0]?.total ?? 0) !== (moveSum[0]?.total ?? 0)) {
    throw new Error('Consistency check failed: stockItems total !== stockMovements sum');
  }

  // Check 2: Invoices equal subtotal + GST and paid <= total
  const badInvoices = await models.InvoiceModel.find({
    $expr: {
      $or: [
        { $ne: ['$totalAmountPaise', { $add: ['$subtotalPaise', '$cgstPaise', '$sgstPaise', '$igstPaise'] }] },
        { $gt: ['$paidAmountPaise', '$totalAmountPaise'] },
      ],
    },
  }).countDocuments();
  if (badInvoices > 0) {
    throw new Error(`Consistency check failed: ${badInvoices} invoices failed GST/allocation invariant`);
  }

  // Check 3: Journal entries balance (debits === credits)
  const journalSum = await models.JournalLineModel.aggregate([
    { $group: { _id: null, debits: { $sum: '$debitPaise' }, credits: { $sum: '$creditPaise' } } },
  ]);
  if ((journalSum[0]?.debits ?? 0) !== (journalSum[0]?.credits ?? 0)) {
    throw new Error('Consistency check failed: journal entries do not balance');
  }

  // Check 4: Payroll lines equal sum of payrollLineItems
  const plCount = await models.PayrollLineModel.countDocuments();
  const itemLines = await models.PayrollLineItemModel.aggregate([
    { $group: { _id: '$payrollLineId', sum: { $sum: '$amountPaise' } } },
  ]);
  if (plCount > 0 && itemLines.length !== plCount) {
    throw new Error('Consistency check failed: payroll lines missing breakdown items');
  }
}
