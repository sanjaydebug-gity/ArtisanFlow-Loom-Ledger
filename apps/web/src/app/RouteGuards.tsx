import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { apiRequest, ApiClientError } from '@/api/client';
import { useAuthStore, type AuthUser } from '@/stores/authStore';
import { ROLE_META, type ModuleKey, type PermissionAction } from '@/lib/permissions';
import { PermissionGuard, SkeletonCardGrid } from '@/design-system';

export function RequireAuth() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionNeedsValidation = useAuthStore((s) => s.sessionNeedsValidation);
  const markSessionValidated = useAuthStore((s) => s.markSessionValidated);
  const clearSession = useAuthStore((s) => s.clearSession);
  const location = useLocation();

  useEffect(() => {
    if (!isAuthenticated || !sessionNeedsValidation || import.meta.env.MODE === 'test') return;
    let cancelled = false;
    void apiRequest<AuthUser>('/auth/me')
      .then((me) => {
        if (!cancelled) markSessionValidated(me);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.status === 401) {
          clearSession();
        } else {
          markSessionValidated();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, sessionNeedsValidation, markSessionValidated, clearSession]);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (sessionNeedsValidation && import.meta.env.MODE !== 'test') {
    return (
      <div className="min-h-screen bg-loom-weave p-6">
        <SkeletonCardGrid count={4} />
      </div>
    );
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
