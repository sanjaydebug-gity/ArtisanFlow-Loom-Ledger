export type RoleId =
  | 'super_admin'
  | 'cluster_head'
  | 'sales_manager'
  | 'procurement_officer'
  | 'production_supervisor'
  | 'quality_inspector'
  | 'accountant'
  | 'artisan'
  | 'buyer'
  | 'auditor';

export type ModuleKey =
  | 'dashboards'
  | 'clusters'
  | 'members'
  | 'crm'
  | 'catalog'
  | 'sales'
  | 'procurement'
  | 'inventory'
  | 'production'
  | 'quality'
  | 'attendance'
  | 'worklogs'
  | 'payroll'
  | 'finance'
  | 'ai'
  | 'marketplace'
  | 'logistics'
  | 'training'
  | 'reports'
  | 'notifications'
  | 'settings'
  | 'support';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'delete' | 'export';

export type RolePermissionMatrix = Record<ModuleKey, PermissionAction[]>;

const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'delete', 'export'];

const ALL_MODULES: ModuleKey[] = [
  'dashboards',
  'clusters',
  'members',
  'crm',
  'catalog',
  'sales',
  'procurement',
  'inventory',
  'production',
  'quality',
  'attendance',
  'worklogs',
  'payroll',
  'finance',
  'ai',
  'marketplace',
  'logistics',
  'training',
  'reports',
  'notifications',
  'settings',
  'support',
];

function makeMatrix(
  overrides: Partial<Record<ModuleKey, PermissionAction[]>>,
  fallback: PermissionAction[] = [],
): RolePermissionMatrix {
  const result = {} as RolePermissionMatrix;
  for (const mod of ALL_MODULES) {
    result[mod] = overrides[mod] ?? fallback;
  }
  return result;
}

export const ROLE_META: Record<
  RoleId,
  { label: string; description: string; homePath: string; requires2FA: boolean }
> = {
  super_admin: {
    label: 'Super Admin',
    description: 'Platform-wide settings, all clusters, users, roles, audit logs, feature flags.',
    homePath: '/app/dashboard',
    requires2FA: true,
  },
  cluster_head: {
    label: 'Cluster Head / Coordinator',
    description: 'Full operational & approval access within assigned cluster(s).',
    homePath: '/app/dashboard',
    requires2FA: true,
  },
  sales_manager: {
    label: 'Sales & Order Manager',
    description: 'Customers, CRM pipeline, quotations, orders, invoices, dispatch.',
    homePath: '/app/dashboard',
    requires2FA: false,
  },
  procurement_officer: {
    label: 'Procurement & Inventory Officer',
    description: 'Suppliers, RFQs, POs, GRN, stock, reorder rules, wastage.',
    homePath: '/app/dashboard',
    requires2FA: false,
  },
  production_supervisor: {
    label: 'Production Supervisor',
    description: 'Production plans, work orders, shop floor attendance, work-log approvals.',
    homePath: '/app/dashboard',
    requires2FA: false,
  },
  quality_inspector: {
    label: 'Quality Inspector',
    description: 'Inspection checklists, defect logs, grading, rework tickets, certificates.',
    homePath: '/app/dashboard',
    requires2FA: false,
  },
  accountant: {
    label: 'Accountant / Payroll Officer',
    description: 'Piece-rate payroll, wage slips, advances, payouts, GST invoices, ledgers.',
    homePath: '/app/dashboard',
    requires2FA: true,
  },
  artisan: {
    label: 'Artisan (Field Mode)',
    description: 'Check-in/out, quick work logs, own earnings, advances, leave & grievance.',
    homePath: '/field',
    requires2FA: false,
  },
  buyer: {
    label: 'Buyer / Customer Portal',
    description: 'Browse catalog, place & track orders, invoices, certificates of origin.',
    homePath: '/portal',
    requires2FA: false,
  },
  auditor: {
    label: 'Government / NGO Auditor',
    description: 'Read-only beneficiary reports, compliance summaries, anonymized impact exports.',
    homePath: '/app/reports/impact',
    requires2FA: false,
  },
};

export const DEFAULT_ROLE_MATRICES: Record<RoleId, RolePermissionMatrix> = {
  super_admin: makeMatrix({}, ALL_ACTIONS),
  cluster_head: makeMatrix(
    {
      settings: ['view', 'edit'],
    },
    ALL_ACTIONS,
  ),
  sales_manager: makeMatrix({
    dashboards: ['view'],
    crm: ['view', 'create', 'edit', 'export'],
    catalog: ['view', 'create', 'edit'],
    sales: ['view', 'create', 'edit', 'approve', 'export'],
    marketplace: ['view', 'create', 'edit'],
    logistics: ['view', 'create', 'edit'],
    reports: ['view', 'export'],
    ai: ['view', 'create'],
    notifications: ['view', 'create'],
    support: ['view', 'create'],
  }),
  procurement_officer: makeMatrix({
    dashboards: ['view'],
    procurement: ['view', 'create', 'edit', 'export'],
    inventory: ['view', 'create', 'edit', 'export'],
    catalog: ['view'],
    reports: ['view', 'export'],
    ai: ['view'],
    notifications: ['view'],
    support: ['view', 'create'],
  }),
  production_supervisor: makeMatrix({
    dashboards: ['view'],
    clusters: ['view'],
    members: ['view', 'edit'],
    production: ['view', 'create', 'edit', 'approve'],
    inventory: ['view', 'create'],
    attendance: ['view', 'create', 'edit', 'approve'],
    worklogs: ['view', 'create', 'edit', 'approve'],
    quality: ['view'],
    training: ['view', 'create'],
    ai: ['view', 'create'],
    notifications: ['view', 'create'],
    support: ['view', 'create'],
  }),
  quality_inspector: makeMatrix({
    dashboards: ['view'],
    production: ['view'],
    quality: ['view', 'create', 'edit', 'approve', 'export'],
    catalog: ['view'],
    inventory: ['view'],
    ai: ['view', 'create'],
    notifications: ['view'],
    support: ['view', 'create'],
  }),
  accountant: makeMatrix({
    dashboards: ['view'],
    members: ['view'],
    sales: ['view', 'edit', 'export'],
    procurement: ['view', 'approve', 'export'],
    worklogs: ['view', 'export'],
    payroll: ['view', 'create', 'edit', 'approve', 'export'],
    finance: ['view', 'create', 'edit', 'approve', 'export'],
    reports: ['view', 'export'],
    ai: ['view'],
    notifications: ['view'],
    support: ['view', 'create'],
  }),
  artisan: makeMatrix({
    dashboards: ['view'],
    attendance: ['view', 'create'],
    worklogs: ['view', 'create'],
    payroll: ['view'],
    training: ['view'],
    notifications: ['view'],
    support: ['view', 'create'],
    ai: ['view'],
  }),
  buyer: makeMatrix({
    dashboards: ['view'],
    catalog: ['view'],
    marketplace: ['view', 'create'],
    sales: ['view', 'create'],
    notifications: ['view'],
    support: ['view', 'create'],
  }),
  auditor: makeMatrix({
    dashboards: ['view'],
    clusters: ['view'],
    members: ['view'],
    payroll: ['view'],
    quality: ['view'],
    reports: ['view', 'export'],
    support: ['view', 'create'],
  }),
};

export function hasPermission(
  role: RoleId | undefined,
  module: ModuleKey,
  action: PermissionAction = 'view',
  customMatrix?: RolePermissionMatrix,
): boolean {
  if (!role) return false;
  const matrix = customMatrix ?? DEFAULT_ROLE_MATRICES[role];
  if (!matrix) return false;
  return (matrix[module] ?? []).includes(action);
}
