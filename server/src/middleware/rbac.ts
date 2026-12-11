import type { NextFunction, Request, Response } from 'express';
import { RoleModel } from '../db/models/index.js';
import { AppError } from '../utils/response.js';

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  super_admin: ['*'],
  cluster_head: [
    'dashboards:read', 'clusters:read', 'clusters:write', 'members:read', 'members:create', 'members:edit',
    'crm:read', 'crm:write', 'catalog:read', 'catalog:write', 'orders:read', 'orders:create', 'orders:edit',
    'invoices:read', 'invoices:write', 'payments:approve', 'procurement:read', 'procurement:write', 'procurement:approve',
    'inventory:read', 'inventory:write', 'production:read', 'production:write', 'quality:inspect', 'quality:read',
    'attendance:read', 'attendance:checkin', 'attendance:write', 'worklogs:read', 'worklogs:create', 'worklogs:approve',
    'payroll:read', 'payroll:calculate', 'finance:read', 'finance:write', 'ai:read', 'ai:write', 'reports:read',
    'reports:export', 'impact:read', 'marketplace:read', 'logistics:read', 'training:read', 'notifications:read',
    'settings:read', 'settings:write', 'pii:reveal', 'support:read',
  ],
  sales_manager: [
    'dashboards:read', 'crm:read', 'crm:write', 'catalog:read', 'catalog:write', 'orders:read', 'orders:create',
    'orders:edit', 'invoices:read', 'invoices:write', 'marketplace:read', 'logistics:read', 'logistics:write',
    'reports:read', 'reports:export', 'ai:read', 'notifications:read', 'support:read',
  ],
  procurement_officer: [
    'dashboards:read', 'procurement:read', 'procurement:write', 'inventory:read', 'inventory:write',
    'catalog:read', 'reports:read', 'reports:export', 'ai:read', 'notifications:read', 'support:read',
  ],
  production_supervisor: [
    'dashboards:read', 'clusters:read', 'members:read', 'members:edit', 'production:read', 'production:write',
    'inventory:read', 'inventory:write', 'attendance:read', 'attendance:checkin', 'attendance:write',
    'worklogs:read', 'worklogs:create', 'worklogs:approve', 'quality:read', 'training:read', 'ai:read', 'notifications:read', 'support:read',
  ],
  quality_inspector: [
    'dashboards:read', 'production:read', 'quality:read', 'quality:inspect', 'catalog:read', 'inventory:read',
    'ai:read', 'notifications:read', 'support:read',
  ],
  accountant: [
    'dashboards:read', 'members:read', 'orders:read', 'invoices:read', 'invoices:write', 'procurement:read',
    'worklogs:read', 'payroll:read', 'payroll:calculate', 'finance:read', 'finance:write', 'reports:read',
    'reports:export', 'pii:reveal', 'ai:read', 'notifications:read', 'support:read',
  ],
  artisan: [
    'dashboards:read', 'production:read', 'attendance:checkin', 'attendance:read', 'worklogs:create', 'worklogs:read',
    'payroll:read', 'training:read', 'notifications:read', 'ai:read', 'support:read',
  ],
  buyer: [
    'dashboards:read', 'catalog:read', 'marketplace:read', 'orders:read', 'orders:create', 'notifications:read', 'support:read',
  ],
  auditor: [
    'dashboards:read', 'clusters:read', 'members:read', 'payroll:read', 'quality:read',
    'reports:read', 'reports:export', 'impact:read', 'support:read',
  ],
};

export async function checkRoleHasPermission(role: string, permission: string): Promise<boolean> {
  if (role === 'super_admin') return true;
  const roleDoc = await RoleModel.findOne({ id: role }).lean();
  const perms: string[] =
    (roleDoc?.permissionStrings as string[] | undefined)?.length
      ? (roleDoc!.permissionStrings as string[])
      : DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  if (perms.includes('*') || perms.includes(permission)) return true;

  // Also check module:action matrix saved by Super Admin UI
  const [mod, act] = permission.split(':');
  const matrix = roleDoc?.permissions as Record<string, string[]> | undefined;
  if (matrix && mod && act) {
    const mappedAct = act === 'read' ? 'view' : act === 'write' ? 'edit' : act;
    if ((matrix[mod] ?? []).includes(mappedAct)) return true;
  }

  return false;
}

export function requireAnyPermission(permissions: string[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('UNAUTHENTICATED', 'Authentication required', 401));
    }
    for (const perm of permissions) {
      if (await checkRoleHasPermission(req.user.role, perm)) {
        return next();
      }
    }
    return next(
      new AppError(
        'FORBIDDEN',
        `Role '${req.user.role}' lacks required permissions (${permissions.join(' or ')})`,
        403,
      ),
    );
  };
}

export function requirePermission(permission: string) {
  return requireAnyPermission([permission]);
}
