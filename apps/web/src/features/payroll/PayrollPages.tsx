import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, Calculator, CheckCircle2, IndianRupee, Printer } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AdvanceRecord, PaymentRun, PayPeriod, PayrollLine } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  CurrencyDisplay,
  DataTable,
  DateDisplay,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastSuccess,
} from '@/design-system';

export function PayPeriodsPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();

  const periodsQuery = useQuery({
    queryKey: ['pay-periods', clusterId],
    queryFn: () => apiRequest<PayPeriod[]>(`/pay-periods?clusterId=${clusterId}`),
  });

  const calcMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/pay-periods/${id}/calculate`, { method: 'POST' }),
    onSuccess: () => {
      toastSuccess('Payroll recalculated', 'Piece-rate logs and deductions updated to nearest paisa.');
      void queryClient.invalidateQueries({ queryKey: ['pay-periods'] });
    },
  });

  if (periodsQuery.isLoading) return <SkeletonCardGrid count={3} />;
  if (periodsQuery.isError) return <ErrorState onRetry={() => void periodsQuery.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll & Wage Periods"
        subtitle="Weekly, fortnightly, and per-order settlements with transparent line-by-line breakdowns."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Payroll' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/payroll/advances">
              <Button variant="outline">Advances &amp; Savings</Button>
            </Link>
            <Link to="/app/payroll/runs">
              <Button variant="outline">Payment Runs</Button>
            </Link>
          </div>
        }
        primaryAction={
          <Link to="/app/payroll/runs">
            <Button icon={<IndianRupee className="h-4 w-4" />}>Batch Payouts</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(periodsQuery.data ?? []).map((p) => (
          <Card key={p.id} className="flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">{p.label}</h2>
                  <p className="text-xs text-ink-muted capitalize">
                    {p.frequency} • {p.artisansCount} artisans
                  </p>
                </div>
                <StatusChip tone={statusToTone(p.status)} label={p.status} />
              </div>

              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Gross Earnings</dt>
                  <dd><CurrencyDisplay amount={p.totalGross} /></dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Advances &amp; Savings</dt>
                  <dd className="text-secondary">-<CurrencyDisplay amount={p.totalDeductions} /></dd>
                </div>
                <div className="flex justify-between border-t border-border pt-1.5 font-bold text-primary">
                  <dt>Net Payable</dt>
                  <dd><CurrencyDisplay amount={p.totalNet} /></dd>
                </div>
              </dl>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <Button
                size="sm"
                variant="outline"
                icon={<Calculator className="h-3.5 w-3.5" />}
                onClick={() => calcMutation.mutate(p.id)}
              >
                Recalculate
              </Button>
              <Link to={`/app/payroll/preview/${p.id}`}>
                <Button size="sm">Preview &amp; Slips →</Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PayrollPreviewPage() {
  const { periodId } = useParams();
  const [selectedLine, setSelectedLine] = useState<PayrollLine | null>(null);

  const linesQuery = useQuery({
    queryKey: ['payroll-lines', periodId],
    queryFn: () => apiRequest<PayrollLine[]>(`/payroll/${periodId}/lines`),
  });

  const columns: ColumnDef<PayrollLine, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'memberName',
        header: 'Artisan',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-ink">{row.original.memberName}</div>
            <div className="text-xs text-ink-muted">{row.original.craftRole}</div>
          </div>
        ),
      },
      {
        accessorKey: 'grossPay',
        header: 'Gross Pay',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.grossPay} />,
      },
      {
        accessorKey: 'totalDeductions',
        header: 'Deductions',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.totalDeductions} />,
      },
      {
        accessorKey: 'netPayable',
        header: 'Net Payable',
        cell: ({ row }) => (
          <strong className="text-primary">
            <CurrencyDisplay amount={row.original.netPayable} />
          </strong>
        ),
      },
      {
        accessorKey: 'paymentMethod',
        header: 'Payout Mode',
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.paymentMethod} ({row.original.accountMasked})
          </span>
        ),
      },
      {
        id: 'exceptions',
        header: 'Flags',
        cell: ({ row }) =>
          row.original.exceptions.length > 0 ? (
            <StatusChip tone="warning" label={`${row.original.exceptions.length} alert`} />
          ) : (
            <StatusChip tone="success" label="Verified" />
          ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Payroll Preview — ${periodId}`}
        subtitle="Click any artisan row to explain every rupee and print their multilingual wage slip."
        breadcrumbs={[
          { label: 'Payroll', to: '/app/payroll/periods' },
          { label: periodId ?? 'Preview' },
        ]}
        primaryAction={
          <Link to="/app/payroll/runs">
            <Button>Proceed to Payment Run</Button>
          </Link>
        }
      />

      <DataTable
        data={(linesQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={linesQuery.isLoading}
        isError={linesQuery.isError}
        onRetry={() => void linesQuery.refetch()}
        onRowClick={(r) => setSelectedLine(r as unknown as PayrollLine)}
        exportFilename={`payroll-${periodId}`}
      />

      <Modal
        open={Boolean(selectedLine)}
        onClose={() => setSelectedLine(null)}
        title={`Wage Slip — ${selectedLine?.memberName ?? ''}`}
        subtitle={`${periodId} • Every rupee explained`}
        footer={
          <>
            <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print Wage Slip
            </Button>
            <Button onClick={() => setSelectedLine(null)}>Done</Button>
          </>
        }
      >
        {selectedLine && (
          <div className="space-y-4 text-sm">
            {selectedLine.exceptions.length > 0 && (
              <div className="rounded-card bg-warning-soft p-3 text-xs text-warning-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Exceptions: {selectedLine.exceptions.join(', ')}</span>
              </div>
            )}
            <dl className="space-y-2">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Approved Piece-Rate Earnings</dt>
                <dd><CurrencyDisplay amount={selectedLine.pieceRateEarnings} /></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Attendance / Daily Base</dt>
                <dd><CurrencyDisplay amount={selectedLine.attendanceEarnings} /></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Quality &amp; Skill Bonus</dt>
                <dd><CurrencyDisplay amount={selectedLine.bonuses} /></dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-semibold">
                <dt>Gross Pay</dt>
                <dd><CurrencyDisplay amount={selectedLine.grossPay} /></dd>
              </div>
              <div className="flex justify-between text-secondary">
                <dt>(-) Advance Installment</dt>
                <dd>-<CurrencyDisplay amount={selectedLine.advanceDeduction} /></dd>
              </div>
              <div className="flex justify-between text-secondary">
                <dt>(-) SHG Savings Contribution</dt>
                <dd>-<CurrencyDisplay amount={selectedLine.savingsContribution} /></dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-display text-lg font-bold text-primary">
                <dt>Net Payable ({selectedLine.paymentMethod})</dt>
                <dd><CurrencyDisplay amount={selectedLine.netPayable} /></dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function PaymentRunsPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [confirmRun, setConfirmRun] = useState<PaymentRun | null>(null);

  const runsQuery = useQuery({
    queryKey: ['payment-runs', clusterId],
    queryFn: () => apiRequest<PaymentRun[]>(`/payment-runs?clusterId=${clusterId}`),
  });

  const approveRun = useMutation({
    mutationFn: (id: string) => apiRequest<PaymentRun>(`/payment-runs/${id}/approve`, { method: 'POST' }),
    onSuccess: (run) => {
      toastSuccess(`Payment Run ${run.runNumber} Approved & Paid!`, `${run.artisansCount} artisans paid.`);
      setConfirmRun(null);
      void queryClient.invalidateQueries({ queryKey: ['payment-runs'] });
    },
  });

  if (runsQuery.isLoading) return <SkeletonCardGrid count={2} />;
  if (runsQuery.isError) return <ErrorState onRetry={() => void runsQuery.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Payment Runs"
        subtitle="Cluster Head approval & payout execution via UPI, Bank NEFT, and Cash receipts."
        breadcrumbs={[
          { label: 'Payroll', to: '/app/payroll/periods' },
          { label: 'Payment Runs' },
        ]}
      />

      <div className="space-y-3">
        {(runsQuery.data ?? []).map((run) => (
          <Card key={run.id} className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold text-ink">{run.runNumber}</span>
                <StatusChip tone={statusToTone(run.status)} label={run.status} />
              </div>
              <div className="text-xs text-ink-muted">
                {run.periodLabel} • {run.artisansCount} artisans • Created <DateDisplay value={run.createdAt} />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs text-ink-muted">Total Payout</div>
                <div className="font-display text-xl font-bold text-primary">
                  <CurrencyDisplay amount={run.totalAmount} />
                </div>
              </div>
              {run.status === 'Pending Approval' ? (
                <Button onClick={() => setConfirmRun(run)} icon={<CheckCircle2 className="h-4 w-4" />}>
                  Approve &amp; Pay
                </Button>
              ) : (
                <StatusChip tone="success" label="Disbursed" />
              )}
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(confirmRun)}
        onClose={() => setConfirmRun(null)}
        onConfirm={() => confirmRun && approveRun.mutate(confirmRun.id)}
        title={`Approve Payment Run ${confirmRun?.runNumber ?? ''}?`}
        description={`This will disburse wages to ${confirmRun?.artisansCount ?? 0} artisans and lock the pay period.`}
        confirmLabel="Approve & Execute Payout"
        requireTypedWord="PAY"
        loading={approveRun.isPending}
      />
    </div>
  );
}

export function AdvancesAndWelfarePage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('2000');
  const [reason, setReason] = useState('Silk yarn & loom reed maintenance');

  const advancesQuery = useQuery({
    queryKey: ['advances', clusterId],
    queryFn: () => apiRequest<AdvanceRecord[]>(`/advances?clusterId=${clusterId}`),
  });

  const createAdv = useMutation({
    mutationFn: () =>
      apiRequest<AdvanceRecord>('/advances', {
        method: 'POST',
        body: {
          memberId: 'ART-001',
          memberName: 'Meenakshi Sundaram',
          clusterId: clusterId === 'ALL' ? 'CL-01' : clusterId,
          amount: Number(amount),
          reason,
        },
      }),
    onSuccess: () => {
      toastSuccess('Advance request submitted');
      void queryClient.invalidateQueries({ queryKey: ['advances'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advances, Loans & Group Savings"
        subtitle="Transparent interest-free cluster advances and SHG welfare fund ledger."
        breadcrumbs={[
          { label: 'Payroll', to: '/app/payroll/periods' },
          { label: 'Advances & Savings' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 space-y-3">
          <CardHeader title="Active Advances & Repayment Schedules" />
          {(advancesQuery.data ?? []).map((adv) => (
            <div key={adv.id} className="flex items-center justify-between rounded-card bg-surface-alt p-3 text-sm">
              <div>
                <div className="font-semibold text-ink">{adv.memberName}</div>
                <div className="text-xs text-ink-muted">
                  {adv.reason} • Installment ₹{adv.installmentPerPeriod}/period
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-ink">
                  <CurrencyDisplay amount={adv.outstanding} /> due
                </div>
                <StatusChip tone={statusToTone(adv.status)} label={adv.status} />
              </div>
            </div>
          ))}
        </Card>

        <Card>
          <CardHeader title="Request Artisan Advance" />
          <div className="space-y-3">
            <Input label="Amount (₹)" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Input label="Purpose" value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button className="w-full" onClick={() => createAdv.mutate()} loading={createAdv.isPending}>
              Submit Advance Request
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
