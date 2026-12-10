import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppShell } from './AppShell';
import { FieldShell } from './FieldShell';
import { BuyerShell } from './BuyerShell';
import { RequireAuth, RequireModule, RoleHomeRedirect } from './RouteGuards';
import { SkeletonCardGrid } from '@/design-system';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lazyLoad = <T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) => {
  const Comp = lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as React.ComponentType<Record<string, never>> };
  });
  return (
    <Suspense fallback={<SkeletonCardGrid count={4} />}>
      <Comp />
    </Suspense>
  );
};

export const router = createBrowserRouter([
  { path: '/', element: <RoleHomeRedirect /> },
  { path: '/welcome', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'SplashLanguagePage') },
  { path: '/login', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'LoginPage') },
  { path: '/login/otp', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'LoginPage') },
  { path: '/login/pin', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'LoginPage') },
  { path: '/auth/2fa', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'TwoFactorPage') },
  { path: '/forgot-password', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'ForgotPasswordPage') },
  { path: '/reset-password', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'ResetPasswordPage') },
  { path: '/account-locked', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'AccountLockedPage') },
  { path: '/session-expired', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'SessionExpiredPage') },
  { path: '/accept-invite', element: lazyLoad(() => import('@/features/auth/AuthPages'), 'AcceptInvitePage') },
  { path: '/register-cluster', element: lazyLoad(() => import('@/features/auth/ClusterOnboardingPages'), 'ClusterRegisterWizardPage') },
  { path: '/register-cluster/status', element: lazyLoad(() => import('@/features/auth/ClusterOnboardingPages'), 'ClusterRegistrationStatusPage') },

  // Public QR Traceability
  { path: '/trace/:code', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'PublicTraceabilityPage') },
  { path: '/storefront/:clusterId', element: <Navigate to="/portal/catalog" replace /> },

  // Public / Buyer Portal
  {
    path: '/portal',
    element: <BuyerShell />,
    children: [
      { index: true, element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerHomePage') },
      { path: 'catalog', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerCatalogPage') },
      { path: 'product/:slug', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerProductDetailPage') },
      { path: 'cart', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerCartCheckoutPage') },
      { path: 'checkout', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerCartCheckoutPage') },
      { path: 'orders', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerOrdersPage') },
      { path: 'orders/:id', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerOrdersPage') },
      { path: 'invoices', element: lazyLoad(() => import('@/buyer-portal/BuyerPortalPages'), 'BuyerOrdersPage') },
      {
        path: 'wishlist',
        element: (
          <Suspense fallback={<SkeletonCardGrid count={2} />}>
            {(() => {
              const C = lazy(async () => {
                const mod = await import('@/buyer-portal/BuyerPortalPages');
                return { default: () => <mod.BuyerRfqAndWishlistPage mode="wishlist" /> };
              });
              return <C />;
            })()}
          </Suspense>
        ),
      },
      {
        path: 'rfq',
        element: (
          <Suspense fallback={<SkeletonCardGrid count={2} />}>
            {(() => {
              const C = lazy(async () => {
                const mod = await import('@/buyer-portal/BuyerPortalPages');
                return { default: () => <mod.BuyerRfqAndWishlistPage mode="rfq" /> };
              });
              return <C />;
            })()}
          </Suspense>
        ),
      },
    ],
  },

  // Field Mode (Artisans & Supervisors)
  {
    path: '/field',
    element: <RequireAuth />,
    children: [
      {
        element: <FieldShell />,
        children: [
          { index: true, element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldHomePage') },
          { path: 'check-in', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldCheckInPage') },
          { path: 'qr-scan', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldQrScanPage') },
          { path: 'work-log', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldWorkLogPage') },
          { path: 'voice', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldVoiceLogPage') },
          { path: 'earnings', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldEarningsPage') },
          { path: 'advances', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldEarningsPage') },
          {
            path: 'leave',
            element: (
              <Suspense fallback={<SkeletonCardGrid count={1} />}>
                {(() => {
                  const C = lazy(async () => {
                    const mod = await import('@/field-mode/FieldPages');
                    return { default: () => <mod.FieldLeaveAndGrievancePage mode="leave" /> };
                  });
                  return <C />;
                })()}
              </Suspense>
            ),
          },
          {
            path: 'grievance',
            element: (
              <Suspense fallback={<SkeletonCardGrid count={1} />}>
                {(() => {
                  const C = lazy(async () => {
                    const mod = await import('@/field-mode/FieldPages');
                    return { default: () => <mod.FieldLeaveAndGrievancePage mode="grievance" /> };
                  });
                  return <C />;
                })()}
              </Suspense>
            ),
          },
          { path: 'sync', element: lazyLoad(() => import('@/field-mode/FieldPages'), 'FieldSyncCenterPage') },
        ],
      },
    ],
  },

  // Main ERP App
  {
    path: '/app',
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/app/dashboard" replace /> },
          {
            path: 'dashboard',
            element: (
              <RequireModule module="dashboards">
                {lazyLoad(() => import('@/features/dashboards/DashboardPage'), 'DashboardPage')}
              </RequireModule>
            ),
          },

          // Clusters & Villages
          {
            path: 'clusters',
            element: (
              <RequireModule module="clusters">
                {lazyLoad(() => import('@/features/clusters/ClustersPages'), 'ClustersPage')}
              </RequireModule>
            ),
          },
          {
            path: 'clusters/:id',
            element: (
              <RequireModule module="clusters">
                {lazyLoad(() => import('@/features/clusters/ClustersPages'), 'ClusterDetailPage')}
              </RequireModule>
            ),
          },
          {
            path: 'villages',
            element: (
              <RequireModule module="clusters">
                {lazyLoad(() => import('@/features/clusters/ClustersPages'), 'VillagesPage')}
              </RequireModule>
            ),
          },

          // Members
          {
            path: 'members',
            element: (
              <RequireModule module="members">
                {lazyLoad(() => import('@/features/members/MembersPages'), 'MembersListPage')}
              </RequireModule>
            ),
          },
          {
            path: 'members/new',
            element: (
              <RequireModule module="members" action="create">
                {lazyLoad(() => import('@/features/members/MembersPages'), 'AddMemberWizardPage')}
              </RequireModule>
            ),
          },
          {
            path: 'members/skills',
            element: (
              <RequireModule module="members">
                {lazyLoad(() => import('@/features/members/MembersPages'), 'SkillMatrixPage')}
              </RequireModule>
            ),
          },
          {
            path: 'members/:id',
            element: (
              <RequireModule module="members">
                {lazyLoad(() => import('@/features/members/MembersPages'), 'MemberProfilePage')}
              </RequireModule>
            ),
          },
          {
            path: 'members/:id/id-card',
            element: (
              <RequireModule module="members">
                {lazyLoad(() => import('@/features/members/MembersPages'), 'MemberIdCardPage')}
              </RequireModule>
            ),
          },

          // CRM
          {
            path: 'crm/customers',
            element: (
              <RequireModule module="crm">
                {lazyLoad(() => import('@/features/crm/CrmPages'), 'CustomersPage')}
              </RequireModule>
            ),
          },
          {
            path: 'crm/leads',
            element: (
              <RequireModule module="crm">
                {lazyLoad(() => import('@/features/crm/CrmPages'), 'LeadPipelinePage')}
              </RequireModule>
            ),
          },

          // Catalog
          {
            path: 'catalog',
            element: (
              <RequireModule module="catalog">
                {lazyLoad(() => import('@/features/catalog/CatalogPages'), 'CatalogListPage')}
              </RequireModule>
            ),
          },
          {
            path: 'catalog/new',
            element: (
              <RequireModule module="catalog" action="create">
                {lazyLoad(() => import('@/features/catalog/CatalogPages'), 'CreateProductPage')}
              </RequireModule>
            ),
          },
          {
            path: 'catalog/:id',
            element: (
              <RequireModule module="catalog">
                {lazyLoad(() => import('@/features/catalog/CatalogPages'), 'ProductDetailPage')}
              </RequireModule>
            ),
          },

          // Sales
          {
            path: 'sales/orders',
            element: (
              <RequireModule module="sales">
                {lazyLoad(() => import('@/features/sales/SalesPages'), 'OrdersListPage')}
              </RequireModule>
            ),
          },
          {
            path: 'sales/orders/new',
            element: (
              <RequireModule module="sales" action="create">
                {lazyLoad(() => import('@/features/sales/SalesPages'), 'CreateOrderPage')}
              </RequireModule>
            ),
          },
          {
            path: 'sales/orders/:id',
            element: (
              <RequireModule module="sales">
                {lazyLoad(() => import('@/features/sales/SalesPages'), 'OrderDetailPage')}
              </RequireModule>
            ),
          },
          {
            path: 'sales/quotations',
            element: (
              <RequireModule module="sales">
                {lazyLoad(() => import('@/features/sales/SalesPages'), 'QuotationsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'sales/invoices',
            element: (
              <RequireModule module="sales">
                {lazyLoad(() => import('@/features/sales/SalesPages'), 'InvoicesPage')}
              </RequireModule>
            ),
          },

          // Procurement & Inventory
          {
            path: 'procurement/orders',
            element: (
              <RequireModule module="procurement">
                {lazyLoad(() => import('@/features/procurement/ProcurementPages'), 'PurchaseOrdersPage')}
              </RequireModule>
            ),
          },
          {
            path: 'procurement/suppliers',
            element: (
              <RequireModule module="procurement">
                {lazyLoad(() => import('@/features/procurement/ProcurementPages'), 'SuppliersPage')}
              </RequireModule>
            ),
          },
          {
            path: 'procurement/suggestions',
            element: (
              <RequireModule module="procurement">
                {lazyLoad(() => import('@/features/procurement/ProcurementPages'), 'ProcurementSuggestionsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'inventory',
            element: (
              <RequireModule module="inventory">
                {lazyLoad(() => import('@/features/inventory/InventoryPages'), 'InventoryOverviewPage')}
              </RequireModule>
            ),
          },
          {
            path: 'inventory/warehouses',
            element: (
              <RequireModule module="inventory">
                {lazyLoad(() => import('@/features/inventory/InventoryPages'), 'WarehouseBinMapPage')}
              </RequireModule>
            ),
          },
          {
            path: 'inventory/cycle-counts',
            element: (
              <RequireModule module="inventory">
                {lazyLoad(() => import('@/features/inventory/InventoryPages'), 'CycleCountPage')}
              </RequireModule>
            ),
          },

          // Production
          {
            path: 'production/board',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'ProductionBoardPage')}
              </RequireModule>
            ),
          },
          {
            path: 'production/work-orders',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'WorkOrdersListPage')}
              </RequireModule>
            ),
          },
          {
            path: 'production/work-orders/:id',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'WorkOrderDetailPage')}
              </RequireModule>
            ),
          },
          {
            path: 'production/gantt',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'ProductionGanttPage')}
              </RequireModule>
            ),
          },
          {
            path: 'production/capacity',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'CapacityPlannerPage')}
              </RequireModule>
            ),
          },
          {
            path: 'production/kiln',
            element: (
              <RequireModule module="production">
                {lazyLoad(() => import('@/features/production/ProductionPages'), 'KilnAndDyeLogsPage')}
              </RequireModule>
            ),
          },

          // Quality
          {
            path: 'quality/inspections',
            element: (
              <RequireModule module="quality">
                {lazyLoad(() => import('@/features/quality/QualityPages'), 'QualityInspectionsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'quality/analytics',
            element: (
              <RequireModule module="quality">
                {lazyLoad(() => import('@/features/quality/QualityPages'), 'QualityAnalyticsPage')}
              </RequireModule>
            ),
          },

          // Attendance & Work Logs
          {
            path: 'attendance/live',
            element: (
              <RequireModule module="attendance">
                {lazyLoad(() => import('@/features/attendance/AttendancePages'), 'AttendanceLivePage')}
              </RequireModule>
            ),
          },
          {
            path: 'attendance/heatmap',
            element: (
              <RequireModule module="attendance">
                {lazyLoad(() => import('@/features/attendance/AttendancePages'), 'AttendanceHeatmapPage')}
              </RequireModule>
            ),
          },
          {
            path: 'attendance/anomalies',
            element: (
              <RequireModule module="attendance">
                {lazyLoad(() => import('@/features/attendance/AttendancePages'), 'AttendanceAnomaliesPage')}
              </RequireModule>
            ),
          },
          {
            path: 'worklogs',
            element: (
              <RequireModule module="worklogs">
                {lazyLoad(() => import('@/features/worklogs/WorkLogsPages'), 'WorkLogsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'worklogs/piece-rates',
            element: (
              <RequireModule module="worklogs">
                {lazyLoad(() => import('@/features/worklogs/WorkLogsPages'), 'PieceRateCatalogPage')}
              </RequireModule>
            ),
          },

          // Payroll & Finance
          {
            path: 'payroll/periods',
            element: (
              <RequireModule module="payroll">
                {lazyLoad(() => import('@/features/payroll/PayrollPages'), 'PayPeriodsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'payroll/preview/:periodId',
            element: (
              <RequireModule module="payroll">
                {lazyLoad(() => import('@/features/payroll/PayrollPages'), 'PayrollPreviewPage')}
              </RequireModule>
            ),
          },
          {
            path: 'payroll/runs',
            element: (
              <RequireModule module="payroll">
                {lazyLoad(() => import('@/features/payroll/PayrollPages'), 'PaymentRunsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'payroll/advances',
            element: (
              <RequireModule module="payroll">
                {lazyLoad(() => import('@/features/payroll/PayrollPages'), 'AdvancesAndWelfarePage')}
              </RequireModule>
            ),
          },
          {
            path: 'finance/cash-book',
            element: (
              <RequireModule module="finance">
                {lazyLoad(() => import('@/features/finance/FinancePages'), 'FinanceOverviewPage')}
              </RequireModule>
            ),
          },

          // AI, Marketplace, Logistics, Training, Reports, Notifications, Settings, Support
          {
            path: 'ai/forecast',
            element: (
              <RequireModule module="ai">
                {lazyLoad(() => import('@/features/ai/AiPages'), 'AiCenterPage')}
              </RequireModule>
            ),
          },
          {
            path: 'marketplace/channels',
            element: (
              <RequireModule module="marketplace">
                {lazyLoad(() => import('@/features/marketplace/MarketplacePages'), 'MarketplaceChannelsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'logistics/dispatch',
            element: (
              <RequireModule module="logistics">
                {lazyLoad(() => import('@/features/logistics/LogisticsPages'), 'LogisticsDispatchPage')}
              </RequireModule>
            ),
          },
          {
            path: 'training/courses',
            element: (
              <RequireModule module="training">
                {lazyLoad(() => import('@/features/training/TrainingPages'), 'TrainingAndCommunityPage')}
              </RequireModule>
            ),
          },
          {
            path: 'reports/library',
            element: (
              <RequireModule module="reports">
                {lazyLoad(() => import('@/features/reports/ReportsPages'), 'ReportsLibraryPage')}
              </RequireModule>
            ),
          },
          {
            path: 'reports/impact',
            element: (
              <RequireModule module="reports">
                {lazyLoad(() => import('@/features/reports/ReportsPages'), 'ImpactDashboardPage')}
              </RequireModule>
            ),
          },
          {
            path: 'notifications',
            element: (
              <RequireModule module="notifications">
                {lazyLoad(() => import('@/features/notifications/NotificationsPages'), 'NotificationsPage')}
              </RequireModule>
            ),
          },
          {
            path: 'settings/org',
            element: (
              <RequireModule module="settings">
                {lazyLoad(() => import('@/features/settings/SettingsPages'), 'SettingsOrgPage')}
              </RequireModule>
            ),
          },
          {
            path: 'settings/roles',
            element: (
              <RequireModule module="settings">
                {lazyLoad(() => import('@/features/settings/SettingsPages'), 'RbacPermissionMatrixPage')}
              </RequireModule>
            ),
          },
          {
            path: 'settings/audit',
            element: (
              <RequireModule module="settings">
                {lazyLoad(() => import('@/features/settings/SettingsPages'), 'AuditLogPage')}
              </RequireModule>
            ),
          },
          {
            path: 'support/help',
            element: (
              <RequireModule module="support">
                {lazyLoad(() => import('@/features/support/SupportPages'), 'SupportHelpPage')}
              </RequireModule>
            ),
          },
        ],
      },
    ],
  },

  // System Pages
  { path: '/403', element: lazyLoad(() => import('@/features/auth/SystemPages'), 'ForbiddenPage') },
  { path: '/500', element: lazyLoad(() => import('@/features/auth/SystemPages'), 'ServerErrorPage') },
  { path: '/offline', element: lazyLoad(() => import('@/features/auth/SystemPages'), 'OfflinePage') },
  { path: '/maintenance', element: lazyLoad(() => import('@/features/auth/SystemPages'), 'MaintenancePage') },
  { path: '*', element: lazyLoad(() => import('@/features/auth/SystemPages'), 'NotFoundPage') },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
