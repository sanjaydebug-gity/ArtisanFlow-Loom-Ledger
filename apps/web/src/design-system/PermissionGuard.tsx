import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { hasPermission, type ModuleKey, type PermissionAction } from '@/lib/permissions';
import { Button } from './Button';

export function PermissionGuard({
  module,
  action = 'view',
  fallback = null,
  showForbiddenPage = false,
  children,
}: {
  module: ModuleKey;
  action?: PermissionAction;
  fallback?: ReactNode;
  showForbiddenPage?: boolean;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const allowed = hasPermission(user?.role, module, action, user?.customPermissions);

  if (allowed) return <>{children}</>;

  if (showForbiddenPage) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-card border border-border bg-surface p-8 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft text-danger">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-ink">
          403 — You don&apos;t have access to this area
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your current role ({user?.role ?? 'guest'}) does not include{' '}
          <span className="font-semibold text-ink">{action}</span> access for{' '}
          <span className="font-semibold text-ink">{module}</span>. Contact your Cluster Head or
          Super Admin to request permissions.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/app/dashboard">
            <Button variant="primary">Go to Dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{fallback}</>;
}
