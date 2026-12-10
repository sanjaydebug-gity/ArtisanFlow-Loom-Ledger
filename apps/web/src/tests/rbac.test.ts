import { describe, expect, it } from 'vitest';
import { hasPermission } from '@/lib/permissions';

describe('RBAC Permissions Matrix', () => {
  it('grants Super Admin full permissions across all modules', () => {
    expect(hasPermission('super_admin', 'settings', 'delete')).toBe(true);
    expect(hasPermission('super_admin', 'payroll', 'approve')).toBe(true);
  });

  it('restricts Artisan to own field attendance, worklogs, and view-only payroll', () => {
    expect(hasPermission('artisan', 'attendance', 'create')).toBe(true);
    expect(hasPermission('artisan', 'worklogs', 'create')).toBe(true);
    expect(hasPermission('artisan', 'payroll', 'view')).toBe(true);
    expect(hasPermission('artisan', 'payroll', 'approve')).toBe(false);
    expect(hasPermission('artisan', 'sales', 'create')).toBe(false);
    expect(hasPermission('artisan', 'settings', 'edit')).toBe(false);
  });

  it('enforces read-only access for Government/NGO Auditor', () => {
    expect(hasPermission('auditor', 'reports', 'view')).toBe(true);
    expect(hasPermission('auditor', 'reports', 'export')).toBe(true);
    expect(hasPermission('auditor', 'sales', 'create')).toBe(false);
    expect(hasPermission('auditor', 'payroll', 'approve')).toBe(false);
  });
});
