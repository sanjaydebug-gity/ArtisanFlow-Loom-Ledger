import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Plus, ShoppingCart, Truck } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { PurchaseOrder, Supplier } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  DataTable,
  DateDisplay,
  ErrorState,
  PageHeader,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastSuccess,
} from '@/design-system';

export function PurchaseOrdersPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();

  const poQuery = useQuery({
    queryKey: ['purchase-orders', clusterId],
    queryFn: () => apiRequest<PurchaseOrder[]>(`/purchase-orders?clusterId=${clusterId}`),
  });

  const approvePo = useMutation({
    mutationFn: (id: string) => apiRequest<PurchaseOrder>(`/purchase-orders/${id}/approve`, { method: 'POST' }),
    onSuccess: (po) => {
      toastSuccess(`Approved ${po.poNumber}`, 'Sent to supplier.');
      void queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
  });

  const columns: ColumnDef<PurchaseOrder, unknown>[] = useMemo(
    () => [
      { accessorKey: 'poNumber', header: 'PO #' },
      { accessorKey: 'supplierName', header: 'Supplier' },
      {
        accessorKey: 'orderDate',
        header: 'Order Date',
        cell: ({ row }) => <DateDisplay value={row.original.orderDate} />,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Amount',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.totalAmount} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <StatusChip tone={statusToTone(row.original.status)} label={row.original.status} />
            {row.original.status === 'Pending Approval' && (
              <Button size="sm" onClick={() => approvePo.mutate(row.original.id)}>
                Approve
              </Button>
            )}
          </div>
        ),
      },
    ],
    [approvePo],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Procurement & Purchase Orders"
        subtitle="POs above ₹50,000 require Cluster Head approval. Linked to GRN and three-way invoice match."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Procurement' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/procurement/suppliers">
              <Button variant="outline" icon={<Truck className="h-4 w-4" />}>
                Suppliers (25)
              </Button>
            </Link>
            <Link to="/app/procurement/suggestions">
              <Button variant="outline" icon={<ShoppingCart className="h-4 w-4" />}>
                Auto Suggestions
              </Button>
            </Link>
          </div>
        }
        primaryAction={
          <Link to="/app/procurement/suggestions">
            <Button icon={<Plus className="h-4 w-4" />}>Create PO</Button>
          </Link>
        }
      />

      <DataTable
        data={(poQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={poQuery.isLoading}
        isError={poQuery.isError}
        onRetry={() => void poQuery.refetch()}
        searchPlaceholder="Search PO #, supplier..."
        exportFilename="artisanflow-purchase-orders"
      />
    </div>
  );
}

export function SuppliersPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiRequest<Supplier[]>('/suppliers'),
  });

  const columns: ColumnDef<Supplier, unknown>[] = useMemo(
    () => [
      { accessorKey: 'name', header: 'Supplier' },
      { accessorKey: 'category', header: 'Category' },
      { accessorKey: 'state', header: 'State' },
      { accessorKey: 'gstin', header: 'GSTIN' },
      {
        accessorKey: 'leadTimeDays',
        header: 'Lead Time',
        cell: ({ row }) => <span className="tabular-nums">{row.original.leadTimeDays} days</span>,
      },
      {
        accessorKey: 'rating',
        header: 'Rating',
        cell: ({ row }) => <StatusChip tone="success" label={`${row.original.rating} ★`} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified Raw Material Suppliers"
        subtitle="25 yarn, botanical dye, clay, timber, and packaging suppliers."
        breadcrumbs={[
          { label: 'Procurement', to: '/app/procurement/orders' },
          { label: 'Suppliers' },
        ]}
      />
      <DataTable
        data={(data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        exportFilename="artisanflow-suppliers"
      />
    </div>
  );
}

export function ProcurementSuggestionsPage() {
  const queryClient = useQueryClient();
  const [createdId, setCreatedId] = useState<string | null>(null);

  const suggestionsQuery = useQuery({
    queryKey: ['procurement-suggestions'],
    queryFn: () =>
      apiRequest<
        Array<{
          materialId: string;
          materialName: string;
          clusterId: string;
          currentQty: number;
          reorderLevel: number;
          suggestedQty: number;
          estimatedCost: number;
          unit: string;
        }>
      >('/procurement/suggestions'),
  });

  const createPo = useMutation({
    mutationFn: (s: { materialId: string; clusterId: string; suggestedQty: number }) =>
      apiRequest<PurchaseOrder>('/purchase-orders', {
        method: 'POST',
        body: {
          clusterId: s.clusterId,
          supplierId: 'SUP-001',
          materialId: s.materialId,
          qty: s.suggestedQty,
        },
      }),
    onSuccess: (po) => {
      setCreatedId(po.id);
      toastSuccess(`PO ${po.poNumber} created`, po.requiresHeadApproval ? 'Queued for Cluster Head approval (> ₹50,000).' : 'Sent to supplier.');
      void queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
  });

  if (suggestionsQuery.isLoading) return <SkeletonCardGrid count={4} />;
  if (suggestionsQuery.isError) return <ErrorState onRetry={() => void suggestionsQuery.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auto-Generated Purchase Suggestions & 3-Way Match"
        subtitle="Calculated from confirmed order BOM minus current stock and supplier lead time."
        breadcrumbs={[
          { label: 'Procurement', to: '/app/procurement/orders' },
          { label: 'Suggestions' },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(suggestionsQuery.data ?? []).map((s) => (
          <Card key={s.materialId}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-ink">{s.materialName}</h2>
                <p className="text-xs text-ink-muted tabular-nums">
                  Current: {s.currentQty} {s.unit} • Reorder below: {s.reorderLevel} {s.unit}
                </p>
              </div>
              <StatusChip tone="danger" label="Low Stock" />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <div className="text-xs">
                Suggested Order: <strong>{s.suggestedQty} {s.unit}</strong> (
                <CurrencyDisplay amount={s.estimatedCost} />)
              </div>
              <Button size="sm" onClick={() => createPo.mutate(s)} loading={createPo.isPending}>
                One-Click PO
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {createdId && (
        <Card className="border-success bg-success-soft/50">
          <div className="flex items-center gap-2 text-sm font-semibold text-success-foreground">
            <CheckCircle2 className="h-5 w-5" />
            <span>Purchase Order created and linked to Procurement queue.</span>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Three-Way Match Verification (PO ↔ GRN ↔ Supplier Invoice)"
          subtitle="Highlights quantity or price discrepancies before payout."
        />
        <div className="grid grid-cols-3 gap-3 text-xs rounded-card bg-surface-alt p-3">
          <div><strong>PO-AF-26-001:</strong> 100 kg @ ₹420 = ₹42,000</div>
          <div><strong>GRN-26-001:</strong> 98 kg received (2 kg moisture loss)</div>
          <div><StatusChip tone="warning" label="Debit Note ₹840 suggested" /></div>
        </div>
      </Card>
    </div>
  );
}
