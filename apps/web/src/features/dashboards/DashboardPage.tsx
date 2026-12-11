import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  Check,
  IndianRupee,
  Maximize2,
  Minimize2,
  PackageCheck,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AiInsight, Cluster } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore, type DashboardWidgetConfig } from '@/stores/uiStore';
import { ROLE_META, type RoleId } from '@/lib/permissions';
import {
  AIBadge,
  Button,
  Card,
  CardHeader,
  CraftBadge,
  CraftEmblem,
  CurrencyDisplay,
  ErrorState,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  getCraftImageUrl,
  statusToTone,
  toastError,
  toastSuccess,
} from '@/design-system';

const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'kpis', title: 'Cluster KPIs', colSpan: 3, order: 0, visible: true },
  { id: 'throughput', title: 'Cluster Revenue & Output Trends', colSpan: 2, order: 1, visible: true },
  { id: 'ai_insights', title: 'AI Operations Advisor', colSpan: 1, order: 2, visible: true },
  { id: 'pipeline', title: 'Order Pipeline Funnel', colSpan: 3, order: 3, visible: true },
];

const CLUSTER_RING_META: Record<
  string,
  { pct: number; badge: string; toneClass: string; ringStroke: string }
> = {
  handloom: {
    pct: 86,
    badge: 'On Track',
    toneClass: 'bg-[#FBF0EB] text-[#B5532E] border-[#E7C6B7]',
    ringStroke: '#B5532E',
  },
  pottery: {
    pct: 74,
    badge: 'Kiln Firing',
    toneClass: 'bg-[#FBF3E4] text-[#9A6708] border-[#EBD1A0]',
    ringStroke: '#E0A526',
  },
  woodcraft: {
    pct: 92,
    badge: 'Ahead',
    toneClass: 'bg-[#EEF5F0] text-[#2F683B] border-[#BDD9C3]',
    ringStroke: '#3D7A4A',
  },
};

function ProgressRing({ pct, stroke }: { pct: number; stroke: string }) {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <svg className="h-11 w-11 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r={r} strokeWidth="4" className="stroke-border/70 fill-none" />
        <circle
          cx="22"
          cy="22"
          r={r}
          strokeWidth="4"
          stroke={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="fill-none transition-all duration-500"
        />
      </svg>
      <span className="absolute text-[11px] font-bold tabular-nums text-ink">{pct}%</span>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const role: RoleId = user?.role ?? 'cluster_head';
  const { activeClusterId, setActiveClusterId, dashboardLayouts, setDashboardLayout } = useUiStore();
  const queryClient = useQueryClient();
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'season' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState(() => new Date(Date.now() - 14 * 86400_000).toISOString().slice(0, 10));
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [customizeMode, setCustomizeMode] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  const widgets = useMemo(() => {
    const saved = dashboardLayouts[role];
    return (saved && saved.length > 0 ? saved : DEFAULT_WIDGETS)
      .slice()
      .sort((a, b) => a.order - b.order);
  }, [dashboardLayouts, role]);

  const clustersQuery = useQuery({
    queryKey: ['clusters'],
    queryFn: () => apiRequest<Cluster[]>('/clusters'),
  });

  const dashQueryKey = [
    'dashboard',
    role,
    activeClusterId,
    dateRange,
    dateRange === 'custom' ? customFrom : '',
    dateRange === 'custom' ? customTo : '',
  ] as const;

  const dashQuery = useQuery({
    queryKey: dashQueryKey,
    queryFn: () => {
      const qs = new URLSearchParams({ clusterId: activeClusterId, range: dateRange });
      if (dateRange === 'custom' && customFrom) qs.set('from', customFrom);
      if (dateRange === 'custom' && customTo) qs.set('to', customTo);
      return apiRequest<{
        kpis: {
          ordersInProgress: number;
          totalOrdersInRange?: number;
          revenueInRange?: number;
          onTimeDeliveryPct: number;
          productionOutputWeek: number;
          wagesDueWeek: number;
          stockValue: number;
          defectRatePct: number;
          presentToday: number;
          totalArtisans: number;
        };
        trendSeries?: Array<{ month: string; handloom: number; pottery: number; woodcraft: number }>;
        pipelineFunnel?: Array<{ stage: string; count: number }>;
        aiInsights: AiInsight[];
      }>(`/dashboards/${role}?${qs.toString()}`);
    },
  });

  const feedbackAi = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'pending' | 'accepted' | 'overridden'; title?: string }) =>
      apiRequest(`/ai/anomalies/${id}/feedback`, { method: 'PATCH', body: { status } }),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: dashQueryKey });
      const prev = queryClient.getQueryData<{ kpis: unknown; aiInsights: AiInsight[] }>(dashQueryKey);
      if (prev) {
        queryClient.setQueryData(dashQueryKey, {
          ...prev,
          aiInsights: prev.aiInsights.map((item) => (item.id === id ? { ...item, status } : item)),
        });
      }
      return { prev, qKey: dashQueryKey };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(ctx.qKey, ctx.prev);
      toastError(err instanceof Error ? err.message : 'Could not save AI feedback');
    },
    onSuccess: (_res, vars) => {
      const label =
        vars.status === 'accepted'
          ? 'Recommendation accepted'
          : vars.status === 'overridden'
            ? 'Recommendation dismissed'
            : 'Recommendation restored';
      toastSuccess(label, vars.title);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-forecast'] });
    },
  });

  const moveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = widgets.map((w) => ({ ...w }));
    const tempOrder = copy[idx].order;
    copy[idx].order = copy[target].order;
    copy[target].order = tempOrder;
    setDashboardLayout(role, copy);
  };

  const toggleResize = (id: string) => {
    const copy = widgets.map((w) =>
      w.id === id ? { ...w, colSpan: ((w.colSpan % 3) + 1) as 1 | 2 | 3 } : w,
    );
    setDashboardLayout(role, copy);
  };

  const trendData = dashQuery.data?.trendSeries ?? [];
  const funnelData = dashQuery.data?.pipelineFunnel ?? [];
  const rangeLabel =
    dateRange === 'today'
      ? 'Today'
      : dateRange === '7d'
        ? 'Last 7 Days'
        : dateRange === 'season'
          ? 'This Season'
          : dateRange === 'custom'
            ? `${customFrom} to ${customTo}`
            : 'Last 30 Days';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${ROLE_META[role].label} Studio`}
        subtitle={`${clustersQuery.data?.length ?? 3} Active Craft Clusters • Viewing ${activeClusterId === 'ALL' ? 'all clusters' : activeClusterId} • ${rangeLabel}`}
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Dashboard' }]}
        emblem={<CraftEmblem emblem="loom" size={22} />}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {activeClusterId !== 'ALL' && (
              <Button variant="ghost" size="sm" onClick={() => setActiveClusterId('ALL')}>
                Show All Clusters
              </Button>
            )}
            <Select
              aria-label="Dashboard date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
              className="!min-h-[40px]"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="season">This Season</option>
              <option value="custom">Custom Range</option>
            </Select>
            {dateRange === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="From date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="min-h-[38px] rounded-input border border-border bg-surface px-2 text-xs text-ink"
                />
                <span className="text-xs text-ink-muted">to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="min-h-[38px] rounded-input border border-border bg-surface px-2 text-xs text-ink"
                />
              </div>
            )}
            <Button
              variant={customizeMode ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setCustomizeMode((c) => !c)}
            >
              {customizeMode ? 'Done Arranging' : 'Arrange Widgets'}
            </Button>
            {customizeMode && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDashboardLayout(role, DEFAULT_WIDGETS)}
              >
                Reset Layout
              </Button>
            )}
          </div>
        }
        primaryAction={
          <Link to="/app/sales/orders/new">
            <Button variant="secondary" icon={<Plus className="h-4 w-4" />}>
              New Order
            </Button>
          </Link>
        }
      />

      {/* Row 1: Cluster Spotlight Cards */}
      {(clustersQuery.data?.length ?? 0) > 0 && (
        <section
          aria-label="Cluster spotlights"
          className={`grid grid-cols-1 gap-4 ${
            clustersQuery.data!.length === 1
              ? 'md:grid-cols-1'
              : clustersQuery.data!.length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-3'
          }`}
        >
          {clustersQuery.data!.map((cluster) => {
            const meta = CLUSTER_RING_META[cluster.craft] ?? CLUSTER_RING_META.handloom;
            const isSelected = activeClusterId === cluster.id;
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => setActiveClusterId(isSelected ? 'ALL' : cluster.id)}
                className={`group af-card-interactive flex flex-col overflow-hidden rounded-card border bg-surface text-left transition-all ${
                  isSelected
                    ? 'border-secondary ring-2 ring-secondary/30 shadow-md'
                    : 'border-border shadow-card hover:border-secondary/45'
                }`}
              >
                <div className="relative h-28 w-full overflow-hidden bg-surface-alt">
                  <img
                    src={getCraftImageUrl(cluster.craft)}
                    alt={cluster.name}
                    className="h-full w-full object-cover af-img-zoom"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent"
                  />
                  <span className="absolute left-3 top-2.5 inline-flex items-center gap-1 rounded-pill bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                    <CraftEmblem emblem={cluster.emblem} size={13} />
                    <span className="capitalize">{cluster.craft}</span>
                  </span>
                  <span className="absolute right-3 bottom-2 text-[11px] font-medium text-white/95">
                    {cluster.district}, {cluster.state}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-ink truncate">
                      {cluster.name}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {cluster.membersCount} Active Artisans • {cluster.activeOrdersCount} Orders
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ProgressRing pct={meta.pct} stroke={meta.ringStroke} />
                    <span className={`rounded-pill border px-2 py-0.5 text-[11px] font-semibold ${meta.toneClass}`}>
                      {meta.badge}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {dashQuery.isLoading ? (
        <SkeletonCardGrid count={4} />
      ) : dashQuery.isError || !dashQuery.data ? (
        <ErrorState
          message={dashQuery.error instanceof Error ? dashQuery.error.message : undefined}
          onRetry={() => void dashQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {widgets
            .filter((w) => w.visible)
            .map((widget, idx) => {
              const spanClass =
                widget.colSpan === 3
                  ? 'lg:col-span-12'
                  : widget.colSpan === 2
                    ? 'lg:col-span-7'
                    : 'lg:col-span-5';

              return (
                <div key={widget.id} className={spanClass}>
                  {customizeMode && (
                    <div className="mb-1.5 flex items-center justify-between rounded-input bg-surface-alt px-3 py-1 text-xs">
                      <span className="font-semibold text-ink">{widget.title}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveWidget(idx, -1)}
                          aria-label={`Move ${widget.title} up`}
                          className="rounded p-1 hover:bg-surface"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveWidget(idx, 1)}
                          aria-label={`Move ${widget.title} down`}
                          className="rounded p-1 hover:bg-surface"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleResize(widget.id)}
                          aria-label={`Resize ${widget.title}`}
                          className="rounded p-1 hover:bg-surface"
                        >
                          {widget.colSpan === 3 ? (
                            <Minimize2 className="h-3.5 w-3.5" />
                          ) : (
                            <Maximize2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Row 2: 4 Soft-Tinted Pastel KPI Stat Cards */}
                  {widget.id === 'kpis' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <Card
                        interactive
                        className="bg-[#FBF0EB] border-[#EDD3C7] dark:bg-surface-alt dark:border-border"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-muted">
                            Orders in Progress ({rangeLabel})
                          </span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                            <PackageCheck className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <div className="font-display text-3xl font-bold tabular-nums text-ink">
                            {dashQuery.data.kpis.ordersInProgress}
                          </div>
                          <span className="rounded-pill bg-secondary/15 px-2.5 py-0.5 text-[11px] font-bold text-secondary">
                            {dashQuery.data.kpis.onTimeDeliveryPct}% On-Time
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-ink-muted">
                          {dashQuery.data.kpis.totalOrdersInRange ?? dashQuery.data.kpis.ordersInProgress} total orders •{' '}
                          <CurrencyDisplay amount={dashQuery.data.kpis.revenueInRange ?? 0} decimals={0} />
                        </div>
                      </Card>

                      <Card
                        interactive
                        className="bg-[#FBF3E4] border-[#EDE0C4] dark:bg-surface-alt dark:border-border"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-muted">Wages Due ({rangeLabel})</span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/25 text-ink">
                            <IndianRupee className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-ink">
                            <CurrencyDisplay amount={dashQuery.data.kpis.wagesDueWeek} decimals={0} />
                          </div>
                          <Link
                            to="/app/payroll/runs"
                            className="rounded-pill bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-secondary hover:bg-white dark:bg-surface"
                          >
                            Pay Run →
                          </Link>
                        </div>
                      </Card>

                      <Card
                        interactive
                        className="bg-[#EEF5F0] border-[#CEE2D3] dark:bg-surface-alt dark:border-border"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-muted">Artisans Present Today</span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/15 text-success">
                            <Users className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <div className="font-display text-3xl font-bold tabular-nums text-ink">
                            {dashQuery.data.kpis.presentToday}/{dashQuery.data.kpis.totalArtisans}
                          </div>
                          <span className="rounded-pill bg-success/15 px-2.5 py-0.5 text-[11px] font-bold text-success">
                            {dashQuery.data.kpis.productionOutputWeek} units
                          </span>
                        </div>
                      </Card>

                      <Card
                        interactive
                        className="bg-[#F5EFE6] border-[#E4DACA] dark:bg-surface-alt dark:border-border"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-muted">Stock Value &amp; Quality</span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
                            <ShieldCheck className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-ink">
                            <CurrencyDisplay amount={dashQuery.data.kpis.stockValue} decimals={0} />
                          </div>
                          <span className="rounded-pill bg-primary/12 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                            {dashQuery.data.kpis.defectRatePct}% Defect
                          </span>
                        </div>
                      </Card>
                    </div>
                  )}

                  {/* Row 3 Left: Multi-Cluster Curved Revenue & Output Trends */}
                  {widget.id === 'throughput' && (
                    <Card className="h-full">
                      <CardHeader
                        title="Cluster Revenue & Output Trends"
                        subtitle={`Order revenue breakdown across crafts (${rangeLabel})`}
                        action={
                          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                            <span className="rounded-pill bg-[#FBF0EB] px-2.5 py-1 text-[#B5532E]">
                              Handloom
                            </span>
                            <span className="rounded-pill bg-[#FBF3E4] px-2.5 py-1 text-[#9A6708]">
                              Pottery
                            </span>
                            <span className="rounded-pill bg-[#EEF5F0] px-2.5 py-1 text-[#2F683B]">
                              Woodcraft
                            </span>
                          </div>
                        }
                      />
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={trendData}>
                            <defs>
                              <linearGradient id="gradHandloom" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#B5532E" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#B5532E" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="gradPottery" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#E0A526" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#E0A526" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="gradWood" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3D7A4A" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#3D7A4A" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E6DED0" vertical={false} />
                            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Area
                              type="monotone"
                              dataKey="handloom"
                              name="Handloom (₹)"
                              stroke="#B5532E"
                              strokeWidth={2.5}
                              fill="url(#gradHandloom)"
                            />
                            <Area
                              type="monotone"
                              dataKey="pottery"
                              name="Pottery (₹)"
                              stroke="#E0A526"
                              strokeWidth={2.5}
                              fill="url(#gradPottery)"
                            />
                            <Area
                              type="monotone"
                              dataKey="woodcraft"
                              name="Woodcraft (₹)"
                              stroke="#3D7A4A"
                              strokeWidth={2.5}
                              fill="url(#gradWood)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  )}

                  {/* Row 3 Right: AI Operations Advisor */}
                  {widget.id === 'ai_insights' && (
                    <Card className="h-full flex flex-col justify-between">
                      <div>
                        <CardHeader
                          title="AI Operations Advisor"
                          subtitle="Human confirmation required before action"
                          icon={<CraftBadge emblem="spinningWheel" size="sm" />}
                          action={
                            <Link to="/app/ai/forecast" className="text-xs font-semibold text-secondary hover:underline">
                              Open AI Center →
                            </Link>
                          }
                        />
                        <div className="space-y-2.5">
                          {dashQuery.data.aiInsights.slice(0, 3).map((ins) => {
                            const actionRoute =
                              ins.type === 'shortage'
                                ? { to: '/app/procurement/orders', label: 'Review Procurement →' }
                                : ins.type === 'demand'
                                  ? { to: '/app/ai/forecast', label: 'Open Demand Forecast →' }
                                  : ins.type === 'anomaly'
                                    ? { to: '/app/attendance/live', label: 'Inspect Attendance →' }
                                    : { to: '/app/production/board', label: 'Open Production →' };

                            return (
                              <div
                                key={ins.id}
                                className={`rounded-card border p-3 space-y-2 transition-colors ${
                                  ins.status === 'accepted'
                                    ? 'border-success/35 bg-success-soft/25 dark:bg-surface-alt'
                                    : ins.status === 'overridden'
                                      ? 'border-border bg-surface-alt/60 opacity-85'
                                      : 'border-[#EDE0C4] bg-[#FBF6EA] dark:bg-surface-alt dark:border-border'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-semibold text-xs sm:text-sm text-ink">{ins.title}</h3>
                                  <StatusChip tone={statusToTone(ins.status)} label={ins.status} />
                                </div>
                                <p className="text-xs text-ink-muted">{ins.summary || ins.explanation}</p>
                                {ins.recommendedAction && (
                                  <div className="text-[11px] font-medium text-ink">
                                    <span className="text-ink-muted">Recommended:</span> {ins.recommendedAction}
                                  </div>
                                )}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                  <AIBadge
                                    confidence={ins.confidence}
                                    explanation={ins.explanation}
                                    dataUsed={ins.dataUsed}
                                  />
                                  {ins.status === 'pending' ? (
                                    <div className="flex gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        loading={feedbackAi.isPending && feedbackAi.variables?.id === ins.id}
                                        icon={<Check className="h-3.5 w-3.5" />}
                                        onClick={() =>
                                          feedbackAi.mutate({ id: ins.id, status: 'accepted', title: ins.title })
                                        }
                                      >
                                        Accept
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={feedbackAi.isPending}
                                        onClick={() =>
                                          feedbackAi.mutate({ id: ins.id, status: 'overridden', title: ins.title })
                                        }
                                      >
                                        Dismiss
                                      </Button>
                                    </div>
                                  ) : ins.status === 'accepted' ? (
                                    <div className="flex items-center gap-2">
                                      <Link
                                        to={actionRoute.to}
                                        className="rounded-pill bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-foreground hover:brightness-95"
                                      >
                                        {actionRoute.label}
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          feedbackAi.mutate({ id: ins.id, status: 'pending', title: ins.title })
                                        }
                                        className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface hover:text-ink"
                                      >
                                        <RotateCcw className="h-3 w-3" /> Undo
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        feedbackAi.mutate({ id: ins.id, status: 'pending', title: ins.title })
                                      }
                                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-primary hover:bg-surface"
                                    >
                                      <RotateCcw className="h-3 w-3" /> Restore
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Quick Ask ArtisanFlow AI Bar */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          navigate(`/app/ai/chat${aiPrompt ? `?q=${encodeURIComponent(aiPrompt)}` : ''}`);
                        }}
                        className="mt-4 flex items-center gap-2 rounded-input border border-border bg-surface-alt px-3 py-1.5"
                      >
                        <Sparkles className="h-4 w-4 shrink-0 text-accent" />
                        <input
                          type="text"
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          placeholder="Ask ArtisanFlow AI about shortages or payroll..."
                          aria-label="Ask ArtisanFlow AI"
                          className="w-full bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Send to AI advisor"
                          className="af-press flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-white hover:bg-secondary-hover"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </Card>
                  )}

                  {widget.id === 'pipeline' && (
                    <Card>
                      <CardHeader
                        title="Order Pipeline Funnel"
                        subtitle="Live work orders across stage gates"
                      />
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={funnelData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="#E6DED0" horizontal={false} />
                            <XAxis type="number" />
                            <YAxis type="category" dataKey="stage" width={110} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Bar dataKey="count" fill="#B5532E" radius={[0, 8, 8, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
