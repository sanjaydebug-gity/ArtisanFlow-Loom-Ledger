import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileBarChart2, Printer, Users } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { exportToCSV } from '@/lib/export';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  ErrorState,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  toastSuccess,
} from '@/design-system';

export function ReportsLibraryPage() {
  const [dataset, setDataset] = useState('wages');
  const [groupBy, setGroupBy] = useState('cluster');

  const standardReports = [
    { id: 'r1', title: 'Sales by Product, Customer & Region', category: 'Sales' },
    { id: 'r2', title: 'Production Output, Yield & Scrap', category: 'Production' },
    { id: 'r3', title: 'Quality Grade Mix (A/B/C/Reject)', category: 'Quality' },
    { id: 'r4', title: 'Artisan Attendance & Wages Paid', category: 'Payroll' },
    { id: 'r5', title: 'Inventory Valuation & Supplier Performance', category: 'Supply' },
    { id: 'r6', title: 'GSTR-1 & GSTR-3B Summary', category: 'Tax' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics Builder"
        subtitle="Standard operational reports, custom report builder, scheduled WhatsApp/Email delivery, and NGO impact exports."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Reports' }]}
        primaryAction={
          <Link to="/app/reports/impact">
            <Button icon={<Users className="h-4 w-4" />}>NGO &amp; Govt Impact Dashboard</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader title="Custom Report Builder" icon={<FileBarChart2 className="h-5 w-5" />} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select label="Dataset" value={dataset} onChange={(e) => setDataset(e.target.value)}>
            <option value="wages">Wages &amp; Piece-Rate Earnings</option>
            <option value="orders">Sales Orders &amp; GST</option>
            <option value="quality">Quality Inspections &amp; Defects</option>
          </Select>
          <Select label="Group By" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
            <option value="cluster">Cluster</option>
            <option value="craft">Craft Type</option>
            <option value="month">Month</option>
          </Select>
          <div className="flex items-end gap-2">
            <Button
              onClick={() => {
                exportToCSV(`artisanflow-${dataset}-by-${groupBy}`, [
                  { group: 'Kanchipuram Handloom', records: 148, totalINR: 1845000 },
                  { group: 'Molela Terracotta', records: 136, totalINR: 965000 },
                  { group: 'Channapatna Woodcraft', records: 136, totalINR: 1120000 },
                ]);
                toastSuccess('Report exported to CSV');
              }}
              icon={<Download className="h-4 w-4" />}
            >
              Run &amp; Export CSV
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {standardReports.map((r) => (
          <Card key={r.id} className="flex flex-col justify-between">
            <div>
              <StatusChip tone="primary" label={r.category} />
              <h2 className="mt-2 font-display text-base font-bold text-ink">{r.title}</h2>
            </div>
            <div className="mt-4 flex justify-between border-t border-border pt-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => toastSuccess(`Scheduled weekly WhatsApp digest for ${r.title}`)}
              >
                Schedule
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  exportToCSV(r.id, [{ report: r.title, generatedAt: new Date().toISOString() }]);
                  toastSuccess('Exported CSV');
                }}
              >
                Export CSV
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ImpactDashboardPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['impact-summary'],
    queryFn: () =>
      apiRequest<{
        totalArtisansSupported: number;
        womenParticipationPct: number;
        totalWagesDisbursedYtd: number;
        avgMonthlyIncomeUpliftPct: number;
        certifiedMasterArtisans: number;
        giTaggedClusters: number;
      }>('/impact/summary'),
  });

  if (isLoading) return <SkeletonCardGrid count={4} />;
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cluster Social & Livelihood Impact (Auditor Read-Only)"
        subtitle="Anonymized beneficiary metrics for NGO, ODOP, and Ministry compliance."
        breadcrumbs={[
          { label: 'Reports', to: '/app/reports/library' },
          { label: 'Impact Dashboard' },
        ]}
        primaryAction={
          <div className="flex gap-2">
            <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print PDF
            </Button>
            <Button
              icon={<Download className="h-4 w-4" />}
              onClick={() => {
                exportToCSV('artisanflow-anonymized-impact', [data]);
                toastSuccess('Anonymized impact CSV exported');
              }}
            >
              Export Anonymized CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-ink-muted">Artisans Supported</div>
          <div className="mt-1 font-display text-3xl font-bold text-primary tabular-nums">
            {data.totalArtisansSupported}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Women Participation</div>
          <div className="mt-1 font-display text-3xl font-bold text-success tabular-nums">
            {data.womenParticipationPct}%
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Total Wages Disbursed (YTD)</div>
          <div className="mt-1 font-display text-3xl font-bold text-secondary tabular-nums">
            <CurrencyDisplay amount={data.totalWagesDisbursedYtd} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Avg Monthly Income Uplift</div>
          <div className="mt-1 font-display text-3xl font-bold text-success tabular-nums">
            +{data.avgMonthlyIncomeUpliftPct}%
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Certified Master Artisans</div>
          <div className="mt-1 font-display text-3xl font-bold text-ink tabular-nums">
            {data.certifiedMasterArtisans}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">GI-Tagged Clusters</div>
          <div className="mt-1 font-display text-3xl font-bold text-primary tabular-nums">
            {data.giTaggedClusters}
          </div>
        </Card>
      </div>
    </div>
  );
}
