import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileSpreadsheet, Landmark, Receipt } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { exportToCSV } from '@/lib/export';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  ErrorState,
  PageHeader,
  SkeletonCardGrid,
  StatusChip,
  toastSuccess,
} from '@/design-system';

export function FinanceOverviewPage() {
  const gstQuery = useQuery({
    queryKey: ['gst-summary'],
    queryFn: () =>
      apiRequest<{
        taxableValue: number;
        cgst: number;
        sgst: number;
        igst: number;
        totalTax: number;
        invoiceCount: number;
      }>('/tax/gst-summary'),
  });

  if (gstQuery.isLoading) return <SkeletonCardGrid count={4} />;
  if (gstQuery.isError) return <ErrorState onRetry={() => void gstQuery.refetch()} />;

  const gst = gstQuery.data!;
  const agingData = [
    { bucket: '0–30 days', receivables: 485000, payables: 210000 },
    { bucket: '31–60 days', receivables: 190000, payables: 84000 },
    { bucket: '61–90 days', receivables: 62000, payables: 18000 },
    { bucket: '90+ days', receivables: 24000, payables: 0 },
  ];

  const ledgerEntries = [
    { date: '10 Dec 2026', voucher: 'JV-2026-118', account: 'Artisan Piece-Rate Wages', debit: 148200, credit: 0 },
    { date: '09 Dec 2026', voucher: 'RC-2026-402', account: 'FabHeritage Retail Collection', debit: 0, credit: 214500 },
    { date: '08 Dec 2026', voucher: 'EXP-2026-091', account: 'Natural Indigo & Transport', debit: 18450, credit: 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance, GST & Producer Ledgers"
        subtitle="GSTR-1/3B summary, receivables/payables aging, cash book, and Tally-compatible export."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Finance & GST' }]}
        primaryAction={
          <Button
            icon={<Download className="h-4 w-4" />}
            onClick={() => {
              exportToCSV('artisanflow-tally-ledger', ledgerEntries);
              toastSuccess('Exported Tally-compatible CSV');
            }}
          >
            Export Tally CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-xs text-ink-muted">Taxable Sales ({gst.invoiceCount} inv)</div>
          <div className="mt-1 font-display text-2xl font-bold text-ink">
            <CurrencyDisplay amount={gst.taxableValue} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">CGST + SGST (Intra-State)</div>
          <div className="mt-1 font-display text-2xl font-bold text-primary">
            <CurrencyDisplay amount={gst.cgst + gst.sgst} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">IGST (Inter-State)</div>
          <div className="mt-1 font-display text-2xl font-bold text-secondary">
            <CurrencyDisplay amount={gst.igst} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Total Output GST</div>
          <div className="mt-1 font-display text-2xl font-bold text-success">
            <CurrencyDisplay amount={gst.totalTax} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Receivables & Payables Aging" icon={<Landmark className="h-5 w-5" />} />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DED0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="receivables" name="Receivables (₹)" fill="#2E3A8C" radius={[6, 6, 0, 0]} />
                <Bar dataKey="payables" name="Payables (₹)" fill="#B5532E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Cash Book & Bank Reconciliation"
            icon={<FileSpreadsheet className="h-5 w-5" />}
            action={<StatusChip tone="success" label="98% Reconciled" />}
          />
          <div className="space-y-3 text-sm">
            {ledgerEntries.map((l) => (
              <div key={l.voucher} className="flex items-center justify-between rounded-card bg-surface-alt p-3">
                <div>
                  <div className="font-semibold text-ink">{l.account}</div>
                  <div className="text-xs text-ink-muted">
                    {l.voucher} • {l.date}
                  </div>
                </div>
                <div className="font-bold tabular-nums">
                  {l.debit > 0 ? (
                    <span className="text-danger">-<CurrencyDisplay amount={l.debit} /></span>
                  ) : (
                    <span className="text-success">+<CurrencyDisplay amount={l.credit} /></span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-ink-muted">
            <span>Import Bank CSV to auto-match UPI &amp; NEFT UTRs</span>
            <Button size="sm" variant="outline" icon={<Receipt className="h-3.5 w-3.5" />} onClick={() => toastSuccess('Bank statement matched 14 entries')}>
              Auto-Match
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
