import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  ClipboardPlus,
  Globe2,
  Home,
  IndianRupee,
  LogOut,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { SUPPORTED_LOCALES, type LocaleCode } from '@/i18n/locales';
import { syncOfflineQueueNow } from '@/offline/syncEngine';
import { CraftEmblem } from '@/design-system';

export function FieldShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();
  const { locale, setLocale } = useUiStore();
  const { isOnline, isSyncing, pendingCount } = useOfflineStore();

  return (
    <div className="min-h-screen bg-loom-weave text-ink flex flex-col">
      {/* Compact high-contrast field header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3 shadow-sm">
        <Link to="/field" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-card bg-primary text-primary-foreground">
            <CraftEmblem emblem="spinningWheel" size={22} />
          </div>
          <div>
            <div className="font-display text-base font-bold text-ink leading-tight">
              {t('app.name')} Field
            </div>
            <div className="text-xs text-ink-muted">{user?.name ?? 'Artisan'}</div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void syncOfflineQueueNow()}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold ${
              isOnline
                ? 'border-success/35 bg-success-soft text-success-foreground'
                : 'border-warning/40 bg-warning-soft text-warning-foreground'
            }`}
          >
            {isOnline ? (
              isSyncing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Wifi className="h-4 w-4" />
              )
            ) : (
              <WifiOff className="h-4 w-4" />
            )}
            <span>
              {pendingCount > 0 ? t('app.syncPending', { count: pendingCount }) : isOnline ? 'Online' : 'Offline'}
            </span>
          </button>

          <label className="inline-flex min-h-[40px] items-center gap-1 rounded-input border border-border bg-surface-alt px-2 text-xs">
            <Globe2 className="h-4 w-4 text-ink-muted" />
            <select
              aria-label="Field language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as LocaleCode)}
              className="bg-transparent font-medium text-ink outline-none"
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.nativeName}
                </option>
              ))}
            </select>
          </label>

          {user && user.role !== 'artisan' && (
            <Link
              to="/app/dashboard"
              className="hidden sm:inline-flex min-h-[40px] items-center rounded-input border border-border px-3 text-xs font-semibold text-primary hover:bg-surface-alt"
            >
              Office View
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              clearSession();
              navigate('/login/pin');
            }}
            aria-label="Sign out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-input border border-border text-ink-muted hover:text-danger"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 p-4 pb-28">
        <Outlet />
      </main>

      {/* Large 64px one-handed bottom nav */}
      <nav
        aria-label="Field navigation"
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-border bg-surface shadow-lg"
      >
        <NavLink
          to="/field"
          end
          className={({ isActive }) =>
            `flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold ${
              isActive ? 'bg-primary/10 text-primary' : 'text-ink-muted'
            }`
          }
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/field/check-in"
          className={({ isActive }) =>
            `flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold ${
              isActive ? 'bg-primary/10 text-primary' : 'text-ink-muted'
            }`
          }
        >
          <Camera className="h-5 w-5" />
          <span>Check In</span>
        </NavLink>
        <NavLink
          to="/field/work-log"
          className={({ isActive }) =>
            `flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold ${
              isActive ? 'bg-primary/10 text-primary' : 'text-ink-muted'
            }`
          }
        >
          <ClipboardPlus className="h-5 w-5" />
          <span>Log Work</span>
        </NavLink>
        <NavLink
          to="/field/earnings"
          className={({ isActive }) =>
            `flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-semibold ${
              isActive ? 'bg-primary/10 text-primary' : 'text-ink-muted'
            }`
          }
        >
          <IndianRupee className="h-5 w-5" />
          <span>Earnings</span>
        </NavLink>
      </nav>
    </div>
  );
}
