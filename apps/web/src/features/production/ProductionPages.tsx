import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Factory,
  Flame,
  Gauge,
  Pause,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { ProductionStageName, WorkOrder } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  AIBadge,
  Button,
  Card,
  CardHeader,
  DateDisplay,
  ErrorState,
  PageHeader,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastSuccess,
} from '@/design-system';

const STAGES: ProductionStageName[] = [
  'Yarn Preparation',
  'Dyeing',
  'Warping',
  'Weaving',
  'Carving & Shaping',
  'Kiln Firing',
  'Finishing',
  'Quality Check',
  'Packing',
];

export function ProductionBoardPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();

  const wosQuery = useQuery({
    queryKey: ['production-board', clusterId],
    queryFn: () => apiRequest<WorkOrder[]>(`/production/board?clusterId=${clusterId}`),
  });

  const advanceStage = useMutation({
    mutationFn: ({ id, nextStage }: { id: string; nextStage: ProductionStageName }) =>
      apiRequest<WorkOrder>(`/work-orders/${id}/stages/${encodeURIComponent(nextStage)}`, {
        method: 'PATCH',
        body: { stage: nextStage, status: 'In Progress' },
      }),
    onSuccess: (wo) => {
      toastSuccess(`Moved ${wo.woNumber} to ${wo.currentStage}`);
      void queryClient.invalidateQueries({ queryKey: ['production-board'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const list = wosQuery.data ?? [];
  const stageCounts = useMemo(() => {
    const map = new Map<string, WorkOrder[]>();
    for (const s of STAGES) map.set(s, []);
    for (const wo of list) {
      const bucket = map.get(wo.currentStage) ?? [];
      bucket.push(wo);
      map.set(wo.currentStage, bucket);
    }
    return map;
  }, [list]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Stage Board"
        subtitle="Kanban WIP across 120 active work orders. Bottleneck stages highlighted automatically."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Production' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/production/gantt">
              <Button variant="outline">Gantt Schedule</Button>
            </Link>
            <Link to="/app/production/capacity">
              <Button variant="outline" icon={<Gauge className="h-4 w-4" />}>
                What-If Capacity
              </Button>
            </Link>
            <Link to="/app/production/kiln">
              <Button variant="outline" icon={<Flame className="h-4 w-4" />}>
                Kiln &amp; Dye Logs
              </Button>
            </Link>
          </div>
        }
        primaryAction={
          <Link to="/app/production/work-orders">
            <Button icon={<Factory className="h-4 w-4" />}>All Work Orders</Button>
          </Link>
        }
      />

      {wosQuery.isLoading ? (
        <SkeletonCardGrid count={4} />
      ) : wosQuery.isError ? (
        <ErrorState onRetry={() => void wosQuery.refetch()} />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage, sIdx) => {
            const items = stageCounts.get(stage) ?? [];
            const isBottleneck = items.length >= 16;
            const nextStage = STAGES[sIdx + 1];
            return (
              <div
                key={stage}
                className={`w-72 shrink-0 rounded-card border p-3 ${
                  isBottleneck
                    ? 'border-warning bg-warning-soft/30'
                    : 'border-border bg-surface-alt/60'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-ink">{stage}</h2>
                  <StatusChip
                    tone={isBottleneck ? 'warning' : 'neutral'}
                    label={`${items.length} WOs`}
                  />
                </div>
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {items.slice(0, 12).map((wo) => (
                    <Card key={wo.id} padding="sm" className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/app/production/work-orders/${wo.id}`}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          {wo.woNumber}
                        </Link>
                        <StatusChip tone={statusToTone(wo.priority)} label={wo.priority} />
                      </div>
                      <div className="text-sm font-semibold text-ink line-clamp-2">
                        {wo.productName}
                      </div>
                      <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                        <span>
                          {wo.completedQty}/{wo.targetQty} pcs
                        </span>
                        <span>
                          Due <DateDisplay value={wo.dueDate} />
                        </span>
                      </div>
                      {nextStage && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={() => advanceStage.mutate({ id: wo.id, nextStage })}
                          icon={<ArrowRight className="h-3.5 w-3.5" />}
                        >
                          Move to {nextStage}
                        </Button>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function WorkOrdersListPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['work-orders', clusterId],
    queryFn: () => apiRequest<WorkOrder[]>(`/work-orders?clusterId=${clusterId}`),
  });

  if (isLoading) return <SkeletonCardGrid count={4} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work Orders"
        subtitle="Shop floor assignments, workstations, and stage progress."
        breadcrumbs={[
          { label: 'Production', to: '/app/production/board' },
          { label: 'Work Orders' },
        ]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data ?? []).slice(0, 30).map((wo) => (
          <Card key={wo.id}>
            <div className="flex items-start justify-between">
              <Link to={`/app/production/work-orders/${wo.id}`} className="font-bold text-primary hover:underline">
                {wo.woNumber}
              </Link>
              <StatusChip tone={statusToTone(wo.status)} label={wo.status} />
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-ink">{wo.productName}</h2>
            <p className="text-xs text-ink-muted">
              Order {wo.orderNumber} • {wo.workstation}
            </p>
            <div className="mt-3 text-xs text-ink">
              Stage: <strong>{wo.currentStage}</strong> ({wo.completedQty}/{wo.targetQty})
            </div>
            <div className="mt-2 text-xs text-ink-muted">
              Artisans: {wo.assignedArtisanNames.join(', ')}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function WorkOrderDetailPage() {
  const { id } = useParams();
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const { data: wos, isLoading } = useQuery({
    queryKey: ['work-orders', clusterId],
    queryFn: () => apiRequest<WorkOrder[]>(`/work-orders?clusterId=${clusterId}`),
  });

  const wo = (wos ?? []).find((w) => w.id === id) ?? wos?.[0];

  const updateStatus = useMutation({
    mutationFn: (status: WorkOrder['status']) =>
      apiRequest<WorkOrder>(`/work-orders/${wo?.id}/stages/current`, {
        method: 'PATCH',
        body: { status },
      }),
    onSuccess: (updated) => {
      toastSuccess(`Work order ${updated.woNumber} is now ${updated.status}`);
      void queryClient.invalidateQueries({ queryKey: ['work-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading || !wo) return <SkeletonCardGrid count={2} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${wo.woNumber} — ${wo.productName}`}
        subtitle={`Order ${wo.orderNumber} • Station ${wo.workstation} • Stage: ${wo.currentStage}`}
        breadcrumbs={[
          { label: 'Production', to: '/app/production/board' },
          { label: 'Work Orders', to: '/app/production/work-orders' },
          { label: wo.woNumber },
        ]}
        primaryAction={
          <div className="flex gap-2">
            <Button
              variant="outline"
              icon={<Pause className="h-4 w-4" />}
              onClick={() => updateStatus.mutate('Paused')}
            >
              Pause Stage
            </Button>
            <Button
              icon={<Play className="h-4 w-4" />}
              onClick={() => updateStatus.mutate('In Progress')}
            >
              Resume / Active
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-ink-muted">Progress</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {wo.completedQty} / {wo.targetQty} pcs
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Piece Rate</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-primary">
            ₹{wo.pieceRatePerUnit} / unit
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Assigned Artisans</div>
          <div className="mt-1 text-sm font-semibold text-ink">
            {wo.assignedArtisanNames.join(', ')}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ProductionGanttPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data: wos, isLoading } = useQuery({
    queryKey: ['work-orders', clusterId],
    queryFn: () => apiRequest<WorkOrder[]>(`/work-orders?clusterId=${clusterId}`),
  });

  if (isLoading) return <SkeletonCardGrid count={2} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Gantt & Seasonal Calendar"
        subtitle="Workstation schedule across Diwali, Pongal, Onam, and export delivery windows."
        breadcrumbs={[
          { label: 'Production', to: '/app/production/board' },
          { label: 'Gantt Schedule' },
        ]}
      />
      <Card>
        <CardHeader
          title="Workstation Timeline (Next 14 Days)"
          icon={<Calendar className="h-5 w-5" />}
          action={
            <AIBadge
              confidence={0.84}
              explanation="Smart scheduler checked artisan skill levels and 8h/day fatigue limit."
              dataUsed={['Skill matrix', 'Workstation load']}
              onAccept={() => toastSuccess('Applied AI workstation balancing')}
            />
          }
        />
        <div className="space-y-3">
          {(wos ?? []).slice(0, 10).map((wo, idx) => {
            const offsetPct = (idx * 7) % 45;
            const widthPct = Math.min(55, 22 + (wo.targetQty % 25));
            return (
              <div key={wo.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-4 sm:col-span-3 truncate font-semibold text-ink">
                  {wo.workstation} • {wo.woNumber}
                </div>
                <div className="col-span-8 sm:col-span-9 h-7 rounded-input bg-surface-alt relative overflow-hidden">
                  <div
                    className="absolute top-1 bottom-1 rounded bg-primary/85 px-2 text-[11px] text-white flex items-center truncate"
                    style={{ left: `${offsetPct}%`, width: `${widthPct}%` }}
                  >
                    {wo.currentStage} ({wo.completedQty}/{wo.targetQty})
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function CapacityPlannerPage() {
  const [extraArtisans, setExtraArtisans] = useState(0);
  const baseLeadDays = 14;
  const projectedLeadDays = Math.max(6, Math.round(baseLeadDays - extraArtisans * 1.1));
  const utilizationPct = Math.max(68, Math.min(118, 108 - extraArtisans * 4));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Capacity Planner & What-If Simulator"
        subtitle="Simulate adding artisans or shifts to see delivery impact on seasonal peaks."
        breadcrumbs={[
          { label: 'Production', to: '/app/production/board' },
          { label: 'Capacity Simulator' },
        ]}
      />
      <Card className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              What if we add {extraArtisans} artisans to Weaving &amp; Finishing?
            </h2>
            <p className="text-xs text-ink-muted">
              Drag slider to forecast delivery lead time and workshop load.
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-accent" />
        </div>

        <input
          type="range"
          min={0}
          max={10}
          value={extraArtisans}
          aria-label="Additional artisans slider"
          onChange={(e) => setExtraArtisans(Number(e.target.value))}
          className="w-full accent-primary"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card alternate>
            <div className="text-xs text-ink-muted">Projected Lead Time</div>
            <div className="font-display text-2xl font-bold tabular-nums text-primary">
              {projectedLeadDays} days
            </div>
          </Card>
          <Card alternate>
            <div className="text-xs text-ink-muted">Capacity Utilization</div>
            <div
              className={`font-display text-2xl font-bold tabular-nums ${
                utilizationPct > 100 ? 'text-danger' : 'text-success'
              }`}
            >
              {utilizationPct}%
            </div>
          </Card>
          <Card alternate>
            <div className="text-xs text-ink-muted">Status</div>
            <div className="mt-1">
              <StatusChip
                tone={utilizationPct > 100 ? 'danger' : 'success'}
                label={utilizationPct > 100 ? 'Overload Risk' : 'Healthy Buffer'}
              />
            </div>
          </Card>
        </div>
      </Card>
    </div>
  );
}

export function KilnAndDyeLogsPage() {
  const kilnBatches = [
    { id: 'KILN-14', workshop: 'Molela Courtyard Kiln', items: 140, peakTempC: 860, yieldPct: 93.5, status: 'Completed' },
    { id: 'KILN-15', workshop: 'Molela Courtyard Kiln', items: 165, peakTempC: 845, yieldPct: 96.4, status: 'Firing Active' },
  ];
  const dyeBatches = [
    { id: 'DYE-IND-42', vat: 'Ayyampettai Vat #3', recipe: 'Natural Indigo + Cassia Tora', fastness: 'ISO 4-5', liters: 180 },
    { id: 'DYE-MAD-19', vat: 'Ayyampettai Vat #1', recipe: 'Madder Root + Alum Mordant', fastness: 'ISO 4', liters: 120 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machines, Kiln Firing & Dye Batches"
        subtitle="Loom maintenance, pottery kiln firing temperature logs, and natural dye lot recipes."
        breadcrumbs={[
          { label: 'Production', to: '/app/production/board' },
          { label: 'Kiln & Dye Logs' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Pottery Kiln Firing Log" icon={<Flame className="h-5 w-5 text-secondary" />} />
          <div className="space-y-3">
            {kilnBatches.map((k) => (
              <div key={k.id} className="flex items-center justify-between rounded-card bg-surface-alt p-3 text-sm">
                <div>
                  <div className="font-bold text-ink">{k.id} • {k.workshop}</div>
                  <div className="text-xs text-ink-muted">
                    {k.items} pieces • Peak {k.peakTempC}°C • Yield {k.yieldPct}%
                  </div>
                </div>
                <StatusChip tone={statusToTone(k.status)} label={k.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Natural Dye Batch Recipes" icon={<Wrench className="h-5 w-5 text-primary" />} />
          <div className="space-y-3">
            {dyeBatches.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-card bg-surface-alt p-3 text-sm">
                <div>
                  <div className="font-bold text-ink">{d.id} • {d.vat}</div>
                  <div className="text-xs text-ink-muted">
                    {d.recipe} ({d.liters}L)
                  </div>
                </div>
                <StatusChip tone="success" label={`Colorfastness ${d.fastness}`} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
