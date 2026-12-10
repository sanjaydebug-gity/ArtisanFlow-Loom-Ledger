import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, Camera, ClipboardCheck, Plus, QrCode, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { DefectRecord, QualityInspection } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  AIBadge,
  Button,
  Card,
  CardHeader,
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

export function QualityInspectionsPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [newOpen, setNewOpen] = useState(false);
  const [woNumber, setWoNumber] = useState('WO-26-0001');
  const [sampleSize, setSampleSize] = useState('10');
  const [failedCount, setFailedCount] = useState('0');
  const [grade, setGrade] = useState<'A' | 'B' | 'C' | 'Reject'>('A');
  const [visionFindings, setVisionFindings] = useState<
    Array<{ label: string; confidence: number; severity: string }>
  >([]);

  const inspQuery = useQuery({
    queryKey: ['inspections', clusterId],
    queryFn: () => apiRequest<QualityInspection[]>(`/inspections?clusterId=${clusterId}`),
  });

  const createInsp = useMutation({
    mutationFn: () =>
      apiRequest<QualityInspection>('/inspections', {
        method: 'POST',
        offlineEntityType: 'inspection',
        body: {
          clusterId: clusterId === 'ALL' ? 'CL-01' : clusterId,
          woNumber,
          sampleSize: Number(sampleSize),
          passedCount: Math.max(0, Number(sampleSize) - Number(failedCount)),
          failedCount: Number(failedCount),
          grade,
        },
      }),
    onSuccess: (created) => {
      toastSuccess(`Inspection ${created.inspectionNumber} saved`, `Grade ${created.grade}`);
      setNewOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['inspections'] });
    },
  });

  const columns: ColumnDef<QualityInspection, unknown>[] = useMemo(
    () => [
      { accessorKey: 'inspectionNumber', header: 'Inspection #' },
      { accessorKey: 'woNumber', header: 'Work Order' },
      { accessorKey: 'productName', header: 'Product' },
      {
        accessorKey: 'passedCount',
        header: 'AQL Result',
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.passedCount}/{row.original.sampleSize} passed
          </span>
        ),
      },
      {
        accessorKey: 'grade',
        header: 'Grade',
        cell: ({ row }) => (
          <StatusChip tone={statusToTone(row.original.grade)} label={`Grade ${row.original.grade}`} />
        ),
      },
      {
        accessorKey: 'certificateCode',
        header: 'Certificate',
        cell: ({ row }) =>
          row.original.certificateCode ? (
            <Link
              to={`/trace/${row.original.certificateCode}`}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary hover:underline"
            >
              <QrCode className="h-3.5 w-3.5" />
              {row.original.certificateCode}
            </Link>
          ) : (
            <span className="text-xs text-ink-muted">Rework</span>
          ),
      },
      {
        accessorKey: 'inspectedAt',
        header: 'Date',
        cell: ({ row }) => <DateDisplay value={row.original.inspectedAt} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quality Monitoring & Certificates"
        subtitle="Graded craft quality (A/B/C/Reject), AQL sampling, AI visual defect assistant, and QR certificates."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Quality' }]}
        secondaryActions={
          <Link to="/app/quality/analytics">
            <Button variant="outline">Defect Pareto &amp; Analytics</Button>
          </Link>
        }
        primaryAction={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setNewOpen(true)}>
            Start Inspection
          </Button>
        }
      />

      <DataTable
        data={(inspQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={inspQuery.isLoading}
        isError={inspQuery.isError}
        onRetry={() => void inspQuery.refetch()}
        searchPlaceholder="Search QC-26-..., grade, WO..."
        exportFilename="artisanflow-inspections"
      />

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New Quality Inspection"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createInsp.mutate()} loading={createInsp.isPending}>
              Complete &amp; Issue Grade
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Work Order #" value={woNumber} onChange={(e) => setWoNumber(e.target.value)} />
            <Input label="Sample Size (AQL)" type="number" value={sampleSize} onChange={(e) => setSampleSize(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Failed Units" type="number" value={failedCount} onChange={(e) => setFailedCount(e.target.value)} />
            <Select label="Overall Grade" value={grade} onChange={(e) => setGrade(e.target.value as 'A')}>
              <option value="A">Grade A (Export / Premium)</option>
              <option value="B">Grade B (Domestic Retail)</option>
              <option value="C">Grade C (Seconds / Rework)</option>
              <option value="Reject">Reject</option>
            </Select>
          </div>

          <div className="rounded-card border border-dashed border-border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Camera className="h-4 w-4 text-primary" />
                <span>AI Visual Quality Assistant</span>
              </div>
              <Button
                size="sm"
                variant="accent"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={async () => {
                  const res = await apiRequest<{
                    findings: Array<{ label: string; confidence: number; severity: string }>;
                  }>('/ai/vision/defects', { method: 'POST' });
                  setVisionFindings(res.findings);
                }}
              >
                Scan Photo for Defects
              </Button>
            </div>

            {visionFindings.length > 0 && (
              <div className="space-y-2">
                {visionFindings.map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center justify-between rounded-input bg-surface-alt p-2.5 text-xs"
                  >
                    <span className="font-medium text-ink">{f.label}</span>
                    <AIBadge
                      confidence={f.confidence}
                      explanation="Detected visual variance in weave/surface texture. Inspector confirms or dismisses."
                      dataUsed={['Workshop camera frame', 'Craft defect reference library']}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function QualityAnalyticsPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data: defects, isLoading, isError, refetch } = useQuery({
    queryKey: ['defects', clusterId],
    queryFn: () => apiRequest<DefectRecord[]>(`/defects?clusterId=${clusterId}`),
  });

  const paretoData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of defects ?? []) {
      counts.set(d.defectType, (counts.get(d.defectType) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [defects]);

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Defect Pareto & Root-Cause Analytics"
        subtitle="210+ defect records analyzed by craft stage, material lot, and root cause."
        breadcrumbs={[
          { label: 'Quality', to: '/app/quality/inspections' },
          { label: 'Analytics' },
        ]}
      />

      <Card>
        <CardHeader
          title="Top Defect Types (Pareto)"
          icon={<ClipboardCheck className="h-5 w-5" />}
        />
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={paretoData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DED0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#B5532E" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(defects ?? []).slice(0, 8).map((d) => (
          <Card key={d.id}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-semibold text-ink">{d.defectType}</div>
                <div className="text-xs text-ink-muted">
                  Stage: {d.stage} • Root cause: {d.rootCause}
                </div>
              </div>
              <StatusChip tone={statusToTone(d.severity)} label={d.severity} />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <StatusChip tone={statusToTone(d.status)} label={d.status} />
              <span className="inline-flex items-center gap-1 text-primary font-medium">
                <Award className="h-3.5 w-3.5" /> Rework Ticket Ready
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
