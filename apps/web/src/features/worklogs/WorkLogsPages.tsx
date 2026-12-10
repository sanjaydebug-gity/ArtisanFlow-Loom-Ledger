import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, Coins } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { WorkLog } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CurrencyDisplay,
  DataTable,
  DateDisplay,
  PageHeader,
  StatusChip,
  statusToTone,
  toastSuccess,
} from '@/design-system';

export function WorkLogsPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();

  const logsQuery = useQuery({
    queryKey: ['work-logs', clusterId],
    queryFn: () => apiRequest<WorkLog[]>(`/work-logs?clusterId=${clusterId}`),
  });

  const approveOne = useMutation({
    mutationFn: (id: string) => apiRequest(`/work-logs/${id}/approve`, { method: 'PATCH' }),
    onSuccess: () => {
      toastSuccess('Work log approved');
      void queryClient.invalidateQueries({ queryKey: ['work-logs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const bulkApprove = useMutation({
    mutationFn: (ids: string[]) =>
      apiRequest('/work-logs/bulk-approve', { method: 'POST', body: { ids } }),
    onSuccess: (_, ids) => {
      toastSuccess(`Approved ${ids.length} work logs`);
      void queryClient.invalidateQueries({ queryKey: ['work-logs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const columns: ColumnDef<WorkLog, unknown>[] = useMemo(
    () => [
      {
        id: 'select',
        header: '',
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.id}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
      },
      { accessorKey: 'memberName', header: 'Artisan' },
      { accessorKey: 'woNumber', header: 'Work Order' },
      { accessorKey: 'productName', header: 'Product' },
      { accessorKey: 'stage', header: 'Stage' },
      {
        accessorKey: 'quantity',
        header: 'Qty',
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.quantity} {row.original.unit}
          </span>
        ),
      },
      {
        accessorKey: 'amount',
        header: 'Piece Pay',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.amount} />,
      },
      {
        accessorKey: 'loggedAt',
        header: 'Logged',
        cell: ({ row }) => <DateDisplay value={row.original.loggedAt} />,
      },
      {
        accessorKey: 'approvalStatus',
        header: 'Status',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <StatusChip
              tone={statusToTone(row.original.approvalStatus)}
              label={row.original.approvalStatus}
            />
            {row.original.approvalStatus === 'pending' && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  approveOne.mutate(row.original.id);
                }}
              >
                Approve
              </Button>
            )}
          </div>
        ),
      },
    ],
    [approveOne],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Piece-Rate Work Logs & Approvals"
        subtitle="1,560+ verified production logs tied to work orders and payroll."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Work Logs' }]}
        secondaryActions={
          <Link to="/app/worklogs/piece-rates">
            <Button variant="outline" icon={<Coins className="h-4 w-4" />}>
              Piece-Rate Catalog
            </Button>
          </Link>
        }
        primaryAction={
          <Link to="/field/work-log">
            <Button>Quick Field Log</Button>
          </Link>
        }
      />

      <DataTable
        data={(logsQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={logsQuery.isLoading}
        isError={logsQuery.isError}
        onRetry={() => void logsQuery.refetch()}
        searchPlaceholder="Search by artisan, WO, product..."
        exportFilename="artisanflow-worklogs"
        savedViews={[
          { id: 'pending', label: 'Pending Approval', search: 'pending' },
          { id: 'disputed', label: 'Disputed Logs', search: 'disputed' },
        ]}
        bulkActions={(selected, clear) => (
          <Button
            size="sm"
            icon={<Check className="h-4 w-4" />}
            onClick={() => {
              bulkApprove.mutate(selected.map((s) => String(s.id)));
              clear();
            }}
          >
            Approve Selected ({selected.length})
          </Button>
        )}
      />
    </div>
  );
}

export function PieceRateCatalogPage() {
  const rates = [
    { id: 'PR-1', craft: 'Handloom', item: 'Kanchipuram Korvai Pure Silk Saree', stage: 'Weaving', rate: 1400, effective: '01 Oct 2026', bonus: '+₹150 Grade A' },
    { id: 'PR-2', craft: 'Handloom', item: 'Natural Indigo Cotton Stole', stage: 'Dyeing', rate: 140, effective: '01 Oct 2026', bonus: '+₹25 Zero-Defect' },
    { id: 'PR-3', craft: 'Pottery', item: 'Molela Devnarayan Plaque', stage: 'Carving & Shaping', rate: 290, effective: '15 Sep 2026', bonus: '+₹50 Kiln Yield >95%' },
    { id: 'PR-4', craft: 'Woodcraft', item: 'Channapatna Stacking Rings', stage: 'Lacquer Turning', rate: 110, effective: '01 Nov 2026', bonus: '+₹20 Export Finish' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Piece-Rate Catalog & Bonus Rules"
        subtitle="Effective-dated unit rates per craft stage and quality incentives."
        breadcrumbs={[
          { label: 'Work Logs', to: '/app/worklogs' },
          { label: 'Piece-Rate Catalog' },
        ]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rates.map((r) => (
          <Card key={r.id}>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold text-secondary">{r.craft} • {r.stage}</div>
                <h2 className="font-display text-lg font-bold text-ink">{r.item}</h2>
                <p className="text-xs text-ink-muted">Effective {r.effective}</p>
              </div>
              <div className="text-right">
                <div className="font-display text-2xl font-bold text-primary tabular-nums">
                  <CurrencyDisplay amount={r.rate} />
                </div>
                <StatusChip tone="success" label={r.bonus} />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
