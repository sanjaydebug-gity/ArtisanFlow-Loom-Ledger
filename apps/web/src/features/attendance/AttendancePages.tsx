import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CalendarCheck2, Clock, Plus, UserCheck } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AttendanceRecord } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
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

export function AttendanceLivePage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');

  const liveQuery = useQuery({
    queryKey: ['attendance-live', clusterId],
    queryFn: () => apiRequest<AttendanceRecord[]>(`/attendance/live?clusterId=${clusterId}`),
  });

  const manualCheckIn = useMutation({
    mutationFn: () =>
      apiRequest<AttendanceRecord>('/attendance/check-in', {
        method: 'POST',
        body: {
          memberId: 'ART-002',
          memberName: manualName || 'Kavitha Natarajan',
          clusterId: clusterId === 'ALL' ? 'CL-01' : clusterId,
          workshopId: 'WS-01',
          method: 'manual',
        },
      }),
    onSuccess: () => {
      toastSuccess('Manual attendance recorded');
      setManualOpen(false);
      setManualName('');
      void queryClient.invalidateQueries({ queryKey: ['attendance-live'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const list = liveQuery.data ?? [];
  const counts = useMemo(
    () => ({
      present: list.filter((a) => a.status === 'present').length,
      late: list.filter((a) => a.status === 'late').length,
      absent: list.filter((a) => a.status === 'absent').length,
      leave: list.filter((a) => a.status === 'on_leave').length,
      anomalies: list.filter((a) => Boolean(a.anomalyFlag)).length,
    }),
    [list],
  );

  const columns: ColumnDef<AttendanceRecord, unknown>[] = useMemo(
    () => [
      { accessorKey: 'memberName', header: 'Artisan' },
      { accessorKey: 'workshopId', header: 'Workshop' },
      {
        accessorKey: 'checkInTime',
        header: 'Check-In',
        cell: ({ row }) =>
          row.original.checkInTime ? (
            <DateDisplay value={row.original.checkInTime} mode="datetime" />
          ) : (
            '—'
          ),
      },
      { accessorKey: 'method', header: 'Method' },
      {
        accessorKey: 'status',
        header: 'Status',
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
        title="Live Floor Attendance"
        subtitle="Real-time workshop presence, geo-fence checks, and offline check-in sync."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Attendance' }]}
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/attendance/heatmap">
              <Button variant="outline">90-Day Heatmap</Button>
            </Link>
            <Link to="/app/attendance/anomalies">
              <Button variant="outline" icon={<AlertTriangle className="h-4 w-4 text-warning" />}>
                Anomalies ({counts.anomalies})
              </Button>
            </Link>
          </div>
        }
        primaryAction={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setManualOpen(true)}>
            Manual Entry
          </Button>
        }
      />

      {liveQuery.isLoading ? (
        <SkeletonCardGrid count={4} />
      ) : liveQuery.isError ? (
        <ErrorState onRetry={() => void liveQuery.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Present Today</span>
                <UserCheck className="h-4 w-4 text-success" />
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
                {counts.present}
              </div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Late Arrival</span>
                <Clock className="h-4 w-4 text-warning" />
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-warning">
                {counts.late}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-ink-muted">On Approved Leave</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-primary">
                {counts.leave}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-ink-muted">Absent</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-danger">
                {counts.absent}
              </div>
            </Card>
          </div>

          <DataTable
            data={list as unknown as Record<string, unknown>[]}
            columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
            searchPlaceholder="Search present artisans..."
            exportFilename="attendance-live"
          />
        </>
      )}

      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Supervisor Manual Attendance Entry"
        footer={
          <>
            <Button variant="outline" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => manualCheckIn.mutate()} loading={manualCheckIn.isPending}>
              Save Entry
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Artisan Name"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="e.g. Kavitha Natarajan"
          />
          <Input label="Reason" defaultValue="Device battery depleted at workshop gate" />
        </div>
      </Modal>
    </div>
  );
}

export function AttendanceHeatmapPage() {
  const { data } = useQuery({
    queryKey: ['attendance-heatmap', 'ART-001'],
    queryFn: () => apiRequest<AttendanceRecord[]>('/members/ART-001/attendance'),
  });

  const cells = Array.from({ length: 90 }, (_, idx) => {
    const rec = data?.[idx % Math.max(1, data.length)];
    return { day: idx + 1, status: rec?.status ?? 'present' };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="90-Day Attendance Heatmap"
        subtitle="Seasonal presence patterns across workshops (ART-001 sample)."
        breadcrumbs={[
          { label: 'Attendance', to: '/app/attendance/live' },
          { label: '90-Day Heatmap' },
        ]}
      />
      <Card>
        <CardHeader title="Last 90 Days" icon={<CalendarCheck2 className="h-5 w-5" />} />
        <div className="grid grid-cols-15 sm:grid-cols-18 gap-1.5" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}>
          {cells.map((c) => (
            <div
              key={c.day}
              title={`Day ${c.day}: ${c.status}`}
              className={`h-6 rounded ${
                c.status === 'present'
                  ? 'bg-success/80'
                  : c.status === 'late'
                    ? 'bg-warning/80'
                    : c.status === 'on_leave'
                      ? 'bg-primary/50'
                      : 'bg-danger/60'
              }`}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AttendanceAnomaliesPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data, isLoading } = useQuery({
    queryKey: ['attendance-anomalies', clusterId],
    queryFn: () => apiRequest<AttendanceRecord[]>(`/attendance/anomalies?clusterId=${clusterId}`),
  });

  if (isLoading) return <SkeletonCardGrid count={2} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Anomaly Queue"
        subtitle="Out-of-geofence check-ins, unusually long shifts, and missed check-outs."
        breadcrumbs={[
          { label: 'Attendance', to: '/app/attendance/live' },
          { label: 'Anomalies' },
        ]}
      />
      <div className="space-y-3">
        {(data ?? []).map((a) => (
          <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-ink">{a.memberName}</div>
              <div className="text-xs text-danger">{a.anomalyFlag}</div>
            </div>
            <div className="flex items-center gap-2">
              <StatusChip tone="warning" label="Needs Verification" />
              <Button size="sm" variant="outline" onClick={() => toastSuccess('Exception verified')}>
                Approve Exception
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
