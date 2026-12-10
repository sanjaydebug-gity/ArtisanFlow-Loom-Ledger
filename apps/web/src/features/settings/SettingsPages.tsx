import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Flag, Lock, Palette, Shield, Users } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AuditLogEntry, UserAccount } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import {
  ROLE_META,
  type ModuleKey,
  type PermissionAction,
  type RoleId,
  type RolePermissionMatrix,
} from '@/lib/permissions';
import { SUPPORTED_LOCALES, type LocaleCode } from '@/i18n/locales';
import {
  Button,
  Card,
  CardHeader,
  DateDisplay,
  Input,
  PageHeader,
  Select,
  StatusChip,
  toastSuccess,
} from '@/design-system';

const MATRIX_MODULES: ModuleKey[] = [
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
  'reports',
  'settings',
];
const MATRIX_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'delete', 'export'];

export function SettingsOrgPage() {
  const {
    theme,
    setTheme,
    contrast,
    setContrast,
    textScale,
    setTextScale,
    locale,
    setLocale,
    numberGrouping,
    setNumberGrouping,
    lowDataMode,
    setLowDataMode,
  } = useUiStore();

  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: () => apiRequest<Record<string, boolean>>('/feature-flags'),
  });
  const queryClient = useQueryClient();
  const toggleFlag = useMutation({
    mutationFn: (updates: Record<string, boolean>) =>
      apiRequest<Record<string, boolean>>('/feature-flags', { method: 'PUT', body: updates }),
    onSuccess: () => {
      toastSuccess('Feature flag updated');
      void queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings, Accessibility & Administration"
        subtitle="Organization GST details, localization, theme/high-contrast/large-text accessibility, and feature rollouts."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Settings' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/settings/roles">
              <Button variant="outline" icon={<Shield className="h-4 w-4" />}>
                RBAC Permission Matrix
              </Button>
            </Link>
            <Link to="/app/settings/audit">
              <Button variant="outline" icon={<Lock className="h-4 w-4" />}>
                Audit Log
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <CardHeader title="Theme & Accessibility (WCAG AA/AAA)" icon={<Palette className="h-5 w-5" />} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Color Theme" value={theme} onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}>
              <option value="light">Loom &amp; Ledger Light</option>
              <option value="dark">Deep Indigo Charcoal Dark</option>
            </Select>
            <Select
              label="Contrast Mode"
              value={contrast}
              onChange={(e) => setContrast(e.target.value as 'normal' | 'high')}
            >
              <option value="normal">Standard Warm Contrast</option>
              <option value="high">High Contrast (Sunlight / Low Vision)</option>
            </Select>
            <Select
              label="Text Size"
              value={textScale}
              onChange={(e) => setTextScale(e.target.value as 'normal' | 'large')}
            >
              <option value="normal">Default (16px base)</option>
              <option value="large">Large Text (+19%)</option>
            </Select>
            <Select
              label="Number Grouping"
              value={numberGrouping}
              onChange={(e) => setNumberGrouping(e.target.value as 'indian' | 'international')}
            >
              <option value="indian">Indian (₹1,24,500.00)</option>
              <option value="international">International (₹124,500.00)</option>
            </Select>
          </div>

          <Select
            label="Language & Script"
            value={locale}
            onChange={(e) => setLocale(e.target.value as LocaleCode)}
          >
            {SUPPORTED_LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.englishName}) {l.dir === 'rtl' ? '— RTL' : ''}
              </option>
            ))}
          </Select>

          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={lowDataMode}
              onChange={(e) => setLowDataMode(e.target.checked)}
            />
            <span>Low-Data Village Mode (compress photos &lt; 300 KB, text-first lists)</span>
          </label>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Organization & GST Profile" />
          <Input label="Federation / Producer Company Name" defaultValue="ArtisanFlow Producer Federation" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Primary GSTIN" defaultValue="33AAACA1234F1Z5" />
            <Input label="Fiscal Year" defaultValue="Apr 2026 – Mar 2027" />
          </div>
          <Button onClick={() => toastSuccess('Organization settings saved')}>Save Org Profile</Button>

          <div className="border-t border-border pt-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <Flag className="h-4 w-4 text-primary" />
              <span>Super Admin Feature Flags</span>
            </div>
            {Object.entries(flagsQuery.data ?? {}).map(([flag, enabled]) => (
              <label key={flag} className="flex items-center justify-between text-xs rounded bg-surface-alt px-3 py-2 cursor-pointer">
                <span className="font-mono font-medium text-ink">{flag}</span>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleFlag.mutate({ [flag]: !enabled })}
                />
              </label>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function RbacPermissionMatrixPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, startImpersonation } = useAuthStore();
  const [selectedRole, setSelectedRole] = useState<RoleId>('sales_manager');

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: () =>
      apiRequest<Array<{ id: RoleId; label: string; description: string; permissions: RolePermissionMatrix }>>('/roles'),
  });
  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => apiRequest<UserAccount[]>('/users'),
  });

  const activeRoleObj = (rolesQuery.data ?? []).find((r) => r.id === selectedRole);

  const saveMatrix = useMutation({
    mutationFn: (permissions: RolePermissionMatrix) =>
      apiRequest(`/roles/${selectedRole}`, { method: 'PATCH', body: { permissions } }),
    onSuccess: () => {
      toastSuccess(`Permissions updated for ${ROLE_META[selectedRole].label}`);
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  const togglePerm = (mod: ModuleKey, action: PermissionAction) => {
    if (!activeRoleObj) return;
    const current = activeRoleObj.permissions[mod] ?? [];
    const next = current.includes(action)
      ? current.filter((a) => a !== action)
      : [...current, action];
    saveMatrix.mutate({
      ...activeRoleObj.permissions,
      [mod]: next,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="RBAC Permission Matrix & User Impersonation"
        subtitle="Configure view, create, edit, approve, delete, and export permissions across all 10 roles."
        breadcrumbs={[
          { label: 'Settings', to: '/app/settings/org' },
          { label: 'RBAC Matrix' },
        ]}
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Select
            label="Select Role to Edit"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as RoleId)}
            className="w-72"
          >
            {(Object.keys(ROLE_META) as RoleId[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_META[r].label}
              </option>
            ))}
          </Select>
          <StatusChip tone="info" label="Changes apply immediately in mock session" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-alt border-b border-border uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2.5">Module</th>
                {MATRIX_ACTIONS.map((a) => (
                  <th key={a} className="px-3 py-2.5 text-center">
                    {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {MATRIX_MODULES.map((mod) => {
                const perms = activeRoleObj?.permissions[mod] ?? [];
                return (
                  <tr key={mod} className="hover:bg-surface-alt/50">
                    <td className="px-3 py-2 font-semibold capitalize text-ink">{mod}</td>
                    {MATRIX_ACTIONS.map((act) => (
                      <td key={act} className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${selectedRole} ${mod} ${act}`}
                          checked={perms.includes(act)}
                          onChange={() => togglePerm(mod, act)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Users & Super Admin Support Impersonation"
          subtitle="Impersonate any user to troubleshoot permissions (shows a red top banner)."
          icon={<Users className="h-5 w-5" />}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(usersQuery.data ?? []).map((u) => (
            <div key={u.id} className="flex items-center justify-between rounded-card bg-surface-alt p-3 text-sm">
              <div>
                <div className="font-semibold text-ink">{u.name}</div>
                <div className="text-xs text-ink-muted">
                  {ROLE_META[u.role].label} • {u.email}
                </div>
              </div>
              {user?.role === 'super_admin' && u.id !== user.id && (
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Eye className="h-3.5 w-3.5" />}
                  onClick={() => {
                    startImpersonation({
                      id: u.id,
                      name: u.name,
                      email: u.email,
                      mobile: u.mobile,
                      role: u.role,
                      clusterIds: u.clusterIds,
                      twoFactorEnabled: u.twoFactorEnabled,
                      preferredLocale: 'en',
                    });
                    navigate(ROLE_META[u.role].homePath);
                  }}
                >
                  Impersonate
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AuditLogPage() {
  const { data } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiRequest<AuditLogEntry[]>('/audit-logs'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Log"
        subtitle="Tracks payment approvals, quality certifications, rate revisions, and masked-field reveals."
        breadcrumbs={[
          { label: 'Settings', to: '/app/settings/org' },
          { label: 'Audit Log' },
        ]}
      />
      <Card padding="none" className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-alt border-b border-border text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Device / IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(data ?? []).map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-3 text-xs"><DateDisplay value={log.timestamp} mode="datetime" /></td>
                <td className="px-4 py-3 font-medium">{log.actorName} ({log.actorRole})</td>
                <td className="px-4 py-3 font-mono text-xs text-primary">{log.action}</td>
                <td className="px-4 py-3 text-xs">{log.entity} #{log.entityId}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">{log.device} • {log.ipMasked}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
