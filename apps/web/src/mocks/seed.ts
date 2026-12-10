import type {
  AdvanceRecord,
  AiInsight,
  AppNotification,
  ArtisanMember,
  AttendanceRecord,
  AuditLogEntry,
  Cluster,
  Customer,
  DefectRecord,
  Invoice,
  Lead,
  Order,
  OrderStatus,
  PaymentRun,
  PayPeriod,
  PayrollLine,
  Product,
  ProductionStageName,
  PurchaseOrder,
  QualityInspection,
  Quotation,
  RawMaterial,
  Supplier,
  UserAccount,
  Village,
  WorkLog,
  WorkOrder,
  Workshop,
} from '@/api/types';
import { calculateGST, calculateNetPayroll, roundToPaisa } from '@/lib/money';
import { maskAadhaarLikeId, maskBankAccount, maskUpiId } from '@/lib/masking';

// Deterministic Mulberry32 PRNG for consistent seed data
function createRng(seed = 20261210) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261210);
const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

const CLUSTERS: Cluster[] = [
  {
    id: 'CL-01',
    code: 'KHC-TN',
    name: 'Kanchipuram Handloom Collective',
    craft: 'handloom',
    emblem: 'loom',
    state: 'Tamil Nadu',
    district: 'Kanchipuram',
    giTagStatus: 'GI_REGISTERED',
    certifications: ['GI Tag', 'Handloom Mark', 'Silk Mark', 'FairTrade'],
    membersCount: 40,
    villagesCount: 3,
    workshopsCount: 2,
    lat: 12.8342,
    lng: 79.7036,
    geoFenceMeters: 250,
    coordinatorName: 'Meenakshi Sundaram',
    activeOrdersCount: 148,
    monthlyCapacityUnits: 950,
  },
  {
    id: 'CL-02',
    code: 'MTG-RJ',
    name: 'Molela Terracotta Guild',
    craft: 'pottery',
    emblem: 'kiln',
    state: 'Rajasthan',
    district: 'Rajsamand',
    giTagStatus: 'GI_REGISTERED',
    certifications: ['GI Tag', 'Craftmark', 'Organic Natural Pigments'],
    membersCount: 40,
    villagesCount: 3,
    workshopsCount: 2,
    lat: 25.0028,
    lng: 73.7915,
    geoFenceMeters: 300,
    coordinatorName: 'Dinesh Kumhar',
    activeOrdersCount: 136,
    monthlyCapacityUnits: 1400,
  },
  {
    id: 'CL-03',
    code: 'CCA-KA',
    name: 'Channapatna Craft Artisans',
    craft: 'woodcraft',
    emblem: 'chisel',
    state: 'Karnataka',
    district: 'Ramanagara',
    giTagStatus: 'GI_REGISTERED',
    certifications: ['GI Tag', 'FSC Timber', 'Non-Toxic Lacquer'],
    membersCount: 40,
    villagesCount: 3,
    workshopsCount: 2,
    lat: 12.6518,
    lng: 77.2067,
    geoFenceMeters: 250,
    coordinatorName: 'Lakshmi Narasimha',
    activeOrdersCount: 136,
    monthlyCapacityUnits: 2100,
  },
];

const VILLAGES: Village[] = [
  { id: 'V-01', clusterId: 'CL-01', name: 'Pillaiyarpalayam', block: 'Kanchipuram', pincode: '631501', lat: 12.839, lng: 79.698, artisansCount: 16, workshopsCount: 1 },
  { id: 'V-02', clusterId: 'CL-01', name: 'Ayyampettai', block: 'Walajabad', pincode: '631601', lat: 12.801, lng: 79.772, artisansCount: 13, workshopsCount: 1 },
  { id: 'V-03', clusterId: 'CL-01', name: 'Orikkai', block: 'Kanchipuram', pincode: '631502', lat: 12.815, lng: 79.711, artisansCount: 11, workshopsCount: 0 },
  { id: 'V-04', clusterId: 'CL-02', name: 'Molela', block: 'Khamnor', pincode: '313322', lat: 25.0028, lng: 73.7915, artisansCount: 18, workshopsCount: 1 },
  { id: 'V-05', clusterId: 'CL-02', name: 'Khamnor', block: 'Khamnor', pincode: '313322', lat: 24.985, lng: 73.812, artisansCount: 12, workshopsCount: 1 },
  { id: 'V-06', clusterId: 'CL-02', name: 'Banas Bank', block: 'Nathdwara', pincode: '313301', lat: 24.941, lng: 73.821, artisansCount: 10, workshopsCount: 0 },
  { id: 'V-07', clusterId: 'CL-03', name: 'Channapatna Town', block: 'Channapatna', pincode: '562160', lat: 12.6518, lng: 77.2067, artisansCount: 17, workshopsCount: 1 },
  { id: 'V-08', clusterId: 'CL-03', name: 'Neelasandra', block: 'Channapatna', pincode: '562160', lat: 12.668, lng: 77.224, artisansCount: 13, workshopsCount: 1 },
  { id: 'V-09', clusterId: 'CL-03', name: 'Malurpatna', block: 'Channapatna', pincode: '562160', lat: 12.633, lng: 77.191, artisansCount: 10, workshopsCount: 0 },
];

const WORKSHOPS: Workshop[] = [
  { id: 'WS-01', clusterId: 'CL-01', villageId: 'V-01', name: 'Pillaiyarpalayam Pit-Loom Shed', craft: 'handloom', lat: 12.839, lng: 79.698, geoFenceMeters: 250, capacityWorkstations: 24, qrGateToken: 'AF-GATE-WS01', supervisorName: 'Selvamani K' },
  { id: 'WS-02', clusterId: 'CL-01', villageId: 'V-02', name: 'Ayyampettai Natural Dye House', craft: 'handloom', lat: 12.801, lng: 79.772, geoFenceMeters: 250, capacityWorkstations: 16, qrGateToken: 'AF-GATE-WS02', supervisorName: 'Kavitha R' },
  { id: 'WS-03', clusterId: 'CL-02', villageId: 'V-04', name: 'Molela Central Kiln Courtyard', craft: 'pottery', lat: 25.0028, lng: 73.7915, geoFenceMeters: 300, capacityWorkstations: 22, qrGateToken: 'AF-GATE-WS03', supervisorName: 'Mohanlal Kumhar' },
  { id: 'WS-04', clusterId: 'CL-02', villageId: 'V-05', name: 'Khamnor Glazing & Drying Hall', craft: 'pottery', lat: 24.985, lng: 73.812, geoFenceMeters: 300, capacityWorkstations: 18, qrGateToken: 'AF-GATE-WS04', supervisorName: 'Premabai Prajapat' },
  { id: 'WS-05', clusterId: 'CL-03', villageId: 'V-07', name: 'Channapatna Ivory-Wood Turning Unit', craft: 'woodcraft', lat: 12.6518, lng: 77.2067, geoFenceMeters: 250, capacityWorkstations: 24, qrGateToken: 'AF-GATE-WS05', supervisorName: 'Syed Imran' },
  { id: 'WS-06', clusterId: 'CL-03', villageId: 'V-08', name: 'Neelasandra Lacquer & Finishing Studio', craft: 'woodcraft', lat: 12.668, lng: 77.224, geoFenceMeters: 250, capacityWorkstations: 16, qrGateToken: 'AF-GATE-WS06', supervisorName: 'Bhagyamma N' },
];

const FIRST_NAMES_F = [
  'Meenakshi', 'Kavitha', 'Anitha', 'Savita', 'Geeta', 'Shanti', 'Bhagyamma', 'Nirmala',
  'Revathi', 'Padma', 'Kamala', 'Sujatha', 'Yasmin', 'Farida', 'Rekha', 'Pushpa',
  'Lakshmi', 'Vasanthi', 'Deepa', 'Sumathi', 'Asha', 'Kaveri', 'Poonam', 'Rani',
];
const FIRST_NAMES_M = [
  'Murugan', 'Selvamani', 'Arjun', 'Dinesh', 'Mohanlal', 'Ramesh', 'Suresh', 'Syed',
  'Imran', 'Manjunath', 'Prakash', 'Karthik', 'Venkatesh', 'Mahesh', 'Gopal', 'Narasimha',
  'Babulal', 'Harish', 'Shankar', 'Ganesh',
];
const LAST_NAMES = [
  'Sundaram', 'Kumhar', 'Prajapat', 'Gowda', 'Natarajan', 'Subramanian', 'Patel', 'Shaikh',
  'Rao', 'Devi', 'Murthy', 'Kulkarni', 'Sharma', 'Rathore', 'Choudhary', 'Naidu',
];
const AVATAR_COLORS = ['#2E3A8C', '#B5532E', '#3D7A4A', '#9A6700', '#6A3D7A', '#1F5F7A'];

const CRAFT_STAGES: Record<Cluster['craft'], Array<{ id: string; name: ProductionStageName }>> = {
  handloom: [
    { id: 'ST-YARN', name: 'Yarn Preparation' },
    { id: 'ST-DYE', name: 'Dyeing' },
    { id: 'ST-WARP', name: 'Warping' },
    { id: 'ST-WEAVE', name: 'Weaving' },
    { id: 'ST-FIN', name: 'Finishing' },
  ],
  pottery: [
    { id: 'ST-CLAY', name: 'Yarn Preparation' },
    { id: 'ST-SHAPE', name: 'Carving & Shaping' },
    { id: 'ST-KILN', name: 'Kiln Firing' },
    { id: 'ST-FIN', name: 'Finishing' },
    { id: 'ST-PACK', name: 'Packing' },
  ],
  woodcraft: [
    { id: 'ST-SEASON', name: 'Yarn Preparation' },
    { id: 'ST-CARVE', name: 'Carving & Shaping' },
    { id: 'ST-LAC', name: 'Dyeing' },
    { id: 'ST-FIN', name: 'Finishing' },
    { id: 'ST-PACK', name: 'Packing' },
  ],
};

function generateMembers(): ArtisanMember[] {
  const members: ArtisanMember[] = [];
  for (let cIdx = 0; cIdx < CLUSTERS.length; cIdx++) {
    const cluster = CLUSTERS[cIdx];
    const clusterVillages = VILLAGES.filter((v) => v.clusterId === cluster.id);
    const clusterWorkshops = WORKSHOPS.filter((w) => w.clusterId === cluster.id);
    const stages = CRAFT_STAGES[cluster.craft];

    for (let i = 0; i < 40; i++) {
      const idx = cIdx * 40 + i + 1;
      const gender: 'F' | 'M' = i % 10 < 6 ? 'F' : 'M';
      const first = gender === 'F' ? FIRST_NAMES_F[idx % FIRST_NAMES_F.length] : FIRST_NAMES_M[idx % FIRST_NAMES_M.length];
      const last = LAST_NAMES[(idx * 3) % LAST_NAMES.length];
      const village = clusterVillages[i % clusterVillages.length];
      const workshop = clusterWorkshops[i % clusterWorkshops.length];
      const skillLevel = i % 5 === 0 ? 'master' : i % 3 === 0 ? 'novice' : 'intermediate';
      const payType = i % 6 === 0 ? 'daily' : i % 4 === 0 ? 'hybrid' : 'piece_rate';
      const mobile = `98${String(10000000 + idx * 731).slice(0, 8)}`;
      const acctRaw = `32010099${String(1000 + idx)}`;
      const aadhaarRaw = `54892011${String(1000 + idx)}`;
      const upiRaw = `${first.toLowerCase()}${idx}@okaxis`;

      members.push({
        id: `ART-${String(idx).padStart(3, '0')}`,
        code: `${cluster.code}-${String(i + 1).padStart(3, '0')}`,
        clusterId: cluster.id,
        villageId: village.id,
        workshopId: workshop.id,
        name: idx === 1 ? 'Meenakshi Sundaram (Demo Artisan)' : `${first} ${last}`,
        gender,
        age: randInt(19, 63),
        mobile: idx === 1 ? '9876543210' : mobile,
        craftRole:
          cluster.craft === 'handloom'
            ? i % 3 === 0
              ? 'Master Korvai Weaver'
              : 'Pit-Loom Weaver'
            : cluster.craft === 'pottery'
              ? i % 3 === 0
                ? 'Relief Plaque Sculptor'
                : 'Kiln & Wheel Potter'
              : i % 3 === 0
                ? 'Lathe Turner'
                : 'Natural Lacquer Artisan',
        primaryCraft: cluster.craft,
        payType,
        dailyBaseRate: randInt(380, 850),
        skillLevel,
        skills: stages.slice(0, skillLevel === 'master' ? 5 : 3).map((st, sIdx) => ({
          stageId: st.id,
          stageName: st.name,
          level: (skillLevel === 'master' ? 4 : Math.min(3, sIdx + 1)) as 1 | 2 | 3 | 4,
        })),
        certifications: skillLevel === 'master' ? ['Master Craftsperson', 'Safety Certified'] : ['Cluster Verified'],
        familyGroup: i % 4 === 0 ? `SHG-FAM-${Math.ceil(idx / 4)}` : undefined,
        bankAccountMasked: maskBankAccount(acctRaw),
        upiIdMasked: maskUpiId(upiRaw),
        aadhaarMasked: maskAadhaarLikeId(aadhaarRaw),
        joinedDate: `202${randInt(1, 5)}-${String(randInt(1, 12)).padStart(2, '0')}-15`,
        status: i === 38 ? 'on_leave' : i === 39 ? 'inactive' : 'active',
        consentSigned: true,
        avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
        pin: '1234',
      });
    }
  }
  return members;
}

const CUSTOMER_COMPANIES: Array<{
  name: string;
  type: Customer['type'];
  state: string;
  city: string;
  lang: string;
}> = [
  { name: 'FabHeritage Retail Pvt Ltd', type: 'Retailer', state: 'Maharashtra', city: 'Mumbai', lang: 'en' },
  { name: 'Nalli Silk Emporium (B2B)', type: 'Retailer', state: 'Tamil Nadu', city: 'Chennai', lang: 'ta' },
  { name: 'Deccan Craft Exports', type: 'Exporter', state: 'Karnataka', city: 'Bengaluru', lang: 'en' },
  { name: 'Ministry Handloom Development Corp', type: 'Government', state: 'Delhi', city: 'New Delhi', lang: 'hi' },
  { name: 'Dastkar Artisan Trust', type: 'NGO', state: 'Delhi', city: 'New Delhi', lang: 'hi' },
  { name: 'Vastra Bazaar Wholesale', type: 'Wholesaler', state: 'Gujarat', city: 'Ahmedabad', lang: 'gu' },
  { name: 'Kyoto Living FairTrade Imports', type: 'Exporter', state: 'Export', city: 'Tokyo', lang: 'en' },
  { name: 'Anokhi Heritage Stores', type: 'Retailer', state: 'Rajasthan', city: 'Jaipur', lang: 'hi' },
  { name: 'Kaveri Emporium', type: 'Government', state: 'Karnataka', city: 'Bengaluru', lang: 'kn' },
  { name: 'Tana Bana Collective', type: 'Wholesaler', state: 'West Bengal', city: 'Kolkata', lang: 'bn' },
];

function generateCustomers(): Customer[] {
  const customers: Customer[] = [];
  for (let i = 1; i <= 40; i++) {
    const base = CUSTOMER_COMPANIES[(i - 1) % CUSTOMER_COMPANIES.length];
    const suffix = i <= 10 ? '' : ` — Unit ${Math.ceil(i / 10)}`;
    const isExport = base.state === 'Export';
    const health = randInt(58, 98);
    customers.push({
      id: `CUST-${String(i).padStart(3, '0')}`,
      name: i === 1 ? 'FabHeritage Retail Pvt Ltd' : `${base.name}${suffix}`,
      type: i > 34 ? 'Individual' : base.type,
      state: base.state,
      city: base.city,
      gstin: isExport ? 'EXPORT-LUT-2026' : `29AABCF${1000 + i}E1Z5`,
      pan: `AABCF${1000 + i}E`,
      paymentTermsDays: base.type === 'Exporter' ? 45 : base.type === 'Individual' ? 0 : 30,
      creditLimit: base.type === 'Individual' ? 25000 : randInt(2, 15) * 100000,
      outstandingBalance: randInt(0, 185000),
      preferredLanguage: base.lang,
      email: `orders${i}@${base.name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 10)}.in`,
      phone: `99${String(20000000 + i * 913).slice(0, 8)}`,
      healthScore: health,
      riskBand: health >= 80 ? 'low' : health >= 65 ? 'medium' : 'high',
      reorderProbability: Number((0.45 + rng() * 0.5).toFixed(2)),
      totalOrders: randInt(3, 28),
      totalSpend: randInt(85000, 1450000),
      notes: 'Prefers GST-compliant digital invoices and QR traceability cards.',
    });
  }
  return customers;
}

function generateLeads(customers: Customer[]): Lead[] {
  const stages: Lead['stage'][] = [
    'new_enquiry',
    'contacted',
    'sample_sent',
    'quoted',
    'negotiating',
    'won',
    'lost',
  ];
  return Array.from({ length: 18 }, (_, i) => {
    const c = customers[i % customers.length];
    const stage = stages[i % stages.length];
    return {
      id: `LEAD-${String(i + 1).padStart(3, '0')}`,
      companyName: `${c.name} (Q${(i % 4) + 1} Collection)`,
      contactName: `Buyer Contact ${i + 1}`,
      segment: c.type,
      stage,
      estimatedValue: randInt(60000, 650000),
      clusterId: CLUSTERS[i % CLUSTERS.length].id,
      expectedCloseDate: `2026-12-${String(12 + (i % 18)).padStart(2, '0')}`,
      lostReason: stage === 'lost' ? 'Lead time shorter than festival window' : undefined,
      lastActivityAt: new Date(Date.now() - i * 86400_000).toISOString(),
    };
  });
}

const SUPPLIERS: Supplier[] = Array.from({ length: 25 }, (_, i) => {
  const cats: Supplier['category'][] = [
    'Yarn & Fiber',
    'Dyes & Chemicals',
    'Clay & Minerals',
    'Timber & Wood',
    'Packaging',
    'Transport',
  ];
  const cat = cats[i % cats.length];
  const names = [
    'Kaveri Mulberry Filature',
    'Kora Organic Cotton Mills',
    'Vindhya Natural Indigo Co.',
    'Madder Root Botanicals',
    'Banas River Fine Clay Co-op',
    'Udaipur Terracotta Minerals',
    'Halebid Ivory-Wood Timber Depot',
    'Coorg Natural Lacquer & Resin',
    'EcoCorrugate Kraft Packaging',
    'Deccan Craft Logistics',
  ];
  return {
    id: `SUP-${String(i + 1).padStart(3, '0')}`,
    name: `${names[i % names.length]}${i >= 10 ? ` #${Math.floor(i / 10) + 1}` : ''}`,
    category: cat,
    state: i % 3 === 0 ? 'Tamil Nadu' : i % 3 === 1 ? 'Rajasthan' : 'Karnataka',
    gstin: `33AAACS${2000 + i}F1Z2`,
    leadTimeDays: randInt(3, 14),
    rating: Number((3.8 + (i % 12) * 0.1).toFixed(1)),
    certifications: cat === 'Yarn & Fiber' ? ['Silk Mark', 'Organic GOTS'] : ['ISO 9001'],
    contactPhone: `94${String(30000000 + i * 811).slice(0, 8)}`,
    bankMasked: maskBankAccount(`88001122${1000 + i}`),
  };
});

function generateRawMaterials(): RawMaterial[] {
  const specs: Array<{ clusterId: string; name: string; cat: string; unit: string; cost: number; low?: boolean; exp?: string }> = [
    { clusterId: 'CL-01', name: 'Unbleached Mulberry Silk Yarn (20/22 Denier)', cat: 'Yarn', unit: 'kg', cost: 4850 },
    { clusterId: 'CL-01', name: 'Combed Organic Cotton Yarn 80s', cat: 'Yarn', unit: 'kg', cost: 420, low: true },
    { clusterId: 'CL-01', name: 'Pure Silver-Gilt Zari Thread (240g reel)', cat: 'Zari', unit: 'reel', cost: 1650, low: true },
    { clusterId: 'CL-01', name: 'Natural Indigo Vat Paste', cat: 'Dyes', unit: 'litre', cost: 680, exp: '2026-12-28' },
    { clusterId: 'CL-01', name: 'Madder Root Crimson Dye Extract', cat: 'Dyes', unit: 'kg', cost: 890, exp: '2027-01-05' },
    { clusterId: 'CL-01', name: 'Pomegranate Rind Mordant Powder', cat: 'Dyes', unit: 'kg', cost: 240 },
    { clusterId: 'CL-02', name: 'Banas Alluvial Terracotta Clay (Sieved)', cat: 'Clay', unit: 'kg', cost: 18 },
    { clusterId: 'CL-02', name: 'White Kaolin Slip Clay', cat: 'Clay', unit: 'kg', cost: 65, low: true },
    { clusterId: 'CL-02', name: 'Geru Red Iron Oxide Slip', cat: 'Pigment', unit: 'kg', cost: 140, low: true },
    { clusterId: 'CL-02', name: 'Lead-Free Matte Terracotta Glaze', cat: 'Glaze', unit: 'litre', cost: 310, exp: '2026-12-24' },
    { clusterId: 'CL-02', name: 'Seasoned Acacia Kiln Firewood', cat: 'Fuel', unit: 'kg', cost: 12 },
    { clusterId: 'CL-02', name: 'Honeycomb Kraft Cushioning Rolls', cat: 'Packaging', unit: 'roll', cost: 540, low: true },
    { clusterId: 'CL-03', name: 'Hale / Ivory-Wood Seasoned Logs (Wrightia tinctoria)', cat: 'Timber', unit: 'kg', cost: 185 },
    { clusterId: 'CL-03', name: 'Natural Shellac Flakes (Dewaxed)', cat: 'Lacquer', unit: 'kg', cost: 920, low: true },
    { clusterId: 'CL-03', name: 'Turmeric Yellow Organic Pigment', cat: 'Pigment', unit: 'kg', cost: 410, low: true },
    { clusterId: 'CL-03', name: 'Kumkum & Indigo Lacquer Sticks', cat: 'Lacquer', unit: 'bundle', cost: 340, low: true },
    { clusterId: 'CL-03', name: 'Screw-Pine Polishing Leaves (Talegari)', cat: 'Finishing', unit: 'bundle', cost: 95 },
    { clusterId: 'CL-03', name: 'Recycled Export Corrugated Gift Boxes', cat: 'Packaging', unit: 'piece', cost: 48 },
  ];

  const list: RawMaterial[] = [];
  for (let i = 0; i < 36; i++) {
    const s = specs[i % specs.length];
    const isLow = Boolean(s.low && i < specs.length);
    const reorder = randInt(40, 100);
    const stockQty = isLow ? randInt(8, reorder - 5) : randInt(reorder + 40, 480);
    list.push({
      id: `MAT-${String(i + 1).padStart(3, '0')}`,
      clusterId: s.clusterId,
      code: `RM-${s.clusterId.slice(-2)}-${String(i + 1).padStart(3, '0')}`,
      name: i < specs.length ? s.name : `${s.name} (Grade B)`,
      category: s.cat,
      unit: s.unit,
      stockQty,
      reservedQty: Math.min(stockQty, randInt(5, 35)),
      reorderLevel: reorder,
      maxLevel: reorder * 4,
      unitCost: s.cost,
      warehouseName:
        s.clusterId === 'CL-01'
          ? 'Kanchipuram Yarn & Zari Store'
          : s.clusterId === 'CL-02'
            ? 'Molela Clay & Kiln Yard'
            : 'Channapatna Timber & Lac Store',
      binCode: `B-${String.fromCharCode(65 + (i % 5))}${1 + (i % 8)}`,
      expiryAlert: i < specs.length ? s.exp : undefined,
      lowStock: isLow,
    });
  }
  return list;
}

function generateProducts(materials: RawMaterial[], members: ArtisanMember[]): Product[] {
  const catalogSeeds: Array<{
    clusterId: string;
    craft: Product['craft'];
    category: string;
    name: string;
    localName: string;
    hsn: string;
    gst: number;
    base: number;
    labor: number;
    mrp: number;
    unit: string;
    color: string;
  }> = [
    { clusterId: 'CL-01', craft: 'handloom', category: 'Saree', name: 'Kanchipuram Korvai Pure Silk Saree', localName: 'காஞ்சிபுரம் கோர்வை பட்டு சேலை', hsn: '5007', gst: 5, base: 4600, labor: 2800, mrp: 12800, unit: 'piece', color: '#2E3A8C' },
    { clusterId: 'CL-01', craft: 'handloom', category: 'Stole', name: 'Natural Indigo Handwoven Cotton Stole', localName: 'இயற்கை நீல கைத்தறி சால்வை', hsn: '5208', gst: 5, base: 340, labor: 280, mrp: 1150, unit: 'piece', color: '#243075' },
    { clusterId: 'CL-01', craft: 'handloom', category: 'Dupatta', name: 'Madder-Dyed Temple Border Dupatta', localName: 'கோயில் பார்டர் துப்பட்டா', hsn: '5007', gst: 5, base: 780, labor: 620, mrp: 2450, unit: 'piece', color: '#B5532E' },
    { clusterId: 'CL-01', craft: 'handloom', category: 'Yardage', name: 'Kora Organic Cotton Yardage (10m bolt)', localName: 'கோரா பருத்தி துணி', hsn: '5208', gst: 5, base: 1450, labor: 950, mrp: 3600, unit: 'meter', color: '#D8C7A8' },
    { clusterId: 'CL-02', craft: 'pottery', category: 'Wall Plaque', name: 'Molela Hand-Sculpted Devnarayan Plaque', localName: 'मोलेला टेराकोटा पट्टिका', hsn: '6913', gst: 12, base: 240, labor: 580, mrp: 1650, unit: 'piece', color: '#B5532E' },
    { clusterId: 'CL-02', craft: 'pottery', category: 'Tableware', name: 'Terracotta Kulhad & Serving Kettle Set', localName: 'मिट्टी कुल्हड़ और केतली सेट', hsn: '6912', gst: 12, base: 180, labor: 360, mrp: 980, unit: 'set', color: '#974324' },
    { clusterId: 'CL-02', craft: 'pottery', category: 'Planter', name: 'Geru-Slipped Carved Courtyard Planter', localName: 'गेरू नक्काशीदार गमला', hsn: '6913', gst: 12, base: 150, labor: 320, mrp: 890, unit: 'piece', color: '#C98A12' },
    { clusterId: 'CL-02', craft: 'pottery', category: 'Decor', name: 'Molela Folk Musician Terracotta Relief', localName: 'लोक कलाकार टेराकोटा मूर्ति', hsn: '6913', gst: 12, base: 310, labor: 720, mrp: 2100, unit: 'piece', color: '#8C3E22' },
    { clusterId: 'CL-03', craft: 'woodcraft', category: 'Educational Toy', name: 'Channapatna Lacquered Stacking Rings', localName: 'ಚನ್ನಪಟ್ಟಣ ಮರದ ಉಂಗುರ ಆಟಿಕೆ', hsn: '9503', gst: 12, base: 140, labor: 220, mrp: 680, unit: 'set', color: '#E0A526' },
    { clusterId: 'CL-03', craft: 'woodcraft', category: 'Kitchen & Dining', name: 'Ivory-Wood Natural Lacquer Spice Box', localName: 'ಮರದ ಮಸಾಲೆ ಡಬ್ಬಿ', hsn: '4419', gst: 12, base: 260, labor: 390, mrp: 1250, unit: 'piece', color: '#3D7A4A' },
    { clusterId: 'CL-03', craft: 'woodcraft', category: 'Collectible', name: 'Hand-Turned Wooden Spinning Top Trio', localName: 'ಬುಗುರಿ ಆಟಿಕೆ ಸೆಟ್', hsn: '9503', gst: 12, base: 85, labor: 160, mrp: 450, unit: 'set', color: '#B3262E' },
    { clusterId: 'CL-03', craft: 'woodcraft', category: 'Nursery', name: 'Non-Toxic Lacquered Pull-Along Elephant', localName: 'ಮರದ ಆನೆ ಆಟಿಕೆ', hsn: '9503', gst: 12, base: 190, labor: 310, mrp: 950, unit: 'piece', color: '#2E3A8C' },
  ];

  const products: Product[] = [];
  for (let i = 0; i < 60; i++) {
    const t = catalogSeeds[i % catalogSeeds.length];
    const edition = Math.floor(i / catalogSeeds.length) + 1;
    const name = edition === 1 ? t.name : `${t.name} — Heritage Edition ${edition}`;
    const id = `PROD-${String(i + 1).padStart(3, '0')}`;
    const clusterMats = materials.filter((m) => m.clusterId === t.clusterId);
    const clusterArtisans = members.filter((m) => m.clusterId === t.clusterId);
    const overhead = Math.round((t.base + t.labor) * 0.14);
    const wholesale = Math.round(t.mrp * 0.72);

    products.push({
      id,
      slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}`,
      clusterId: t.clusterId,
      craft: t.craft,
      category: t.category,
      name,
      localName: t.localName,
      hsnCode: t.hsn,
      gstRatePercent: t.gst,
      originVillage: VILLAGES.find((v) => v.clusterId === t.clusterId)?.name ?? 'Cluster Village',
      artisanCredit: clusterArtisans[i % clusterArtisans.length]?.name ?? 'Cluster Collective',
      giTags: ['GI Tagged', t.craft === 'handloom' ? 'Handloom Mark' : 'Natural Craft'],
      lifecycle: i % 15 === 0 ? 'seasonal' : i === 59 ? 'draft' : 'active',
      baseCost: t.base,
      laborCost: t.labor,
      overheadCost: overhead,
      mrp: t.mrp,
      wholesalePrice: wholesale,
      unit: t.unit,
      description: `Handcrafted in ${t.clusterId === 'CL-01' ? 'Kanchipuram' : t.clusterId === 'CL-02' ? 'Molela' : 'Channapatna'} using traditional techniques and certified natural materials.`,
      careInstructions:
        t.craft === 'handloom'
          ? 'Dry clean or gentle cold wash in shade.'
          : t.craft === 'pottery'
            ? 'Wipe with damp cloth; avoid sudden thermal shock.'
            : 'Wipe with dry soft cloth; food-safe natural shellac finish.',
      imagePlaceholderColor: t.color,
      variants: [
        {
          id: `${id}-V1`,
          sku: `AF-${t.clusterId.slice(-2)}-${String(i + 1).padStart(3, '0')}-STD`,
          size: 'Standard',
          color: 'Indigo / Natural',
          finish: 'Heritage Matte',
          mrp: t.mrp,
          wholesalePrice: wholesale,
          stockAvailable: randInt(8, 65),
          stockReserved: randInt(0, 12),
        },
        {
          id: `${id}-V2`,
          sku: `AF-${t.clusterId.slice(-2)}-${String(i + 1).padStart(3, '0')}-PRM`,
          size: 'Large / Festival',
          color: 'Terracotta / Saffron',
          finish: 'Artisan Reserve',
          mrp: Math.round(t.mrp * 1.15),
          wholesalePrice: Math.round(wholesale * 1.15),
          stockAvailable: randInt(4, 30),
          stockReserved: randInt(0, 6),
        },
      ],
      bom: clusterMats.slice(0, 2).map((mat) => ({
        materialId: mat.id,
        materialName: mat.name,
        quantityPerUnit: t.craft === 'handloom' ? 0.65 : 1.4,
        unit: mat.unit,
        wastagePercent: 5,
        unitCost: mat.unitCost,
      })),
    });
  }
  return products;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Draft',
  'Confirmed',
  'Materials Planned',
  'In Production',
  'Quality Check',
  'Ready to Dispatch',
  'Dispatched',
  'Delivered',
  'Closed',
  'Cancelled',
  'On Hold',
];

function generateOrdersAndInvoices(customers: Customer[], products: Product[]) {
  const orders: Order[] = [];
  const invoices: Invoice[] = [];
  const quotations: Quotation[] = [];

  for (let i = 1; i <= 420; i++) {
    const cluster = CLUSTERS[(i - 1) % CLUSTERS.length];
    const customer = customers[(i - 1) % customers.length];
    const clusterProds = products.filter((p) => p.clusterId === cluster.id);
    const prod = clusterProds[i % clusterProds.length];
    const variant = prod.variants[i % prod.variants.length];
    const qty = randInt(4, 32);
    const status = i <= 120 ? 'In Production' : ORDER_STATUSES[(i - 1) % ORDER_STATUSES.length];
    const subtotal = roundToPaisa(qty * variant.wholesalePrice);
    const gst = calculateGST({
      taxableAmount: subtotal,
      gstRatePercent: prod.gstRatePercent,
      clusterState: cluster.state,
      buyerState: customer.state,
      isExport: customer.type === 'Exporter' && customer.state === 'Export',
    });

    const daysAgo = randInt(0, 75);
    const orderDate = new Date(Date.now() - daysAgo * 86400_000).toISOString();
    const dueDate = new Date(Date.now() + randInt(-5, 28) * 86400_000).toISOString();
    const paidRatio =
      status === 'Closed' || status === 'Delivered'
        ? 1
        : status === 'Dispatched' || status === 'Quality Check'
          ? 0.5
          : 0;
    const paidAmount = roundToPaisa(gst.grandTotal * paidRatio);

    const order: Order = {
      id: `ORD-${String(i).padStart(4, '0')}`,
      orderNumber: `AF-2026-${String(i).padStart(4, '0')}`,
      clusterId: cluster.id,
      customerId: customer.id,
      customerName: customer.name,
      customerState: customer.state,
      isExport: customer.state === 'Export',
      status,
      priority: i % 11 === 0 ? 'urgent' : i % 4 === 0 ? 'high' : 'normal',
      riskLevel: i % 13 === 0 ? 'red' : i % 5 === 0 ? 'amber' : 'green',
      orderDate,
      dueDate,
      subtotal,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      totalAmount: gst.grandTotal,
      paidAmount,
      paymentStatus: paidAmount >= gst.grandTotal ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid',
      isCustomOrder: i % 7 === 0,
      sampleApproved: i % 7 === 0 ? i % 14 === 0 : undefined,
      lines: [
        {
          id: `OL-${i}-1`,
          productId: prod.id,
          productName: prod.name,
          sku: variant.sku,
          variantLabel: `${variant.size} • ${variant.color}`,
          quantity: qty,
          unitPrice: variant.wholesalePrice,
          gstRatePercent: prod.gstRatePercent,
          lineTotal: subtotal,
          productionProgressPct:
            status === 'Delivered' || status === 'Closed' || status === 'Ready to Dispatch'
              ? 100
              : status === 'In Production'
                ? randInt(25, 85)
                : 0,
        },
      ],
    };
    orders.push(order);

    if (i <= 40) {
      quotations.push({
        id: `QT-${String(i).padStart(3, '0')}`,
        quoteNumber: `QT-2026-${String(i).padStart(3, '0')}`,
        clusterId: cluster.id,
        customerId: customer.id,
        customerName: customer.name,
        validUntil: new Date(Date.now() + 14 * 86400_000).toISOString(),
        status: i % 4 === 0 ? 'converted' : i % 3 === 0 ? 'sent' : 'accepted',
        totalAmount: gst.grandTotal,
        createdAt: orderDate,
        lines: order.lines,
      });
    }

    if (status !== 'Draft' && status !== 'Cancelled' && i <= 180) {
      invoices.push({
        id: `INV-${String(i).padStart(4, '0')}`,
        invoiceNumber: `INV-AF-26-${String(i).padStart(4, '0')}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        clusterId: cluster.id,
        customerId: customer.id,
        customerName: customer.name,
        customerGstin: customer.gstin,
        issueDate: orderDate,
        dueDate,
        taxType: gst.taxType,
        subtotal,
        cgst: gst.cgst,
        sgst: gst.sgst,
        igst: gst.igst,
        totalAmount: gst.grandTotal,
        paidAmount,
        status:
          paidAmount >= gst.grandTotal
            ? 'paid'
            : paidAmount > 0
              ? 'partial'
              : new Date(dueDate).getTime() < Date.now()
                ? 'overdue'
                : 'issued',
        ewayBillNo: gst.grandTotal >= 50000 ? `EWB${3810000000 + i}` : undefined,
      });
    }
  }

  return { orders, invoices, quotations };
}

function generateProductionAndQuality(
  orders: Order[],
  products: Product[],
  members: ArtisanMember[],
) {
  const workOrders: WorkOrder[] = [];
  const workLogs: WorkLog[] = [];
  const inspections: QualityInspection[] = [];
  const defects: DefectRecord[] = [];

  for (let i = 1; i <= 120; i++) {
    const order = orders[i - 1];
    const line = order.lines[0];
    const prod = products.find((p) => p.id === line.productId) ?? products[0];
    const clusterArtisans = members.filter((m) => m.clusterId === order.clusterId && m.status === 'active');
    const a1 = clusterArtisans[i % clusterArtisans.length];
    const a2 = clusterArtisans[(i + 5) % clusterArtisans.length];
    const stages = CRAFT_STAGES[prod.craft];
    const stage = stages[i % stages.length].name;
    const completed = Math.min(line.quantity, Math.max(1, Math.floor((line.quantity * line.productionProgressPct) / 100)));

    const wo: WorkOrder = {
      id: `WO-${String(i).padStart(4, '0')}`,
      woNumber: `WO-26-${String(i).padStart(4, '0')}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      clusterId: order.clusterId,
      productId: prod.id,
      productName: prod.name,
      targetQty: line.quantity,
      completedQty: completed,
      scrapQty: i % 9 === 0 ? 1 : 0,
      currentStage: stage,
      assignedArtisanIds: [a1.id, a2.id],
      assignedArtisanNames: [a1.name, a2.name],
      workstation: `${prod.craft.toUpperCase()}-STN-${(i % 12) + 1}`,
      startDate: order.orderDate,
      dueDate: order.dueDate,
      pieceRatePerUnit: Math.round(prod.laborCost / 2),
      status: i % 8 === 0 ? 'QC Pending' : i % 10 === 0 ? 'Paused' : 'In Progress',
      priority: order.priority,
    };
    workOrders.push(wo);
  }

  // Generate 1560 work logs (13 per WO)
  let logSeq = 1;
  for (const wo of workOrders) {
    for (let j = 0; j < 13; j++) {
      const artisan =
        members.find((m) => m.id === wo.assignedArtisanIds[j % wo.assignedArtisanIds.length]) ??
        members[0];
      const qty = randInt(1, 3);
      const amount = roundToPaisa(qty * wo.pieceRatePerUnit);
      const approvalStatus: WorkLog['approvalStatus'] =
        j < 10 ? 'approved' : j === 10 ? 'pending' : j === 11 ? 'approved' : 'disputed';
      workLogs.push({
        id: `WL-${String(logSeq++).padStart(4, '0')}`,
        memberId: artisan.id,
        memberName: artisan.name,
        clusterId: wo.clusterId,
        workOrderId: wo.id,
        woNumber: wo.woNumber,
        productName: wo.productName,
        stage: wo.currentStage,
        quantity: qty,
        unit: 'piece',
        pieceRate: wo.pieceRatePerUnit,
        amount,
        qualityGrade: j % 7 === 0 ? 'B' : 'A',
        loggedAt: new Date(Date.now() - randInt(0, 20) * 86400_000).toISOString(),
        approvalStatus,
        disputeNote: approvalStatus === 'disputed' ? 'Border zari count verified with loom card' : undefined,
      });
    }
  }

  // Generate 320 inspections & 210 defects
  const defectTypes = [
    'Warp thread tension variance',
    'Natural indigo shade patch',
    'Kiln hairline firing crack',
    'Glaze pinhole spot',
    'Lacquer finish scuff',
    'Selvedge edge unevenness',
  ];
  const rootCauses: DefectRecord['rootCause'][] = ['material', 'technique', 'machine', 'human', 'environment'];

  for (let i = 1; i <= 320; i++) {
    const wo = workOrders[(i - 1) % workOrders.length];
    const sampleSize = randInt(5, 15);
    const failedCount = i % 5 === 0 ? randInt(1, 2) : i % 17 === 0 ? 3 : 0;
    const passedCount = sampleSize - failedCount;
    const grade: QualityInspection['grade'] =
      failedCount === 0 ? 'A' : failedCount === 1 ? 'B' : failedCount === 2 ? 'C' : 'Reject';

    const inspId = `INSP-${String(i).padStart(4, '0')}`;
    inspections.push({
      id: inspId,
      inspectionNumber: `QC-26-${String(i).padStart(4, '0')}`,
      clusterId: wo.clusterId,
      workOrderId: wo.id,
      woNumber: wo.woNumber,
      productName: wo.productName,
      batchCode: `B-${wo.woNumber}`,
      inspectorName: wo.clusterId === 'CL-01' ? 'Anitha Velu (QC)' : wo.clusterId === 'CL-02' ? 'Rameshwar Joshi (QC)' : 'Kavya Rao (QC)',
      sampleSize,
      passedCount,
      failedCount,
      grade,
      certificateCode: grade === 'A' || grade === 'B' ? `AF-CERT-${2026000 + i}` : undefined,
      inspectedAt: new Date(Date.now() - randInt(0, 45) * 86400_000).toISOString(),
      status: i <= 8 ? 'in_progress' : 'completed',
    });

    if (defects.length < 210 && (failedCount > 0 || i % 2 === 0)) {
      defects.push({
        id: `DEF-${String(defects.length + 1).padStart(4, '0')}`,
        clusterId: wo.clusterId,
        inspectionId: inspId,
        workOrderId: wo.id,
        defectType: defectTypes[i % defectTypes.length],
        severity: failedCount >= 2 ? 'critical' : failedCount === 1 ? 'major' : 'minor',
        rootCause: rootCauses[i % rootCauses.length],
        stage: wo.currentStage,
        status: i % 3 === 0 ? 'open' : i % 3 === 1 ? 'rework_assigned' : 'resolved',
        reportedAt: new Date(Date.now() - randInt(0, 40) * 86400_000).toISOString(),
      });
    }
  }

  return { workOrders, workLogs, inspections, defects };
}

function generateAttendance90Days(members: ArtisanMember[]): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const today = new Date();
  // Create live today records for all 120 + 90 days sample history (~1800 records for fast UI)
  for (let d = 0; d < 90; d++) {
    const dt = new Date(today.getTime() - d * 86400_000);
    const dateStr = dt.toISOString().slice(0, 10);
    // All 120 artisans for today (d=0), sampled 18 artisans/day for historical 89 days to keep memory crisp while covering 90 days
    const cohort = d === 0 ? members : members.filter((_, idx) => (idx + d) % 6 === 0);
    for (const m of cohort) {
      const r = rng();
      const status: AttendanceRecord['status'] =
        m.status === 'on_leave'
          ? 'on_leave'
          : r < 0.78
            ? 'present'
            : r < 0.88
              ? 'late'
              : r < 0.94
                ? 'half_day'
                : 'absent';
      const checkInHour = status === 'late' ? 10 : 9;
      const checkInMin = status === 'late' ? randInt(10, 45) : randInt(0, 14);
      const checkInDt = new Date(dt);
      checkInDt.setHours(checkInHour, checkInMin, 0, 0);

      records.push({
        id: `ATT-${dateStr}-${m.id}`,
        memberId: m.id,
        memberName: m.name,
        clusterId: m.clusterId,
        workshopId: m.workshopId,
        date: dateStr,
        checkInTime: status === 'absent' || status === 'on_leave' ? '' : checkInDt.toISOString(),
        checkOutTime:
          d > 0 && status !== 'absent' && status !== 'on_leave'
            ? new Date(checkInDt.getTime() + 8 * 3600_000).toISOString()
            : undefined,
        method:
          m.id.endsWith('05') ? 'offline_sync' : m.id.endsWith('03') ? 'qr_gate' : 'geo_selfie',
        status,
        withinGeoFence: !m.id.endsWith('17'),
        anomalyFlag:
          m.id.endsWith('17') && d === 0
            ? 'Checked in 410m outside workshop geo-fence'
            : m.id.endsWith('23') && d === 0
              ? 'Unusually long shift (13.5h yesterday)'
              : undefined,
      });
    }
  }
  return records;
}

function generatePurchaseOrders(materials: RawMaterial[]): PurchaseOrder[] {
  return Array.from({ length: 18 }, (_, i) => {
    const sup = SUPPLIERS[i % SUPPLIERS.length];
    const mat = materials[i % materials.length];
    const qty = randInt(30, 180);
    const total = roundToPaisa(qty * mat.unitCost);
    const statuses: PurchaseOrder['status'][] = [
      'Pending Approval',
      'Sent',
      'Partially Received',
      'Received',
      'Closed',
      'Draft',
    ];
    return {
      id: `PO-${String(i + 1).padStart(4, '0')}`,
      poNumber: `PO-AF-26-${String(i + 1).padStart(3, '0')}`,
      clusterId: mat.clusterId,
      supplierId: sup.id,
      supplierName: sup.name,
      status: total > 50000 && i % 3 === 0 ? 'Pending Approval' : statuses[i % statuses.length],
      orderDate: new Date(Date.now() - randInt(1, 25) * 86400_000).toISOString(),
      expectedDate: new Date(Date.now() + randInt(2, 12) * 86400_000).toISOString(),
      totalAmount: total,
      requiresHeadApproval: total > 50000,
      items: [
        {
          materialId: mat.id,
          materialName: mat.name,
          qty,
          unit: mat.unit,
          unitPrice: mat.unitCost,
        },
      ],
    };
  });
}

function generatePayroll(members: ArtisanMember[], workLogs: WorkLog[]) {
  const payPeriods: PayPeriod[] = [
    {
      id: 'PP-2026-W47',
      clusterId: 'CL-01',
      label: 'Week 47 (16 Nov – 22 Nov 2026)',
      frequency: 'weekly',
      startDate: '2026-11-16',
      endDate: '2026-11-22',
      status: 'paid',
      totalGross: 0,
      totalDeductions: 0,
      totalNet: 0,
      artisansCount: 40,
    },
    {
      id: 'PP-2026-W48',
      clusterId: 'CL-01',
      label: 'Week 48 (23 Nov – 29 Nov 2026)',
      frequency: 'weekly',
      startDate: '2026-11-23',
      endDate: '2026-11-29',
      status: 'calculated',
      totalGross: 0,
      totalDeductions: 0,
      totalNet: 0,
      artisansCount: 40,
    },
    {
      id: 'PP-2026-W49',
      clusterId: 'CL-02',
      label: 'Week 49 (30 Nov – 06 Dec 2026)',
      frequency: 'weekly',
      startDate: '2026-11-30',
      endDate: '2026-12-06',
      status: 'open',
      totalGross: 0,
      totalDeductions: 0,
      totalNet: 0,
      artisansCount: 40,
    },
  ];

  const payrollLines: PayrollLine[] = [];

  for (const period of payPeriods) {
    const clusterMembers = members.filter((m) => m.clusterId === period.clusterId);
    let sumGross = 0;
    let sumDed = 0;
    let sumNet = 0;

    for (let idx = 0; idx < clusterMembers.length; idx++) {
      const m = clusterMembers[idx];
      const approvedLogs = workLogs.filter(
        (wl) => wl.memberId === m.id && wl.approvalStatus === 'approved',
      );
      const pendingLogs = workLogs.some(
        (wl) => wl.memberId === m.id && wl.approvalStatus === 'pending',
      );
      const pieceSum = approvedLogs.reduce((acc, wl) => acc + wl.amount, 0) || m.dailyBaseRate * 4;
      const pieceEarnings = roundToPaisa(pieceSum * 0.45);
      const attendanceEarnings = m.payType === 'daily' ? m.dailyBaseRate * 5 : m.payType === 'hybrid' ? m.dailyBaseRate * 2 : 0;
      const bonuses = m.skillLevel === 'master' ? 350 : 150;
      const advDed = idx % 4 === 0 ? 400 : 0;
      const savDed = 100;

      const calc = calculateNetPayroll({
        pieceRateEarnings: pieceEarnings,
        attendanceEarnings,
        bonuses,
        tdsStatutory: 0,
        advanceDeduction: advDed,
        toolOrDamageDeduction: 0,
        savingsContribution: savDed,
        hasUnapprovedLogs: pendingLogs && period.id === 'PP-2026-W48' && idx < 4,
      });

      sumGross = roundToPaisa(sumGross + calc.grossPay);
      sumDed = roundToPaisa(sumDed + calc.appliedDeductions.totalDeductions);
      sumNet = roundToPaisa(sumNet + calc.netPayable);

      payrollLines.push({
        id: `PL-${period.id}-${m.id}`,
        payPeriodId: period.id,
        memberId: m.id,
        memberName: m.name,
        craftRole: m.craftRole,
        pieceRateEarnings: pieceEarnings,
        attendanceEarnings,
        bonuses,
        tdsStatutory: calc.appliedDeductions.tdsStatutory,
        advanceDeduction: calc.appliedDeductions.advanceDeduction,
        toolOrDamageDeduction: calc.appliedDeductions.toolOrDamageDeduction,
        savingsContribution: calc.appliedDeductions.savingsContribution,
        grossPay: calc.grossPay,
        totalDeductions: calc.appliedDeductions.totalDeductions,
        netPayable: calc.netPayable,
        paymentMethod: idx % 5 === 0 ? 'Cash' : idx % 2 === 0 ? 'UPI' : 'Bank Transfer',
        accountMasked: idx % 2 === 0 ? m.upiIdMasked : m.bankAccountMasked,
        exceptions: calc.exceptions,
      });
    }

    period.totalGross = sumGross;
    period.totalDeductions = sumDed;
    period.totalNet = sumNet;
  }

  const paymentRuns: PaymentRun[] = [
    {
      id: 'PR-2026-001',
      runNumber: 'PAY-2026-11-W47',
      payPeriodId: 'PP-2026-W47',
      periodLabel: payPeriods[0].label,
      clusterId: 'CL-01',
      totalAmount: payPeriods[0].totalNet,
      artisansCount: 40,
      status: 'Paid',
      createdAt: '2026-11-23T10:30:00Z',
      approvedBy: 'Meenakshi Sundaram',
      executedAt: '2026-11-23T15:15:00Z',
    },
    {
      id: 'PR-2026-002',
      runNumber: 'PAY-2026-11-W48',
      payPeriodId: 'PP-2026-W48',
      periodLabel: payPeriods[1].label,
      clusterId: 'CL-01',
      totalAmount: payPeriods[1].totalNet,
      artisansCount: 40,
      status: 'Pending Approval',
      createdAt: '2026-12-01T09:15:00Z',
    },
  ];

  const advances: AdvanceRecord[] = [
    {
      id: 'ADV-001',
      memberId: members[0].id,
      memberName: members[0].name,
      clusterId: members[0].clusterId,
      amount: 5000,
      outstanding: 3400,
      installmentPerPeriod: 400,
      reason: 'Festival raw silk loom warp preparation',
      status: 'repaying',
      requestedAt: '2026-11-02T09:00:00Z',
    },
    {
      id: 'ADV-002',
      memberId: members[4].id,
      memberName: members[4].name,
      clusterId: members[4].clusterId,
      amount: 3000,
      outstanding: 3000,
      installmentPerPeriod: 300,
      reason: 'Family medical expense',
      status: 'pending',
      requestedAt: '2026-12-09T11:30:00Z',
    },
  ];

  return { payPeriods, payrollLines, paymentRuns, advances };
}

const DEMO_USERS: UserAccount[] = [
  { id: 'USR-01', name: 'Arundhati Rao', email: 'admin@artisanflow.in', mobile: '9800000001', role: 'super_admin', clusterIds: ['CL-01', 'CL-02', 'CL-03'], status: 'active', twoFactorEnabled: true, lastLoginAt: '2026-12-10T08:00:00Z' },
  { id: 'USR-02', name: 'Meenakshi Sundaram', email: 'head@artisanflow.in', mobile: '9800000002', role: 'cluster_head', clusterIds: ['CL-01'], status: 'active', twoFactorEnabled: true, lastLoginAt: '2026-12-10T08:15:00Z' },
  { id: 'USR-03', name: 'Raghav Menon', email: 'sales@artisanflow.in', mobile: '9800000003', role: 'sales_manager', clusterIds: ['CL-01', 'CL-02', 'CL-03'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-10T07:45:00Z' },
  { id: 'USR-04', name: 'Prakash Kulkarni', email: 'procurement@artisanflow.in', mobile: '9800000004', role: 'procurement_officer', clusterIds: ['CL-01', 'CL-02'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-09T17:20:00Z' },
  { id: 'USR-05', name: 'Selvamani K', email: 'supervisor@artisanflow.in', mobile: '9800000005', role: 'production_supervisor', clusterIds: ['CL-01'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-10T06:50:00Z' },
  { id: 'USR-06', name: 'Anitha Velu', email: 'quality@artisanflow.in', mobile: '9800000006', role: 'quality_inspector', clusterIds: ['CL-01', 'CL-03'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-10T07:10:00Z' },
  { id: 'USR-07', name: 'Suresh Iyer', email: 'accounts@artisanflow.in', mobile: '9800000007', role: 'accountant', clusterIds: ['CL-01', 'CL-02', 'CL-03'], status: 'active', twoFactorEnabled: true, lastLoginAt: '2026-12-10T08:30:00Z' },
  { id: 'USR-08', name: 'Meenakshi Sundaram (Artisan)', email: 'artisan@artisanflow.in', mobile: '9876543210', role: 'artisan', clusterIds: ['CL-01'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-10T08:40:00Z' },
  { id: 'USR-09', name: 'Rohan Deshmukh (FabHeritage)', email: 'buyer@artisanflow.in', mobile: '9800000009', role: 'buyer', clusterIds: ['CL-01', 'CL-02', 'CL-03'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-09T14:00:00Z' },
  { id: 'USR-10', name: 'Dr. Kavita Sharma (ODOP Auditor)', email: 'auditor@artisanflow.in', mobile: '9800000010', role: 'auditor', clusterIds: ['CL-01', 'CL-02', 'CL-03'], status: 'active', twoFactorEnabled: false, lastLoginAt: '2026-12-08T11:20:00Z' },
];

const AI_INSIGHTS: AiInsight[] = [
  {
    id: 'AI-01',
    type: 'demand',
    title: 'Pongal & Sankranti Demand Surge (+34%)',
    summary: 'Forecast predicts 180 additional Korvai Silk Sarees & 240 Natural Indigo Stoles over the next 6 weeks.',
    confidence: 0.89,
    explanation: 'Based on 3-year festival order history, current quote pipeline (QT-2026-001..014), and Kyoto FairTrade reorder signals.',
    dataUsed: ['36-month order history', 'Active CRM quotations', 'Seasonal Pongal calendar'],
    recommendedAction: 'Release 180 kg Combed Cotton & 42 reels Zari purchase order early.',
    status: 'pending',
    clusterId: 'CL-01',
  },
  {
    id: 'AI-02',
    type: 'shortage',
    title: 'Order AF-2026-0013 At Risk (Low Zari & Cotton Stock)',
    summary: 'Silver-gilt Zari reel stock covers only 4 days of scheduled Pit-Loom weaving.',
    confidence: 0.93,
    explanation: 'Open WOs require 68 reels within 10 days; warehouse stock is 24 reels and supplier lead time is 7 days.',
    dataUsed: ['Open work order BOM', 'Kanchipuram Yarn Store stock', 'Supplier lead time logs'],
    recommendedAction: 'Approve urgent PO-AF-26-003 or reallocate 2 looms to cotton stoles.',
    status: 'pending',
    clusterId: 'CL-01',
  },
  {
    id: 'AI-03',
    type: 'scheduler',
    title: 'Smart Loom Reassignment Saves 4 Days on WO-26-0005',
    summary: 'Assigning Master Weaver cohort from WS-02 reduces warping bottleneck without exceeding 8h/day fatigue cap.',
    confidence: 0.84,
    explanation: 'Evaluated skill matrix levels (Level 4 Korvai) and 7-day rolling shift hours.',
    dataUsed: ['Artisan skill matrix', '90-day attendance hours', 'Workstation capacity'],
    recommendedAction: 'Preview suggested Gantt shift before confirming.',
    status: 'pending',
    clusterId: 'CL-01',
  },
  {
    id: 'AI-04',
    type: 'anomaly',
    title: 'Kiln Batch #14 Hairline Crack Cluster Detected',
    summary: 'Molela Courtyard kiln temperature ramped 18% faster than optimal curve during hour 4.',
    confidence: 0.87,
    explanation: 'Matched 6 minor defect logs in DEF-0012..0018 to firing batch #14 thermocouple log.',
    dataUsed: ['Kiln firing logs', 'QC defect Pareto data'],
    recommendedAction: 'Inspect remaining batch #14 plaques and slow pre-heat ramp.',
    status: 'pending',
    clusterId: 'CL-02',
  },
  {
    id: 'AI-05',
    type: 'scheme',
    title: 'PM Vishwakarma & Ambedkar Hastshilp Match (18 Artisans)',
    summary: '18 newly onboarded Channapatna & Molela artisans qualify for ₹15,000 toolkit subsidy.',
    confidence: 0.91,
    explanation: 'Cross-checked artisan age, craft GI status, and training certification status against scheme rules.',
    dataUsed: ['Artisan craft registry', 'Training certificates'],
    recommendedAction: 'Generate anonymized eligibility pack for Nodal Officer submission.',
    status: 'pending',
    clusterId: 'CL-03',
  },
];

export interface SeedDatabase {
  clusters: Cluster[];
  villages: Village[];
  workshops: Workshop[];
  members: ArtisanMember[];
  customers: Customer[];
  leads: Lead[];
  suppliers: Supplier[];
  materials: RawMaterial[];
  products: Product[];
  orders: Order[];
  quotations: Quotation[];
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  workOrders: WorkOrder[];
  workLogs: WorkLog[];
  inspections: QualityInspection[];
  defects: DefectRecord[];
  attendance: AttendanceRecord[];
  payPeriods: PayPeriod[];
  payrollLines: PayrollLine[];
  paymentRuns: PaymentRun[];
  advances: AdvanceRecord[];
  users: UserAccount[];
  aiInsights: AiInsight[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
}

export function createSeedDatabase(): SeedDatabase {
  const members = generateMembers();
  const customers = generateCustomers();
  const leads = generateLeads(customers);
  const materials = generateRawMaterials();
  const products = generateProducts(materials, members);
  const { orders, invoices, quotations } = generateOrdersAndInvoices(customers, products);
  const { workOrders, workLogs, inspections, defects } = generateProductionAndQuality(
    orders,
    products,
    members,
  );
  const attendance = generateAttendance90Days(members);
  const purchaseOrders = generatePurchaseOrders(materials);
  const { payPeriods, payrollLines, paymentRuns, advances } = generatePayroll(members, workLogs);

  const notifications: AppNotification[] = [
    {
      id: 'NOTIF-1',
      title: 'Payment Run PAY-2026-11-W48 awaiting Cluster Head approval',
      body: '40 artisans in Kanchipuram Handloom Collective are queued for payout.',
      type: 'payroll',
      read: false,
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
      linkTo: '/app/payroll/runs',
    },
    {
      id: 'NOTIF-2',
      title: 'Low stock alert: Combed Organic Cotton Yarn 80s',
      body: 'Available stock dropped below reorder threshold (100 kg).',
      type: 'stock',
      read: false,
      createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
      linkTo: '/app/inventory',
    },
    {
      id: 'NOTIF-3',
      title: 'Attendance anomaly flagged in Pillaiyarpalayam',
      body: '1 check-in recorded 410m outside workshop geo-fence.',
      type: 'attendance',
      read: true,
      createdAt: new Date(Date.now() - 5 * 3600_000).toISOString(),
      linkTo: '/app/attendance/anomalies',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-1',
      actorName: 'Meenakshi Sundaram',
      actorRole: 'cluster_head',
      action: 'APPROVED_PAYMENT_RUN',
      entity: 'PaymentRun',
      entityId: 'PR-2026-001',
      clusterId: 'CL-01',
      device: 'Chrome 131 / Windows',
      ipMasked: '103.48.xx.12',
      timestamp: '2026-11-23T10:35:00Z',
    },
    {
      id: 'AUD-2',
      actorName: 'Anitha Velu',
      actorRole: 'quality_inspector',
      action: 'ISSUED_QC_CERTIFICATE',
      entity: 'QualityInspection',
      entityId: 'INSP-0001',
      clusterId: 'CL-01',
      device: 'Android Field Tablet',
      ipMasked: '49.37.xx.88',
      timestamp: '2026-12-09T14:20:00Z',
    },
    {
      id: 'AUD-3',
      actorName: 'Suresh Iyer',
      actorRole: 'accountant',
      action: 'REVEALED_MASKED_BANK_ACCOUNT',
      entity: 'ArtisanMember',
      entityId: 'ART-001',
      clusterId: 'CL-01',
      device: 'Edge / Windows',
      ipMasked: '103.48.xx.14',
      timestamp: '2026-12-10T08:40:00Z',
    },
  ];

  return {
    clusters: CLUSTERS,
    villages: VILLAGES,
    workshops: WORKSHOPS,
    members,
    customers,
    leads,
    suppliers: SUPPLIERS,
    materials,
    products,
    orders,
    quotations,
    invoices,
    purchaseOrders,
    workOrders,
    workLogs,
    inspections,
    defects,
    attendance,
    payPeriods,
    payrollLines,
    paymentRuns,
    advances,
    users: DEMO_USERS,
    aiInsights: AI_INSIGHTS,
    notifications,
    auditLogs,
  };
}

let dbInstance: SeedDatabase | null = null;

export function getDb(): SeedDatabase {
  if (!dbInstance) {
    dbInstance = createSeedDatabase();
  }
  return dbInstance;
}

export function resetDb(): SeedDatabase {
  dbInstance = createSeedDatabase();
  return dbInstance;
}
