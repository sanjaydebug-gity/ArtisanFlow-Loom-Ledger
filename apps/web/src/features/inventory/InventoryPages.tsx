import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, ArrowLeftRight, Boxes, ClipboardList, Warehouse } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { RawMaterial } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  DataTable,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  toastSuccess,
} from '@/design-system';

export function InventoryOverviewPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [valuationMethod, setValuationMethod] = useState<'fifo' | 'wac'>('fifo');
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveMaterialId, setMoveMaterialId] = useState('MAT-001');
  const [moveType, setMoveType] = useState<'receive' | 'issue' | 'wastage'>('receive');
  const [moveQty, setMoveQty] = useState('25');

  const materialsQuery = useQuery({
    queryKey: ['materials', clusterId],
    queryFn: () => apiRequest<RawMaterial[]>(`/materials?clusterId=${clusterId}`),
  });

  const summaryQuery = useQuery({
    queryKey: ['stock-summary', clusterId],
    queryFn: () =>
      apiRequest<{
        totalStockValue: number;
        lowStockCount: number;
        expiryAlertCount: number;
        materialsCount: number;
      }>(`/stock/summary?clusterId=${clusterId}`),
  });

  const effectiveMaterialId =
    materialsQuery.data?.some((m) => m.id === moveMaterialId)
      ? moveMaterialId
      : (materialsQuery.data?.[0]?.id ?? moveMaterialId);

  const movementMutation = useMutation({
    mutationFn: () =>
      apiRequest<RawMaterial>('/stock-movements', {
        method: 'POST',
        offlineEntityType: 'stock_movement',
        body: { materialId: effectiveMaterialId, type: moveType, qty: Number(moveQty) },
      }),
    onSuccess: (updated) => {
      toastSuccess('Stock movement recorded', `${updated.name}: ${updated.stockQty} ${updated.unit}`);
      setMoveOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['materials'] });
      void queryClient.invalidateQueries({ queryKey: ['stock-summary'] });
    },
  });

  const columns: ColumnDef<RawMaterial, unknown>[] = useMemo(
    () => [
      { accessorKey: 'code', header: 'Code' },
      {
        accessorKey: 'name',
        header: 'Material',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-ink">{row.original.name}</div>
            <div className="text-xs text-ink-muted">
              {row.original.warehouseName} • Bin {row.original.binCode}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'stockQty',
        header: 'Available',
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {row.original.stockQty} {row.original.unit}
          </span>
        ),
      },
      {
        accessorKey: 'unitCost',
        header: valuationMethod === 'fifo' ? 'FIFO Cost' : 'WAC Cost',
        cell: ({ row }) => (
          <CurrencyDisplay
            amount={
              valuationMethod === 'fifo' ? row.original.unitCost : row.original.unitCost * 0.97
            }
          />
        ),
      },
      {
        id: 'alerts',
        header: 'Status',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.lowStock ? (
              <StatusChip tone="danger" label="Low Stock" />
            ) : (
              <StatusChip tone="success" label="Healthy" />
            )}
            {row.original.expiryAlert && (
              <StatusChip tone="warning" label={`Exp ${row.original.expiryAlert}`} />
            )}
          </div>
        ),
      },
    ],
    [valuationMethod],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Warehouse"
        subtitle="Raw material lots, finished goods, WIP, expiry alerts, and FIFO/WAC valuation."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Inventory' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/inventory/warehouses">
              <Button variant="outline" icon={<Warehouse className="h-4 w-4" />}>
                Bin Map
              </Button>
            </Link>
            <Link to="/app/inventory/cycle-counts">
              <Button variant="outline" icon={<ClipboardList className="h-4 w-4" />}>
                Cycle Count
              </Button>
            </Link>
            <Select
              aria-label="Valuation method"
              value={valuationMethod}
              onChange={(e) => setValuationMethod(e.target.value as 'fifo' | 'wac')}
              className="!min-h-[40px]"
            >
              <option value="fifo">Valuation: FIFO</option>
              <option value="wac">Valuation: Weighted Avg</option>
            </Select>
          </div>
        }
        primaryAction={
          <Button icon={<ArrowLeftRight className="h-4 w-4" />} onClick={() => setMoveOpen(true)}>
            Record Stock Movement
          </Button>
        }
      />

      {summaryQuery.isLoading ? (
        <SkeletonCardGrid count={4} />
      ) : summaryQuery.isError ? (
        <ErrorState
          message={summaryQuery.error instanceof Error ? summaryQuery.error.message : undefined}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <div className="text-xs text-ink-muted">Stock Valuation ({valuationMethod.toUpperCase()})</div>
            <div className="mt-1 font-display text-2xl font-bold text-primary">
              <CurrencyDisplay
                amount={
                  (summaryQuery.data?.totalStockValue ?? 0) * (valuationMethod === 'fifo' ? 1 : 0.97)
                }
              />
            </div>
          </Card>
          <Card>
            <div className="text-xs text-ink-muted">Low Stock Alerts</div>
            <div className="mt-1 font-display text-2xl font-bold text-danger tabular-nums">
              {summaryQuery.data?.lowStockCount ?? 0}
            </div>
          </Card>
          <Card>
            <div className="text-xs text-ink-muted">Dye &amp; Chemical Expiry Alerts</div>
            <div className="mt-1 font-display text-2xl font-bold text-warning tabular-nums">
              {summaryQuery.data?.expiryAlertCount ?? 0}
            </div>
          </Card>
          <Card>
            <div className="text-xs text-ink-muted">Tracked Raw Materials</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
              {summaryQuery.data?.materialsCount ?? 0}
            </div>
          </Card>
        </div>
      )}

      <DataTable
        data={(materialsQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={materialsQuery.isLoading}
        isError={materialsQuery.isError}
        errorMessage={materialsQuery.error instanceof Error ? materialsQuery.error.message : undefined}
        onRetry={() => void materialsQuery.refetch()}
        searchPlaceholder="Search yarn, clay, dyes, bins..."
        exportFilename="artisanflow-inventory"
        savedViews={[{ id: 'low', label: 'Low Stock Only', search: 'Low Stock' }]}
      />

      <Modal
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Record Stock Movement"
        footer={
          <>
            <Button variant="outline" onClick={() => setMoveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => movementMutation.mutate()} loading={movementMutation.isPending}>
              Save Movement
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Material"
            value={effectiveMaterialId}
            onChange={(e) => setMoveMaterialId(e.target.value)}
          >
            {(materialsQuery.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.stockQty} {m.unit})
              </option>
            ))}
          </Select>
          <Select
            label="Movement Type"
            value={moveType}
            onChange={(e) => setMoveType(e.target.value as 'receive' | 'issue' | 'wastage')}
          >
            <option value="receive">Receive from GRN</option>
            <option value="issue">Issue to Production</option>
            <option value="wastage">Wastage / Scrap</option>
          </Select>
          <Input
            label="Quantity"
            type="number"
            min="1"
            value={moveQty}
            onChange={(e) => setMoveQty(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}

export function WarehouseBinMapPage() {
  const bins = [
    { bin: 'B-A1', item: 'Mulberry Silk Yarn', qty: '145 kg', status: 'normal' },
    { bin: 'B-A2', item: 'Organic Cotton 80s', qty: '24 kg', status: 'low' },
    { bin: 'B-B1', item: 'Natural Indigo Paste', qty: '62 L', status: 'expiry' },
    { bin: 'B-C1', item: 'Banas River Clay', qty: '410 kg', status: 'normal' },
    { bin: 'B-D1', item: 'Ivory-Wood Logs', qty: '280 kg', status: 'normal' },
    { bin: 'B-D2', item: 'Shellac Flakes', qty: '12 kg', status: 'low' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouse Visual Bin Map"
        subtitle="Click any bin to inspect lot origin, expiry, and reserved stock."
        breadcrumbs={[
          { label: 'Inventory', to: '/app/inventory' },
          { label: 'Warehouses & Bins' },
        ]}
      />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {bins.map((b) => (
          <Card
            key={b.bin}
            className={
              b.status === 'low'
                ? 'border-danger/50 bg-danger-soft/30'
                : b.status === 'expiry'
                  ? 'border-warning/50 bg-warning-soft/30'
                  : ''
            }
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-primary">{b.bin}</span>
              {b.status === 'low' ? (
                <AlertTriangle className="h-4 w-4 text-danger" />
              ) : (
                <Boxes className="h-4 w-4 text-ink-muted" />
              )}
            </div>
            <div className="mt-2 font-semibold text-ink">{b.item}</div>
            <div className="text-xs text-ink-muted tabular-nums">{b.qty}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function CycleCountPage() {
  const [counted, setCounted] = useState('22');
  const systemQty = 24;
  const variance = Number(counted) - systemQty;

  return (
    <div className="space-y-6 max-w-xl">
      <PageHeader
        title="Mobile Cycle Count Session"
        subtitle="Verify physical bin count against ledger balance."
        breadcrumbs={[
          { label: 'Inventory', to: '/app/inventory' },
          { label: 'Cycle Count' },
        ]}
      />
      <Card className="space-y-4">
        <CardHeader title="Bin B-A2: Combed Organic Cotton Yarn 80s" />
        <div className="text-sm text-ink-muted">
          System Expected Quantity: <strong className="text-ink tabular-nums">{systemQty} kg</strong>
        </div>
        <Input
          label="Physical Count (kg)"
          type="number"
          value={counted}
          onChange={(e) => setCounted(e.target.value)}
        />
        <div className="text-sm">
          Variance:{' '}
          <span className={`font-bold tabular-nums ${variance < 0 ? 'text-danger' : 'text-success'}`}>
            {variance > 0 ? `+${variance}` : variance} kg
          </span>
        </div>
        <Button onClick={() => toastSuccess('Cycle count variance submitted for approval')}>
          Submit Count for Approval
        </Button>
      </Card>
    </div>
  );
}
