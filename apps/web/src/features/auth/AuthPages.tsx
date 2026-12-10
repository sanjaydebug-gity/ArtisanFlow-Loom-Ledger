import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
} from 'lucide-react';
import { SUPPORTED_LOCALES, type LocaleCode } from '@/i18n/locales';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore, type AuthUser } from '@/stores/authStore';
import { apiRequest, ApiClientError } from '@/api/client';
import { ROLE_META, type RoleId } from '@/lib/permissions';
import { Button, Card, CraftEmblem, Input, OtpInput, toastError, toastSuccess } from '@/design-system';

export function SplashLanguagePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { locale, setLocale, markLanguageSelected } = useUiStore();

  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl" padding="lg">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-card bg-primary text-primary-foreground shadow-sm">
            <CraftEmblem emblem="loom" size={30} />
          </div>
          <h1 className="font-display text-3xl font-bold text-ink">{t('app.welcomeTitle')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('app.welcomeSubtitle')}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {SUPPORTED_LOCALES.map((loc) => {
            const active = locale === loc.code;
            return (
              <button
                key={loc.code}
                type="button"
                dir={loc.dir}
                onClick={() => setLocale(loc.code as LocaleCode)}
                className={`flex min-h-[68px] flex-col items-center justify-center rounded-card border p-3 text-center transition-all ${
                  active
                    ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                    : 'border-border bg-surface hover:bg-surface-alt'
                }`}
              >
                <span className="text-base font-bold text-ink">{loc.nativeName}</span>
                <span className="text-xs text-ink-muted">
                  {loc.englishName} • {loc.sampleGreeting}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Link to="/portal" className="text-sm font-medium text-secondary hover:underline">
            Browse Public Buyer Storefront →
          </Link>
          <Button
            size="lg"
            onClick={() => {
              markLanguageSelected();
              navigate('/login');
            }}
          >
            {t('app.continue')}
          </Button>
        </div>
      </Card>
    </div>
  );
}

const DEMO_ROLES: Array<{
  role: RoleId;
  email: string;
  label: string;
  subtitle: string;
  accentClass: string;
}> = [
  {
    role: 'super_admin',
    email: 'superadmin@artisanflow.demo',
    label: 'Super Admin',
    subtitle: 'All clusters, RBAC & platform ops',
    accentClass: 'bg-accent/25 text-[#FFD984]',
  },
  {
    role: 'cluster_head',
    email: 'head.weaving@artisanflow.demo',
    label: 'Cluster Head',
    subtitle: 'Weaving orders, wages & analytics',
    accentClass: 'bg-white/15 text-white',
  },
  {
    role: 'artisan',
    email: 'artisan1@artisanflow.demo',
    label: 'Artisan (Field)',
    subtitle: 'Offline check-in, work log & passbook',
    accentClass: 'bg-secondary/35 text-[#FFD0BE]',
  },
  {
    role: 'buyer',
    email: 'buyer@artisanflow.demo',
    label: 'Buyer Portal',
    subtitle: 'Storefront, wishlist & QR provenance',
    accentClass: 'bg-success/30 text-[#B4F0C1]',
  },
];

function GoogleBadgeIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginPage({ initialTab = 'password' }: { initialTab?: 'password' | 'otp' | 'pin' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setSession, setPending2FA } = useAuthStore();

  const [tab, setTab] = useState<'password' | 'otp' | 'pin'>(initialTab);
  const [identifier, setIdentifier] = useState('head.weaving@artisanflow.demo');
  const [password, setPassword] = useState('Demo@1234');
  const [showPassword, setShowPassword] = useState(false);

  const [mobile, setMobile] = useState('9876543210');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendSec, setResendSec] = useState(0);
  const [otpAttempts, setOtpAttempts] = useState(0);

  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendSec <= 0) return;
    const id = window.setInterval(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [resendSec]);

  const finishLogin = (user: AuthUser, requires2FA = false) => {
    if (requires2FA) {
      setPending2FA(user);
      navigate('/auth/2fa');
      return;
    }
    setSession(user);
    toastSuccess(`Welcome, ${user.name}`);
    navigate(ROLE_META[user.role]?.homePath ?? '/app/dashboard');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiRequest<{ requires2FA: boolean; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      finishLogin(res.user, res.requires2FA);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Sign in failed';
      setErrorMsg(msg);
      if (err instanceof ApiClientError && err.code === 'ACCOUNT_LOCKED') {
        navigate('/account-locked');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (otpAttempts >= 4) {
      setErrorMsg('Too many OTP requests. Please wait 60 seconds before trying again.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      await apiRequest('/auth/otp/request', { method: 'POST', body: { mobile } });
      setOtpSent(true);
      setResendSec(30);
      setOtpAttempts((c) => c + 1);
      toastSuccess('OTP sent to your mobile', 'Demo OTP: 123456');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/auth/otp/verify', {
        method: 'POST',
        body: { mobile, otp },
      });
      finishLogin(res.user, false);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/auth/pin/login', {
        method: 'POST',
        body: { mobile, pin },
      });
      finishLogin(res.user, false);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Invalid PIN');
    } finally {
      setLoading(false);
    }
  };

  const handlePasskey = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/auth/passkey/login/verify', {
        method: 'POST',
        body: { credentialId: 'demo-device-passkey' },
      });
      finishLogin(res.user, false);
    } catch {
      toastError('Device unlock unavailable');
    } finally {
      setLoading(false);
    }
  };

  const passwordHint =
    password.length === 0
      ? 'Minimum 8 characters recommended'
      : password.length < 8
        ? 'Strength: Weak — use at least 8 characters'
        : 'Strength: Good';

  const passwordStrengthLevel = password.length === 0 ? 0 : password.length < 8 ? 1 : 3;

  return (
    <div className="relative min-h-screen bg-loom-weave flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Subtle Loom & Ledger atmospheric glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-secondary/10 blur-3xl"
      />

      <div className="relative w-full max-w-5xl overflow-hidden rounded-[22px] border border-border/90 bg-surface shadow-[0_24px_60px_-20px_rgba(31,27,22,0.18)] grid grid-cols-1 lg:grid-cols-12">
        {/* Woven top accent hairline */}
        <div
          aria-hidden="true"
          className="lg:col-span-12 h-1.5 w-full bg-gradient-to-r from-primary via-secondary to-accent"
        />

        {/* Editorial Craft Showcase + Quick Role Access */}
        <aside className="order-2 lg:order-1 lg:col-span-5 relative flex flex-col justify-between bg-[#182056] text-white p-6 sm:p-8 overflow-hidden">
          <img
            src="/images/workshop-hero.jpg"
            alt="Village artisan cooperative courtyard workshop"
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#141A47]/92 via-[#192159]/90 to-[#11173E]/96"
          />

          <div className="relative z-10 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-card bg-white/12 ring-1 ring-white/25 backdrop-blur-sm text-white">
                <CraftEmblem emblem="loom" size={24} />
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-tight text-white">ArtisanFlow</div>
                <div className="text-[11px] uppercase tracking-widest text-white/75">
                  Loom &amp; Ledger ERP
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold leading-tight text-white">
                Crafted in Villages.
                <br />
                Accounted to the Rupee.
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-white/80">
                Production planning, piece-rate payroll, quality grading, and QR provenance across
                handloom, terracotta, and woodcraft clusters.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 rounded-pill bg-white/12 px-2.5 py-1 text-[11px] font-medium text-white/95 ring-1 ring-white/15">
                <ShieldCheck className="h-3 w-3 text-[#FFD984]" /> GI-Tagged Clusters
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill bg-white/12 px-2.5 py-1 text-[11px] font-medium text-white/95 ring-1 ring-white/15">
                <Sparkles className="h-3 w-3 text-[#FFD984]" /> Offline Field Mode
              </span>
            </div>
          </div>

          {/* Quick Role Access */}
          <div className="relative z-10 mt-7 pt-5 border-t border-white/15 space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Quick Role Access (Demo Seed)
              </h3>
              <p className="text-[11px] text-white/75">
                One-click sign-in to preview role workspaces &amp; RBAC permissions.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={async () => {
                    setErrorMsg('');
                    setLoading(true);
                    try {
                      const res = await apiRequest<{ requires2FA: boolean; user: AuthUser }>('/auth/login', {
                        method: 'POST',
                        body: { identifier: item.email, password: 'Demo@1234', roleHint: item.role },
                      });
                      finishLogin(res.user, false);
                    } catch (err) {
                      const msg = err instanceof ApiClientError ? err.message : 'Quick login failed.';
                      setErrorMsg(msg);
                      toastError(msg);
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="group af-press flex items-center justify-between gap-2.5 rounded-input border border-white/15 bg-white/10 px-3 py-2.5 text-left backdrop-blur-sm transition-all hover:border-white/35 hover:bg-white/16"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.accentClass}`}>
                      {item.role === 'super_admin' ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : item.role === 'cluster_head' ? (
                        <CraftEmblem emblem="loom" size={16} />
                      ) : item.role === 'artisan' ? (
                        <CraftEmblem emblem="pot" size={16} />
                      ) : (
                        <Store className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{item.label}</div>
                      <div className="text-[11px] text-white/75 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/75 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                </button>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-between text-[11px] text-white/75">
              <span>11 Indic scripts • IST</span>
              <Link to="/portal" className="font-semibold text-[#FFD984] hover:underline">
                Browse Buyer Storefront →
              </Link>
            </div>
          </div>
        </aside>

        {/* Precision Sign-In Form Surface */}
        <div className="order-1 lg:order-2 lg:col-span-7 bg-surface p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex items-start justify-between gap-3 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-alt px-2.5 py-0.5 text-[11px] font-semibold text-secondary mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span>{t('app.tagline')}</span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
                {t('auth.signIn')}
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Enter your workspace credentials or use OTP / PIN for the floor.
              </p>
            </div>
            <Link
              to="/welcome"
              className="af-press inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40 hover:bg-primary/5"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Language</span>
            </Link>
          </div>

          {/* Segmented Auth Mode Switcher */}
          <div
            className="grid grid-cols-3 gap-1.5 rounded-card border border-border/70 bg-surface-alt p-1.5 mb-5"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'password'}
              onClick={() => {
                setTab('password');
                setErrorMsg('');
              }}
              className={`af-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-input px-2 text-xs sm:text-sm font-semibold transition-all ${
                tab === 'password'
                  ? 'bg-surface text-primary shadow-sm ring-1 ring-border/70'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('auth.passwordLogin')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'otp'}
              onClick={() => {
                setTab('otp');
                setErrorMsg('');
              }}
              className={`af-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-input px-2 text-xs sm:text-sm font-semibold transition-all ${
                tab === 'otp'
                  ? 'bg-surface text-primary shadow-sm ring-1 ring-border/70'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('auth.otpLogin')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pin'}
              onClick={() => {
                setTab('pin');
                setErrorMsg('');
              }}
              className={`af-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-input px-2 text-xs sm:text-sm font-semibold transition-all ${
                tab === 'pin'
                  ? 'bg-surface text-primary shadow-sm ring-1 ring-border/70'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('auth.pinLogin')}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-input border border-danger/35 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-foreground"
            >
              {errorMsg}
            </div>
          )}

          {tab === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <Input
                label={t('auth.emailLabel')}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                placeholder="head.weaving@artisanflow.demo"
              />
              <div>
                <div className="relative">
                  <Input
                    label={t('auth.passwordLabel')}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-9 rounded p-1 text-ink-muted hover:bg-surface-alt hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="flex flex-1 gap-1" aria-hidden="true">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`h-1.5 flex-1 rounded-pill transition-colors ${
                          passwordStrengthLevel >= step
                            ? passwordStrengthLevel === 3
                              ? 'bg-success'
                              : 'bg-warning'
                            : 'bg-border'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-ink-muted">{passwordHint}</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <Link to="/forgot-password" className="font-medium text-primary hover:underline">
                  {t('auth.forgotPassword')}
                </Link>
                <Link to="/register-cluster" className="font-semibold text-secondary hover:underline">
                  {t('auth.registerCluster')} →
                </Link>
              </div>
              <Button
                type="submit"
                size="lg"
                className="w-full shadow-md shadow-primary/20"
                loading={loading}
              >
                <span>{t('auth.signIn')}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          {tab === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <Input
                label={t('auth.mobileLabel')}
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                helpText="10-digit Indian mobile number (Demo: 9876543210)"
                required
              />
              {!otpSent ? (
                <Button
                  type="button"
                  size="lg"
                  className="w-full shadow-md shadow-primary/20"
                  onClick={handleRequestOtp}
                  loading={loading}
                  icon={<Smartphone className="h-4 w-4" />}
                >
                  {t('auth.sendOtp')}
                </Button>
              ) : (
                <>
                  <OtpInput label={t('auth.otpLabel')} value={otp} onChange={setOtp} length={6} />
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>Demo OTP: 123456</span>
                    <button
                      type="button"
                      disabled={resendSec > 0}
                      onClick={handleRequestOtp}
                      className="font-semibold text-primary disabled:opacity-50"
                    >
                      {resendSec > 0 ? t('auth.resendIn', { seconds: resendSec }) : 'Resend OTP'}
                    </button>
                  </div>
                  <Button type="submit" size="lg" className="w-full shadow-md shadow-primary/20" loading={loading}>
                    {t('auth.verifyOtp')}
                  </Button>
                </>
              )}
            </form>
          )}

          {tab === 'pin' && (
            <form onSubmit={handlePinLogin} className="space-y-4">
              <Input
                label={t('auth.mobileLabel')}
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                helpText="Artisan mobile number (Demo: 9876543210)"
                required
              />
              <OtpInput label={`${t('auth.pinLabel')} (Demo: 1234)`} value={pin} onChange={setPin} length={4} />
              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTab('otp');
                    toastInfoMsg('Verify mobile OTP to reset your 4-digit PIN');
                  }}
                  className="font-medium text-primary hover:underline"
                >
                  {t('auth.forgotPin')}
                </button>
              </div>
              <Button
                type="submit"
                size="lg"
                className="w-full shadow-md shadow-primary/20"
                loading={loading}
                icon={<KeyRound className="h-4 w-4" />}
              >
                Open Artisan Field Mode
              </Button>
            </form>
          )}

          <div className="relative my-5 flex items-center justify-center">
            <div className="absolute inset-x-0 h-px bg-border" aria-hidden="true" />
            <span className="relative bg-surface px-3 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              or continue with
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              variant="outline"
              onClick={handlePasskey}
              icon={<Fingerprint className="h-4 w-4 text-primary" />}
            >
              {t('auth.passkeyLogin')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setIdentifier('buyer@artisanflow.demo');
                setPassword('Demo@1234');
                setTab('password');
              }}
              icon={<GoogleBadgeIcon />}
            >
              {t('auth.googleLogin')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function toastInfoMsg(msg: string) {
  toastSuccess(msg);
}

export function TwoFactorPage() {
  const navigate = useNavigate();
  const { pending2FAUser, setSession } = useAuthStore();
  const [code, setCode] = useState('');
  const [setupData, setSetupData] = useState<{ secret: string; recoveryCodes: string[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void apiRequest<{ secret: string; recoveryCodes: string[] }>('/auth/2fa/setup', { method: 'POST' })
      .then(setSetupData)
      .catch(() => null);
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/auth/2fa/verify', { method: 'POST', body: { code } });
      if (pending2FAUser) {
        setSession(pending2FAUser);
        toastSuccess('Two-factor authentication verified');
        navigate(ROLE_META[pending2FAUser.role]?.homePath ?? '/app/dashboard');
      } else {
        navigate('/login');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid verification code');
    }
  };

  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md" padding="lg">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="rounded-card bg-primary/10 p-2.5 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-ink">Two-Factor Verification</h1>
            <p className="text-xs text-ink-muted">
              Required for Super Admin, Cluster Head, and Accountant accounts.
            </p>
          </div>
        </div>

        {setupData && (
          <div className="mb-4 rounded-card border border-border bg-surface-alt p-3 text-xs space-y-1.5">
            <div className="font-semibold text-ink">Authenticator Secret: {setupData.secret}</div>
            <div className="text-ink-muted">
              Recovery codes: {setupData.recoveryCodes.join(' • ')}
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-3 rounded-input bg-danger-soft px-3 py-2 text-xs text-danger-foreground">
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <OtpInput label="Enter 6-digit TOTP code (Demo: 123456)" value={code} onChange={setCode} />
          <Button type="submit" size="lg" className="w-full">
            Verify &amp; Continue
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md" padding="lg">
        <h1 className="font-display text-2xl font-bold text-ink">Reset Password</h1>
        <p className="mt-1 text-sm text-ink-muted">
          We&apos;ll send a time-limited reset link valid for 15 minutes.
        </p>
        {sent ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 rounded-card bg-success-soft p-3 text-sm text-success-foreground">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Reset link sent to {email}.</span>
            </div>
            <Link to="/reset-password" className="block">
              <Button className="w-full" variant="outline">
                Open Demo Reset Link →
              </Button>
            </Link>
          </div>
        ) : (
          <form
            className="mt-5 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/auth/password/forgot', { method: 'POST', body: { email } });
              setSent(true);
            }}
          >
            <Input
              label="Registered Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
        <div className="mt-4 text-center text-xs">
          <Link to="/login" className="text-primary hover:underline">
            Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);

  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md" padding="lg">
        <h1 className="font-display text-2xl font-bold text-ink">Choose New Password</h1>
        {done ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-success-foreground">Your password has been updated.</p>
            <Button className="w-full" onClick={() => navigate('/login')}>
              Sign in with new password
            </Button>
          </div>
        ) : (
          <form
            className="mt-4 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/auth/password/reset', { method: 'POST', body: { password } });
              setDone(true);
            }}
          >
            <Input
              label="New Password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Update Password
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

export function AccountLockedPage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center" padding="lg">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-ink">Account Temporarily Locked</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Too many failed sign-in attempts were detected. Wait 15 minutes or verify via mobile OTP
          or contact your Cluster Coordinator.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/forgot-password">
            <Button variant="primary">Reset via Email / OTP</Button>
          </Link>
          <Link to="/login">
            <Button variant="outline">Back to Login</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function SessionExpiredPage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center" padding="lg">
        <h1 className="font-display text-2xl font-bold text-ink">Session Timed Out</h1>
        <p className="mt-2 text-sm text-ink-muted">
          You were signed out after 15 minutes of inactivity to protect cluster records.
        </p>
        <Link to="/login" className="mt-5 inline-block">
          <Button variant="primary">Sign in again</Button>
        </Link>
      </Card>
    </div>
  );
}

export function AcceptInvitePage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-md" padding="lg">
        <h1 className="font-display text-2xl font-bold text-ink">Accept Cluster Invitation</h1>
        <p className="mt-1 text-sm text-ink-muted">
          You&apos;ve been invited to join Kanchipuram Handloom Collective.
        </p>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            toastSuccess('Invitation accepted! Sign in to continue.');
            navigate('/login');
          }}
        >
          <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Create Password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" className="w-full">
            Activate Account
          </Button>
        </form>
      </Card>
    </div>
  );
}
