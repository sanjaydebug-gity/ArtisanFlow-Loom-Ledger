import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { ROLE_META, type ModuleKey, type PermissionAction } from '@/lib/permissions';
import { PermissionGuard } from '@/design-system';

export function RequireAuth() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <Outlet />;
}

export function RequireModule({
  module,
  action = 'view',
  children,
}: {
  module: ModuleKey;
  action?: PermissionAction;
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard module={module} action={action} showForbiddenPage>
      {children}
    </PermissionGuard>
  );
}

export function RoleHomeRedirect() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/welcome" replace />;
  return <Navigate to={ROLE_META[user.role]?.homePath ?? '/app/dashboard'} replace />;
}
