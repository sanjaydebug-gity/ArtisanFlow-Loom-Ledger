import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { FileText, IndianRupee, Plus, Printer, Receipt } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Cluster, Customer, Invoice, Order, Product, Quotation } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import { calculateGST } from '@/lib/money';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  DataTable,
  DateDisplay,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastSuccess,
} from '@/design-system';

export function OrdersListPage() {
  const navigate = useNavigate();
  const clusterId = useUiStore((s) => s.activeClusterId);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const ordersQuery = useQuery({
    queryKey: ['orders', clusterId],
    queryFn: () => apiRequest<Order[]>(`/orders?clusterId=${clusterId}`),
  });

  const filtered = useMemo(() => {
    const list = ordersQuery.data ?? [];
    if (statusFilter === 'ALL') return list;
    return list.filter((o) => o.status === statusFilter);
  }, [ordersQuery.data, statusFilter]);

  const columns: ColumnDef<Order, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'orderNumber',
        header: 'Order #',
        cell: ({ row }) => (
          <div>
            <div className="font-bold text-primary">{row.original.orderNumber}</div>
            <div className="text-xs text-ink-muted">
              <DateDisplay value={row.original.orderDate} />
            </div>
          </div>
        ),
      },
      { accessorKey: 'customerName', header: 'Buyer' },
      {
        accessorKey: 'totalAmount',
        header: 'Total (incl. GST)',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.totalAmount} />,
      },
      {
        accessorKey: 'dueDate',
        header: 'Due & Risk',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <DateDisplay value={row.original.dueDate} />
            <StatusChip tone={statusToTone(row.original.riskLevel)} label={row.original.riskLevel.toUpperCase()} />
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Order Status',
        cell: ({ row }) => (
          <StatusChip tone={statusToTone(row.original.status)} label={row.original.status} />
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Orders"
        subtitle="420+ seeded domestic B2B and export orders with real-time GST & production tracking."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Orders' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/sales/quotations">
              <Button variant="outline" icon={<FileText className="h-4 w-4" />}>
                Quotations
              </Button>
            </Link>
            <Link to="/app/sales/invoices">
              <Button variant="outline" icon={<Receipt className="h-4 w-4" />}>
                GST Invoices
              </Button>
            </Link>
          </div>
        }
        primaryAction={
          <Link to="/app/sales/orders/new">
            <Button icon={<Plus className="h-4 w-4" />}>New Order</Button>
          </Link>
        }
      />

      <DataTable
        data={filtered as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isError}
        onRetry={() => void ordersQuery.refetch()}
        searchPlaceholder="Search AF-2026-..., buyer name..."
        exportFilename="artisanflow-orders"
        onRowClick={(row) => navigate(`/app/sales/orders/${(row as unknown as Order).id}`)}
        filterSlot={
          <select
            aria-label="Filter order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[42px] rounded-input border border-border bg-surface px-3 text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="In Production">In Production</option>
            <option value="Quality Check">Quality Check</option>
            <option value="Ready to Dispatch">Ready to Dispatch</option>
            <option value="Delivered">Delivered</option>
          </select>
        }
      />
    </div>
  );
}

export function CreateOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeClusterId = useUiStore((s) => s.activeClusterId);
  const [clusterId, setClusterId] = useState(activeClusterId !== 'ALL' ? activeClusterId : 'CL-01');
  const [customerId, setCustomerId] = useState('CUST-001');
  const [productId, setProductId] = useState('PROD-001');
  const [quantity, setQuantity] = useState('12');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>('normal');

  const clustersQuery = useQuery({ queryKey: ['clusters'], queryFn: () => apiRequest<Cluster[]>('/clusters') });
  const customersQuery = useQuery({ queryKey: ['customers'], queryFn: () => apiRequest<Customer[]>('/customers') });
  const productsQuery = useQuery({
    queryKey: ['products', clusterId],
    queryFn: () => apiRequest<Product[]>(`/products?clusterId=${clusterId}`),
  });
  const fallbackProductsQuery = useQuery({
    queryKey: ['products', 'ALL'],
    queryFn: () => apiRequest<Product[]>('/products'),
    enabled: productsQuery.isSuccess && (productsQuery.data?.length ?? 0) === 0,
  });

  const availableProducts =
    (productsQuery.data?.length ?? 0) > 0 ? productsQuery.data! : fallbackProductsQuery.data ?? [];

  const cluster = (clustersQuery.data ?? []).find((c) => c.id === clusterId);
  const customer = (customersQuery.data ?? []).find((c) => c.id === customerId);
  const product = availableProducts.find((p) => p.id === productId) ?? availableProducts[0];

  const qtyNum = Math.max(1, Number(quantity) || 1);
  const unitPrice = product?.wholesalePrice ?? 1200;
  const gstPreview = calculateGST({
    taxableAmount: qtyNum * unitPrice,
    gstRatePercent: product?.gstRatePercent ?? 5,
    clusterState: cluster?.state ?? 'Tamil Nadu',
    buyerState: customer?.state ?? 'Maharashtra',
    isExport: customer?.state === 'Export',
  });

  const createOrder = useMutation({
    mutationFn: () =>
      apiRequest<Order>('/orders', {
        method: 'POST',
        body: {
          clusterId,
          customerId,
          productId: product?.id ?? productId,
          quantity: qtyNum,
          priority,
        },
      }),
    onSuccess: (created) => {
      toastSuccess(`Order ${created.orderNumber} created`, 'GST invoice generated automatically.');
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['clusters'] });
      void queryClient.invalidateQueries({ queryKey: ['work-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['production-board'] });
      navigate(`/app/sales/orders/${created.id}`);
    },
  });

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="Create Sales Order"
        subtitle="Automatically applies intra-state CGST/SGST, inter-state IGST, or zero-rated Export LUT."
        breadcrumbs={[
          { label: 'Orders', to: '/app/sales/orders' },
          { label: 'Create Order' },
        ]}
      />

      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createOrder.mutate();
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Fulfilling Cluster" value={clusterId} onChange={(e) => setClusterId(e.target.value)}>
              {(clustersQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.state})
                </option>
              ))}
            </Select>
            <Select label="Customer / Buyer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {(customersQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.state})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Select label="Product" value={product?.id ?? productId} onChange={(e) => setProductId(e.target.value)}>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.wholesalePrice} ({p.gstRatePercent}% GST)
                  </option>
                ))}
              </Select>
            </div>
            <Input
              label="Quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as 'normal')}>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent (Festival / Export Deadline)</option>
          </Select>

          <Card alternate className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Taxable Subtotal</span>
              <CurrencyDisplay amount={gstPreview.taxableAmount} />
            </div>
            {gstPreview.taxType === 'INTRA_STATE' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-ink-muted">CGST ({(product?.gstRatePercent ?? 5) / 2}%)</span>
                  <CurrencyDisplay amount={gstPreview.cgst} />
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">SGST ({(product?.gstRatePercent ?? 5) / 2}%)</span>
                  <CurrencyDisplay amount={gstPreview.sgst} />
                </div>
              </>
            ) : gstPreview.taxType === 'INTER_STATE' ? (
              <div className="flex justify-between">
                <span className="text-ink-muted">IGST ({product?.gstRatePercent ?? 5}%)</span>
                <CurrencyDisplay amount={gstPreview.igst} />
              </div>
            ) : (
              <div className="flex justify-between">
                <span className="text-ink-muted">Export LUT Zero-Rated GST</span>
                <CurrencyDisplay amount={0} />
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 font-display text-lg font-bold text-primary">
              <span>Grand Total</span>
              <CurrencyDisplay amount={gstPreview.grandTotal} />
            </div>
          </Card>

          <div className="flex justify-end gap-2">
            <Link to="/app/sales/orders">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" loading={createOrder.isPending}>
              Confirm Order &amp; Generate Invoice
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => apiRequest<Order>(`/orders/${id}`),
  });

  const updateStatus = useMutation({
    mutationFn: (status: Order['status']) =>
      apiRequest<Order>(`/orders/${order?.id}/status`, { method: 'POST', body: { status } }),
    onSuccess: (updated) => {
      toastSuccess(`Order updated to ${updated.status}`);
      void queryClient.invalidateQueries({ queryKey: ['order', id] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError || !order) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Order ${order.orderNumber}`}
        subtitle={`${order.customerName} (${order.customerState}) • Placed ${order.orderDate.slice(0, 10)}`}
        breadcrumbs={[
          { label: 'Orders', to: '/app/sales/orders' },
          { label: order.orderNumber },
        ]}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print Order
            </Button>
            <Button onClick={() => updateStatus.mutate('Ready to Dispatch')}>
              Mark Ready to Dispatch
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-ink-muted">Order Total</div>
          <div className="mt-1 font-display text-2xl font-bold text-primary">
            <CurrencyDisplay amount={order.totalAmount} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Payment Collected</div>
          <div className="mt-1 font-display text-2xl font-bold text-success">
            <CurrencyDisplay amount={order.paidAmount} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Status &amp; Risk</div>
          <div className="mt-2 flex gap-2">
            <StatusChip tone={statusToTone(order.status)} label={order.status} />
            <StatusChip tone={statusToTone(order.riskLevel)} label={`Risk: ${order.riskLevel}`} />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Line Items & Production Progress" />
        <div className="space-y-3">
          {order.lines.map((line) => (
            <div key={line.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface-alt p-3.5 text-sm">
              <div>
                <div className="font-semibold text-ink">{line.productName}</div>
                <div className="text-xs text-ink-muted">
                  SKU {line.sku} • {line.variantLabel} • {line.quantity} units × ₹{line.unitPrice}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-ink">
                  <CurrencyDisplay amount={line.lineTotal} />
                </div>
                <div className="text-xs text-primary font-medium">
                  Production: {line.productionProgressPct}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function QuotationsPage() {
  const navigate = useNavigate();
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['quotations', clusterId],
    queryFn: () => apiRequest<Quotation[]>(`/quotations?clusterId=${clusterId}`),
  });

  const convert = useMutation({
    mutationFn: (id: string) => apiRequest<Order>(`/quotations/${id}/convert`, { method: 'POST' }),
    onSuccess: (order) => {
      toastSuccess(`Converted to Order ${order.orderNumber}`);
      navigate(`/app/sales/orders/${order.id}`);
    },
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotations"
        subtitle="Send GST quotes via WhatsApp or email and convert to production orders in one click."
        breadcrumbs={[{ label: 'Orders', to: '/app/sales/orders' }, { label: 'Quotations' }]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(data ?? []).slice(0, 12).map((q) => (
          <Card key={q.id}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-bold text-primary">{q.quoteNumber}</div>
                <div className="text-sm font-semibold text-ink">{q.customerName}</div>
                <div className="text-xs text-ink-muted">
                  Valid until <DateDisplay value={q.validUntil} />
                </div>
              </div>
              <StatusChip tone={statusToTone(q.status)} label={q.status} />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <span className="font-display text-lg font-bold text-ink">
                <CurrencyDisplay amount={q.totalAmount} />
              </span>
              {q.status !== 'converted' && (
                <Button size="sm" onClick={() => convert.mutate(q.id)}>
                  Convert to Order
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function InvoicesPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('UPI');

  const invQuery = useQuery({
    queryKey: ['invoices', clusterId],
    queryFn: () => apiRequest<Invoice[]>(`/invoices?clusterId=${clusterId}`),
  });

  const recordPayment = useMutation({
    mutationFn: () =>
      apiRequest<Invoice>('/payments-received', {
        method: 'POST',
        body: { invoiceId: payInv?.id, amount: Number(payAmount), mode: payMode },
      }),
    onSuccess: (updated) => {
      toastSuccess(`Payment recorded for ${updated.invoiceNumber}`);
      setPayInv(null);
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const columns: ColumnDef<Invoice, unknown>[] = useMemo(
    () => [
      { accessorKey: 'invoiceNumber', header: 'Invoice #' },
      { accessorKey: 'customerName', header: 'Buyer' },
      { accessorKey: 'customerGstin', header: 'GSTIN' },
      { accessorKey: 'taxType', header: 'GST Type' },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.totalAmount} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <StatusChip tone={statusToTone(row.original.status)} label={row.original.status} />
            {row.original.status !== 'paid' && (
              <Button
                size="sm"
                variant="outline"
                icon={<IndianRupee className="h-3.5 w-3.5" />}
                onClick={() => {
                  setPayInv(row.original);
                  setPayAmount(String(row.original.totalAmount - row.original.paidAmount));
                }}
              >
                Collect
              </Button>
            )}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST Invoices & Collections"
        subtitle="CGST/SGST/IGST breakdown, E-Way bill references, and payment reconciliation."
        breadcrumbs={[{ label: 'Orders', to: '/app/sales/orders' }, { label: 'Invoices' }]}
        primaryAction={
          <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print Summary
          </Button>
        }
      />

      <DataTable
        data={(invQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={invQuery.isLoading}
        isError={invQuery.isError}
        onRetry={() => void invQuery.refetch()}
        exportFilename="artisanflow-gst-invoices"
      />

      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment — ${payInv?.invoiceNumber ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setPayInv(null)}>
              Cancel
            </Button>
            <Button onClick={() => recordPayment.mutate()} loading={recordPayment.isPending}>
              Confirm Receipt
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Amount Received (₹)"
            type="number"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Select label="Payment Mode" value={payMode} onChange={(e) => setPayMode(e.target.value)}>
            <option value="UPI">UPI</option>
            <option value="NEFT/RTGS">NEFT / RTGS</option>
            <option value="Cash">Cash Receipt</option>
            <option value="Cheque">Cheque</option>
          </Select>
        </div>
      </Modal>
    </div>
  );
}
