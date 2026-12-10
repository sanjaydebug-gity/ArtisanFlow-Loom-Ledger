import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Boxes,
  CalendarCheck2,
  ClipboardCheck,
  Coins,
  Factory,
  FileBarChart2,
  Globe2,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  MoreHorizontal,
  PackageSearch,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Truck,
  Users,
  UserCheck,
  WifiOff,
  Wrench,
  X,
  AlertTriangle,
  GraduationCap,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Cluster } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { hasPermission, ROLE_META, type ModuleKey } from '@/lib/permissions';
import { SUPPORTED_LOCALES, type LocaleCode } from '@/i18n/locales';
import { CraftEmblem, Button, Modal } from '@/design-system';
import { CommandPalette } from './CommandPalette';
import { SessionGuard } from './SessionGuard';
import { syncOfflineQueueNow } from '@/offline/syncEngine';

interface NavItem {
  key: string;
  labelKey: string;
  to: string;
  icon: ReactNode;
  module: ModuleKey;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', labelKey: 'nav.dashboard', to: '/app/dashboard', icon: <LayoutDashboard className="h-4 w-4" />, module: 'dashboards' },
  { key: 'clusters', labelKey: 'nav.clusters', to: '/app/clusters', icon: <MapPin className="h-4 w-4" />, module: 'clusters' },
  { key: 'members', labelKey: 'nav.members', to: '/app/members', icon: <Users className="h-4 w-4" />, module: 'members' },
  { key: 'crm', labelKey: 'nav.crm', to: '/app/crm/customers', icon: <UserCheck className="h-4 w-4" />, module: 'crm' },
  { key: 'catalog', labelKey: 'nav.catalog', to: '/app/catalog', icon: <PackageSearch className="h-4 w-4" />, module: 'catalog' },
  { key: 'sales', labelKey: 'nav.sales', to: '/app/sales/orders', icon: <ShoppingBag className="h-4 w-4" />, module: 'sales' },
  { key: 'procurement', labelKey: 'nav.procurement', to: '/app/procurement/orders', icon: <Wrench className="h-4 w-4" />, module: 'procurement' },
  { key: 'inventory', labelKey: 'nav.inventory', to: '/app/inventory', icon: <Boxes className="h-4 w-4" />, module: 'inventory' },
  { key: 'production', labelKey: 'nav.production', to: '/app/production/board', icon: <Factory className="h-4 w-4" />, module: 'production' },
  { key: 'quality', labelKey: 'nav.quality', to: '/app/quality/inspections', icon: <ClipboardCheck className="h-4 w-4" />, module: 'quality' },
  { key: 'attendance', labelKey: 'nav.attendance', to: '/app/attendance/live', icon: <CalendarCheck2 className="h-4 w-4" />, module: 'attendance' },
  { key: 'worklogs', labelKey: 'nav.worklogs', to: '/app/worklogs', icon: <Coins className="h-4 w-4" />, module: 'worklogs' },
  { key: 'payroll', labelKey: 'nav.payroll', to: '/app/payroll/periods', icon: <IndianRupee className="h-4 w-4" />, module: 'payroll' },
  { key: 'finance', labelKey: 'nav.finance', to: '/app/finance/cash-book', icon: <FileBarChart2 className="h-4 w-4" />, module: 'finance' },
  { key: 'ai', labelKey: 'nav.ai', to: '/app/ai/forecast', icon: <Sparkles className="h-4 w-4" />, module: 'ai' },
  { key: 'marketplace', labelKey: 'nav.marketplace', to: '/app/marketplace/channels', icon: <Store className="h-4 w-4" />, module: 'marketplace' },
  { key: 'logistics', labelKey: 'nav.logistics', to: '/app/logistics/dispatch', icon: <Truck className="h-4 w-4" />, module: 'logistics' },
  { key: 'training', labelKey: 'nav.training', to: '/app/training/courses', icon: <GraduationCap className="h-4 w-4" />, module: 'training' },
  { key: 'reports', labelKey: 'nav.reports', to: '/app/reports/library', icon: <FileBarChart2 className="h-4 w-4" />, module: 'reports' },
  { key: 'notifications', labelKey: 'nav.notifications', to: '/app/notifications', icon: <Bell className="h-4 w-4" />, module: 'notifications' },
  { key: 'settings', labelKey: 'nav.settings', to: '/app/settings/org', icon: <Settings className="h-4 w-4" />, module: 'settings' },
  { key: 'support', labelKey: 'nav.support', to: '/app/support/help', icon: <HelpCircle className="h-4 w-4" />, module: 'support' },
];

export function AppShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, impersonation, stopImpersonation, clearSession } = useAuthStore();
  const {
    theme,
    setTheme,
    locale,
    setLocale,
    sidebarCollapsed,
    toggleSidebar,
    activeClusterId,
    setActiveClusterId,
    setCommandPaletteOpen,
  } = useUiStore();
  const { isOnline, isSyncing, pendingCount, conflicts } = useOfflineStore();

  const { data: clusters = [] } = useQuery({
    queryKey: ['clusters'],
    queryFn: () => apiRequest<Cluster[]>('/clusters'),
    enabled: Boolean(user),
  });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) =>
    hasPermission(user?.role, item.module, 'view', user?.customPermissions),
  );
  const mobilePrimaryTabs = visibleNav.slice(0, 4);

  return (
    <div className="min-h-screen bg-loom-weave text-ink flex flex-col">
      <CommandPalette />
      <SessionGuard />

      {/* Super Admin Impersonation Banner */}
      {impersonation && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-2 border-b-2 border-danger bg-danger-soft px-4 py-2 text-xs font-semibold text-danger-foreground"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Support Impersonation Active: Viewing as {impersonation.targetUser.name} (
              {ROLE_META[impersonation.targetUser.role].label})
            </span>
          </div>
          <Button size="sm" variant="danger" onClick={stopImpersonation}>
            Exit Impersonation
          </Button>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="no-print flex items-center justify-between gap-3 border-b border-warning/40 bg-warning-soft px-4 py-2 text-xs font-medium text-warning-foreground"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('app.offlineBanner')}</span>
          </div>
          {pendingCount > 0 && (
            <span className="rounded-pill bg-surface px-2.5 py-0.5 font-semibold text-ink">
              {t('app.syncPending', { count: pendingCount })}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Persistent Sidebar (1280px+) */}
        <aside
          aria-label="Primary sidebar"
          className={`no-print hidden xl:flex flex-col border-r border-border bg-surface transition-all duration-ui shrink-0 ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-border px-4">
            <Link to="/app/dashboard" className="group flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-secondary/14 text-secondary ring-1 ring-secondary/25 transition-transform group-hover:scale-105">
                <CraftEmblem emblem="loom" size={20} />
              </div>
              {!sidebarCollapsed && (
                <div className="truncate">
                  <div className="font-display text-base font-bold leading-tight text-ink">
                    {t('app.name')}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate">{t('app.tagline')}</div>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-input p-1.5 text-ink-muted hover:bg-surface-alt hover:text-ink"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {visibleNav.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                title={sidebarCollapsed ? t(item.labelKey) : undefined}
                className={({ isActive }) =>
                  `af-press flex items-center gap-3 rounded-input px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-secondary text-secondary-foreground shadow-sm'
                      : 'text-ink-muted hover:bg-surface-alt hover:text-ink'
                  }`
                }
              >
                <span className="shrink-0">{item.icon}</span>
                {!sidebarCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-border p-3 space-y-2">
            <Link
              to="/field"
              className="flex items-center justify-center gap-2 rounded-input border border-secondary/35 bg-secondary/10 px-3 py-2 text-xs font-semibold text-secondary hover:bg-secondary/20"
            >
              <CraftEmblem emblem="spinningWheel" size={16} />
              {!sidebarCollapsed && <span>{t('nav.fieldMode')}</span>}
            </Link>
          </div>
        </aside>

        {/* Tablet & Mobile Overlay Drawer */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex xl:hidden bg-black/45"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <aside
              className="w-72 max-w-[85vw] bg-surface h-full border-r border-border flex flex-col shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <span className="font-display text-lg font-bold text-ink">{t('app.name')}</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-input p-2 text-ink-muted hover:bg-surface-alt"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {visibleNav.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-input px-3 py-3 text-sm font-medium ${
                        isActive
                          ? 'bg-secondary text-secondary-foreground'
                          : 'text-ink-muted hover:bg-surface-alt hover:text-ink'
                      }`
                    }
                  >
                    {item.icon}
                    <span>{t(item.labelKey)}</span>
                  </NavLink>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main column */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-input border border-border bg-surface text-ink xl:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Cluster Switcher */}
              <select
                aria-label="Active cluster switcher"
                value={activeClusterId}
                onChange={(e) => setActiveClusterId(e.target.value)}
                className="min-h-[38px] max-w-[200px] sm:max-w-[250px] rounded-input border border-border bg-surface-alt px-2.5 text-xs sm:text-sm font-medium text-ink"
              >
                <option value="ALL">
                  {t('common.allClusters')} ({clusters.length || 3})
                </option>
                {clusters.length > 0 ? (
                  clusters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="CL-01">Kanchipuram Handloom Collective</option>
                    <option value="CL-02">Molela Terracotta Guild</option>
                    <option value="CL-03">Channapatna Craft Artisans</option>
                  </>
                )}
              </select>

              {/* Global Search Button (Ctrl+K) */}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="hidden md:inline-flex items-center gap-2 rounded-input border border-border bg-canvas px-3 py-1.5 text-xs text-ink-muted hover:border-primary/40 hover:text-ink"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('app.searchPlaceholder')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Sync / Offline badge */}
              {(pendingCount > 0 || conflicts.length > 0) && (
                <button
                  type="button"
                  onClick={() => void syncOfflineQueueNow()}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-warning/40 bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning-foreground"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span className="tabular-nums">{pendingCount}</span>
                </button>
              )}

              {/* Language Switcher */}
              <label className="inline-flex items-center gap-1 rounded-input border border-border bg-surface px-2 py-1.5 text-xs">
                <Globe2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <select
                  aria-label="Language switcher"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as LocaleCode)}
                  className="bg-transparent text-xs font-medium text-ink outline-none"
                >
                  {SUPPORTED_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.nativeName}
                    </option>
                  ))}
                </select>
              </label>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-input border border-border bg-surface text-ink hover:bg-surface-alt"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>

              {/* Notifications Bell */}
              <Link
                to="/app/notifications"
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-input border border-border bg-surface text-ink hover:bg-surface-alt"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-secondary" />
              </Link>

              {/* Profile & Logout */}
              <div className="hidden sm:flex items-center gap-2 rounded-pill border border-border bg-surface-alt px-2.5 py-1">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {user?.name?.slice(0, 2).toUpperCase() ?? 'AF'}
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-semibold text-ink max-w-[110px] truncate">
                    {user?.name ?? 'User'}
                  </div>
                  <div className="text-[10px] text-ink-muted">
                    {user ? ROLE_META[user.role].label : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearSession();
                    navigate('/login');
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className="ml-1 rounded p-1 text-ink-muted hover:bg-surface hover:text-danger"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-4 pb-24 sm:p-6 md:pb-8 max-w-[1600px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-border bg-surface/95 px-1 py-1.5 backdrop-blur"
      >
        {mobilePrimaryTabs.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) =>
              `flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-input px-1 text-[11px] font-medium ${
                isActive ? 'text-primary font-semibold' : 'text-ink-muted'
              }`
            }
          >
            {item.icon}
            <span className="truncate max-w-[68px]">{t(item.labelKey)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreSheetOpen(true)}
          className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-input px-1 text-[11px] font-medium text-ink-muted"
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      <Modal
        open={moreSheetOpen}
        onClose={() => setMoreSheetOpen(false)}
        title="All Modules"
        size="md"
      >
        <div className="grid grid-cols-2 gap-2">
          {visibleNav.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              onClick={() => setMoreSheetOpen(false)}
              className="flex items-center gap-2.5 rounded-card border border-border bg-surface-alt/50 p-3 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              <span className="text-primary">{item.icon}</span>
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          ))}
        </div>
      </Modal>
    </div>
  );
}
