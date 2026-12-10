import type { RoleId, RolePermissionMatrix } from '@/lib/permissions';
import type { OfflineEntityType } from '@/stores/offlineStore';

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Array<{ field?: string; message: string }>;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: ApiMeta;
  error: ApiErrorPayload | null;
}

export type CraftType = 'handloom' | 'pottery' | 'woodcraft';
export type CraftEmblemId =
  | 'loom'
  | 'kiln'
  | 'dyeVat'
  | 'block'
  | 'chisel'
  | 'needle'
  | 'pot'
  | 'spinningWheel';

export interface Cluster {
  id: string;
  code: string;
  name: string;
  craft: CraftType;
  emblem: CraftEmblemId;
  state: string;
  district: string;
  giTagStatus: 'GI_REGISTERED' | 'APPLIED' | 'NONE';
  certifications: string[];
  membersCount: number;
  villagesCount: number;
  workshopsCount: number;
  lat: number;
  lng: number;
  geoFenceMeters: number;
  coordinatorName: string;
  activeOrdersCount: number;
  monthlyCapacityUnits: number;
}

export interface Village {
  id: string;
  clusterId: string;
  name: string;
  block: string;
  pincode: string;
  lat: number;
  lng: number;
  artisansCount: number;
  workshopsCount: number;
}

export interface Workshop {
  id: string;
  clusterId: string;
  villageId: string;
  name: string;
  craft: CraftType;
  lat: number;
  lng: number;
  geoFenceMeters: number;
  capacityWorkstations: number;
  qrGateToken: string;
  supervisorName: string;
}

export interface ArtisanMember {
  id: string;
  code: string;
  clusterId: string;
  villageId: string;
  workshopId: string;
  name: string;
  gender: 'F' | 'M' | 'O';
  age: number;
  mobile: string;
  craftRole: string;
  primaryCraft: CraftType;
  payType: 'piece_rate' | 'daily' | 'hybrid';
  dailyBaseRate: number;
  skillLevel: 'novice' | 'intermediate' | 'master';
  skills: Array<{ stageId: string; stageName: string; level: 1 | 2 | 3 | 4 }>;
  certifications: string[];
  familyGroup?: string;
  bankAccountMasked: string;
  upiIdMasked: string;
  aadhaarMasked: string;
  joinedDate: string;
  status: 'active' | 'on_leave' | 'inactive';
  consentSigned: boolean;
  avatarColor: string;
  pin?: string;
}

export interface Customer {
  id: string;
  name: string;
  type: 'Individual' | 'Retailer' | 'Wholesaler' | 'Exporter' | 'Government' | 'NGO';
  state: string;
  city: string;
  gstin: string;
  pan: string;
  paymentTermsDays: number;
  creditLimit: number;
  outstandingBalance: number;
  preferredLanguage: string;
  email: string;
  phone: string;
  healthScore: number;
  riskBand: 'low' | 'medium' | 'high';
  reorderProbability: number;
  totalOrders: number;
  totalSpend: number;
  notes: string;
}

export interface Lead {
  id: string;
  companyName: string;
  contactName: string;
  segment: Customer['type'];
  stage: 'new_enquiry' | 'contacted' | 'sample_sent' | 'quoted' | 'negotiating' | 'won' | 'lost';
  estimatedValue: number;
  clusterId: string;
  expectedCloseDate: string;
  lostReason?: string;
  lastActivityAt: string;
}

export interface BomItem {
  materialId: string;
  materialName: string;
  quantityPerUnit: number;
  unit: string;
  wastagePercent: number;
  unitCost: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  finish: string;
  mrp: number;
  wholesalePrice: number;
  stockAvailable: number;
  stockReserved: number;
}

export interface Product {
  id: string;
  slug: string;
  clusterId: string;
  craft: CraftType;
  category: string;
  name: string;
  localName: string;
  hsnCode: string;
  gstRatePercent: number;
  originVillage: string;
  artisanCredit: string;
  giTags: string[];
  lifecycle: 'draft' | 'active' | 'seasonal' | 'discontinued';
  baseCost: number;
  laborCost: number;
  overheadCost: number;
  mrp: number;
  wholesalePrice: number;
  unit: string;
  description: string;
  careInstructions: string;
  imagePlaceholderColor: string;
  variants: ProductVariant[];
  bom: BomItem[];
}

export type OrderStatus =
  | 'Draft'
  | 'Confirmed'
  | 'Materials Planned'
  | 'In Production'
  | 'Quality Check'
  | 'Ready to Dispatch'
  | 'Dispatched'
  | 'Delivered'
  | 'Closed'
  | 'Cancelled'
  | 'On Hold';

export interface OrderLineItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  gstRatePercent: number;
  lineTotal: number;
  productionProgressPct: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  clusterId: string;
  customerId: string;
  customerName: string;
  customerState: string;
  isExport: boolean;
  status: OrderStatus;
  priority: 'normal' | 'high' | 'urgent';
  riskLevel: 'green' | 'amber' | 'red';
  orderDate: string;
  dueDate: string;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  isCustomOrder: boolean;
  sampleApproved?: boolean;
  lines: OrderLineItem[];
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  clusterId: string;
  customerId: string;
  customerName: string;
  validUntil: string;
  status: 'draft' | 'sent' | 'accepted' | 'expired' | 'converted';
  totalAmount: number;
  createdAt: string;
  lines: OrderLineItem[];
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  clusterId: string;
  customerId: string;
  customerName: string;
  customerGstin: string;
  issueDate: string;
  dueDate: string;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXPORT_ZERO_RATED';
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  paidAmount: number;
  status: 'issued' | 'partial' | 'paid' | 'overdue';
  ewayBillNo?: string;
}

export interface Supplier {
  id: string;
  name: string;
  category: 'Yarn & Fiber' | 'Dyes & Chemicals' | 'Clay & Minerals' | 'Timber & Wood' | 'Packaging' | 'Transport';
  state: string;
  gstin: string;
  leadTimeDays: number;
  rating: number;
  certifications: string[];
  contactPhone: string;
  bankMasked: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  clusterId: string;
  supplierId: string;
  supplierName: string;
  status: 'Draft' | 'Pending Approval' | 'Sent' | 'Partially Received' | 'Received' | 'Closed';
  orderDate: string;
  expectedDate: string;
  totalAmount: number;
  requiresHeadApproval: boolean;
  items: Array<{
    materialId: string;
    materialName: string;
    qty: number;
    unit: string;
    unitPrice: number;
  }>;
}

export interface RawMaterial {
  id: string;
  clusterId: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  stockQty: number;
  reservedQty: number;
  reorderLevel: number;
  maxLevel: number;
  unitCost: number;
  warehouseName: string;
  binCode: string;
  expiryAlert?: string;
  lowStock: boolean;
}

export type ProductionStageName =
  | 'Yarn Preparation'
  | 'Dyeing'
  | 'Warping'
  | 'Weaving'
  | 'Carving & Shaping'
  | 'Kiln Firing'
  | 'Finishing'
  | 'Quality Check'
  | 'Packing';

export interface WorkOrder {
  id: string;
  woNumber: string;
  orderId: string;
  orderNumber: string;
  clusterId: string;
  productId: string;
  productName: string;
  targetQty: number;
  completedQty: number;
  scrapQty: number;
  currentStage: ProductionStageName;
  assignedArtisanIds: string[];
  assignedArtisanNames: string[];
  workstation: string;
  dueDate: string;
  startDate: string;
  pieceRatePerUnit: number;
  status: 'Planned' | 'In Progress' | 'Paused' | 'QC Pending' | 'Completed';
  priority: 'normal' | 'high' | 'urgent';
}

export interface QualityInspection {
  id: string;
  inspectionNumber: string;
  clusterId: string;
  workOrderId: string;
  woNumber: string;
  productName: string;
  batchCode: string;
  inspectorName: string;
  sampleSize: number;
  passedCount: number;
  failedCount: number;
  grade: 'A' | 'B' | 'C' | 'Reject';
  certificateCode?: string;
  inspectedAt: string;
  status: 'in_progress' | 'completed';
}

export interface DefectRecord {
  id: string;
  clusterId: string;
  inspectionId: string;
  workOrderId: string;
  defectType: string;
  severity: 'critical' | 'major' | 'minor';
  rootCause: 'material' | 'technique' | 'machine' | 'human' | 'environment';
  stage: string;
  status: 'open' | 'rework_assigned' | 'resolved';
  reportedAt: string;
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberName: string;
  clusterId: string;
  workshopId: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  method: 'geo_selfie' | 'qr_gate' | 'manual' | 'biometric' | 'offline_sync';
  status: 'present' | 'late' | 'half_day' | 'absent' | 'on_leave';
  withinGeoFence: boolean;
  anomalyFlag?: string;
}

export interface WorkLog {
  id: string;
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
  amount: number;
  qualityGrade: 'A' | 'B' | 'C';
  loggedAt: string;
  approvalStatus: 'pending' | 'approved' | 'disputed' | 'rejected';
  disputeNote?: string;
}

export interface PayPeriod {
  id: string;
  clusterId: string;
  label: string;
  frequency: 'weekly' | 'fortnightly' | 'monthly';
  startDate: string;
  endDate: string;
  status: 'open' | 'calculated' | 'approved' | 'paid';
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  artisansCount: number;
}

export interface PayrollLine {
  id: string;
  payPeriodId: string;
  memberId: string;
  memberName: string;
  craftRole: string;
  pieceRateEarnings: number;
  attendanceEarnings: number;
  bonuses: number;
  tdsStatutory: number;
  advanceDeduction: number;
  toolOrDamageDeduction: number;
  savingsContribution: number;
  grossPay: number;
  totalDeductions: number;
  netPayable: number;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash';
  accountMasked: string;
  exceptions: string[];
}

export interface PaymentRun {
  id: string;
  runNumber: string;
  payPeriodId: string;
  periodLabel: string;
  clusterId: string;
  totalAmount: number;
  artisansCount: number;
  status: 'Pending Approval' | 'Approved' | 'Processing' | 'Paid' | 'Partially Failed';
  createdAt: string;
  approvedBy?: string;
  executedAt?: string;
}

export interface AdvanceRecord {
  id: string;
  memberId: string;
  memberName: string;
  clusterId: string;
  amount: number;
  outstanding: number;
  installmentPerPeriod: number;
  reason: string;
  status: 'pending' | 'approved' | 'repaying' | 'closed';
  requestedAt: string;
}

export interface AiInsight {
  id: string;
  type: 'demand' | 'scheduler' | 'vision' | 'pricing' | 'anomaly' | 'shortage' | 'scheme';
  title: string;
  summary: string;
  confidence: number;
  explanation: string;
  dataUsed: string[];
  recommendedAction: string;
  status: 'pending' | 'accepted' | 'overridden' | 'dismissed';
  clusterId: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: 'order' | 'stock' | 'payroll' | 'quality' | 'attendance' | 'ai';
  read: boolean;
  createdAt: string;
  linkTo: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: RoleId;
  action: string;
  entity: string;
  entityId: string;
  clusterId: string;
  device: string;
  ipMasked: string;
  timestamp: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: RoleId;
  clusterIds: string[];
  status: 'active' | 'suspended';
  twoFactorEnabled: boolean;
  lastLoginAt: string;
  customPermissions?: RolePermissionMatrix;
}

export interface OfflineEnqueueMeta {
  offlineEntityType?: OfflineEntityType;
}
