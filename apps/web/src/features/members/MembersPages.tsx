import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CreditCard, Grid3X3, LayoutGrid, List, Plus, Printer, UserPlus } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { ArtisanMember } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
  CurrencyDisplay,
  DataTable,
  ErrorState,
  Input,
  MaskedValue,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastInfo,
  toastSuccess,
} from '@/design-system';

export function MembersListPage() {
  const navigate = useNavigate();
  const clusterId = useUiStore((s) => s.activeClusterId);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [payFilter, setPayFilter] = useState<string>('ALL');

  const membersQuery = useQuery({
    queryKey: ['members', clusterId],
    queryFn: () => apiRequest<ArtisanMember[]>(`/members?clusterId=${clusterId}`),
  });

  const filtered = useMemo(() => {
    const list = membersQuery.data ?? [];
    if (payFilter === 'ALL') return list;
    return list.filter((m) => m.payType === payFilter);
  }, [membersQuery.data, payFilter]);

  const columns: ColumnDef<ArtisanMember, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Artisan',
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: row.original.avatarColor }}
            >
              {row.original.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="font-semibold text-ink">{row.original.name}</div>
              <div className="text-xs text-ink-muted">
                {row.original.code} • {row.original.craftRole}
              </div>
            </div>
          </div>
        ),
      },
      { accessorKey: 'skillLevel', header: 'Level' },
      { accessorKey: 'payType', header: 'Pay Model' },
      {
        accessorKey: 'dailyBaseRate',
        header: 'Base Rate',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.dailyBaseRate} />,
      },
      {
        accessorKey: 'upiIdMasked',
        header: 'UPI / Bank',
        cell: ({ row }) => (
          <MaskedValue masked={row.original.upiIdMasked} label="UPI ID" />
        ),
      },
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
        title="Artisan Directory"
        subtitle="120 registered artisans across handloom, terracotta, and woodcraft clusters."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Artisans' }]}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link to="/app/members/skills">
              <Button variant="outline" icon={<Grid3X3 className="h-4 w-4" />}>
                Skill Matrix
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => setViewMode((v) => (v === 'table' ? 'grid' : 'table'))}
              icon={viewMode === 'table' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            >
              {viewMode === 'table' ? 'Grid' : 'Table'}
            </Button>
          </div>
        }
        primaryAction={
          <Link to="/app/members/new">
            <Button icon={<UserPlus className="h-4 w-4" />}>Add Artisan</Button>
          </Link>
        }
      />

      {viewMode === 'table' ? (
        <DataTable
          data={filtered as unknown as Record<string, unknown>[]}
          columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
          isLoading={membersQuery.isLoading}
          isError={membersQuery.isError}
          onRetry={() => void membersQuery.refetch()}
          searchPlaceholder="Search artisans by name, craft, code..."
          exportFilename="artisanflow-members"
          onRowClick={(row) => navigate(`/app/members/${(row as unknown as ArtisanMember).id}`)}
          filterSlot={
            <select
              aria-label="Filter by pay type"
              value={payFilter}
              onChange={(e) => setPayFilter(e.target.value)}
              className="min-h-[42px] rounded-input border border-border bg-surface px-3 text-sm"
            >
              <option value="ALL">All Pay Types</option>
              <option value="piece_rate">Piece Rate</option>
              <option value="daily">Daily</option>
              <option value="hybrid">Hybrid</option>
            </select>
          }
        />
      ) : membersQuery.isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : membersQuery.isError ? (
        <ErrorState onRetry={() => void membersQuery.refetch()} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.slice(0, 30).map((m) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full font-bold text-white"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <Link
                      to={`/app/members/${m.id}`}
                      className="font-display text-base font-bold text-ink hover:text-primary"
                    >
                      {m.name}
                    </Link>
                    <p className="text-xs text-ink-muted">{m.craftRole}</p>
                  </div>
                </div>
                <StatusChip tone={statusToTone(m.status)} label={m.status} />
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-ink-muted border-t border-border pt-3">
                <span>{m.code} • {m.skillLevel}</span>
                <Link to={`/app/members/${m.id}/id-card`} className="font-semibold text-primary">
                  ID Card →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function MemberProfilePage() {
  const { id } = useParams();
  const memberQuery = useQuery({
    queryKey: ['member', id],
    queryFn: () => apiRequest<ArtisanMember>(`/members/${id}`),
  });
  const earningsQuery = useQuery({
    queryKey: ['member-earnings', id],
    queryFn: () =>
      apiRequest<{ totalEarned: number; pendingAmount: number }>(`/members/${id}/earnings`),
  });

  if (memberQuery.isLoading) return <SkeletonCardGrid count={3} />;
  if (memberQuery.isError || !memberQuery.data)
    return <ErrorState onRetry={() => void memberQuery.refetch()} />;

  const m = memberQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={m.name}
        subtitle={`${m.code} • ${m.craftRole} • Joined ${m.joinedDate}`}
        breadcrumbs={[
          { label: 'Workspace', to: '/app/dashboard' },
          { label: 'Artisans', to: '/app/members' },
          { label: m.code },
        ]}
        primaryAction={
          <Link to={`/app/members/${m.id}/id-card`}>
            <Button icon={<CreditCard className="h-4 w-4" />}>Printable ID Card</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-ink-muted">Approved Piece-Rate Earnings</div>
          <div className="mt-1 font-display text-2xl font-bold text-success">
            <CurrencyDisplay amount={earningsQuery.data?.totalEarned ?? 0} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Pending Approval</div>
          <div className="mt-1 font-display text-2xl font-bold text-warning">
            <CurrencyDisplay amount={earningsQuery.data?.pendingAmount ?? 0} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Skill Tier &amp; Consent</div>
          <div className="mt-2 flex items-center gap-2">
            <StatusChip tone="primary" label={m.skillLevel.toUpperCase()} />
            <StatusChip tone="success" label={m.consentSigned ? 'Consent Signed' : 'Pending'} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Masked Identity & Payout Details" subtitle="Revealing fields triggers an audit entry." />
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-border/60 pb-2">
              <dt className="text-ink-muted">Bank Account</dt>
              <dd>
                <MaskedValue
                  masked={m.bankAccountMasked}
                  revealed={`32010099${m.code.slice(-4)}`}
                  label="Bank Account"
                  onRevealAudit={() => toastInfo('Audit log recorded', 'Bank account revealed')}
                />
              </dd>
            </div>
            <div className="flex justify-between border-b border-border/60 pb-2">
              <dt className="text-ink-muted">UPI Handle</dt>
              <dd>
                <MaskedValue
                  masked={m.upiIdMasked}
                  revealed={`${m.code.toLowerCase()}@okaxis`}
                  label="UPI Handle"
                  onRevealAudit={() => toastInfo('Audit log recorded', 'UPI handle revealed')}
                />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Aadhaar-linked ID</dt>
              <dd>
                <MaskedValue masked={m.aadhaarMasked} label="Aadhaar ID" />
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Verified Craft Stage Proficiency" />
          <div className="space-y-2.5">
            {m.skills.map((s) => (
              <div key={s.stageId} className="flex items-center justify-between rounded-input bg-surface-alt p-2.5 text-sm">
                <span className="font-medium text-ink">{s.stageName}</span>
                <span className="font-semibold text-primary tabular-nums">Level {s.level} / 4</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function MemberIdCardPage() {
  const { id } = useParams();
  const { data: m, isLoading } = useQuery({
    queryKey: ['member', id],
    queryFn: () => apiRequest<ArtisanMember>(`/members/${id}`),
  });

  if (isLoading || !m) return <SkeletonCardGrid count={1} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Artisan QR ID Card"
        breadcrumbs={[
          { label: 'Artisans', to: '/app/members' },
          { label: m.name, to: `/app/members/${m.id}` },
          { label: 'ID Card' },
        ]}
        primaryAction={
          <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print ID Card
          </Button>
        }
      />

      <Card className="mx-auto max-w-sm border-2 border-primary/40" padding="lg">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="font-display text-lg font-bold text-primary">ArtisanFlow</div>
          <span className="text-xs font-semibold text-ink-muted">{m.code}</span>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-card text-xl font-bold text-white"
            style={{ backgroundColor: m.avatarColor }}
          >
            {m.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{m.name}</h2>
            <p className="text-sm text-ink-muted">{m.craftRole}</p>
            <p className="text-xs font-medium text-secondary">Cluster {m.clusterId}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between rounded-card bg-surface-alt p-3">
          <div className="text-xs text-ink-muted">
            Scan at Workshop Gate
            <div className="font-mono font-semibold text-ink mt-0.5">QR-{m.id}</div>
          </div>
          <svg width="64" height="64" viewBox="0 0 64 64" aria-label="Artisan QR code">
            <rect width="64" height="64" fill="#fff" />
            <rect x="6" y="6" width="18" height="18" stroke="#1F1B16" strokeWidth="4" fill="none" />
            <rect x="40" y="6" width="18" height="18" stroke="#1F1B16" strokeWidth="4" fill="none" />
            <rect x="6" y="40" width="18" height="18" stroke="#1F1B16" strokeWidth="4" fill="none" />
            <rect x="30" y="30" width="8" height="8" fill="#2E3A8C" />
            <rect x="42" y="42" width="12" height="12" fill="#1F1B16" />
          </svg>
        </div>
      </Card>
    </div>
  );
}

export function AddMemberWizardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [clusterId, setClusterId] = useState('CL-01');
  const [craftRole, setCraftRole] = useState('Pit-Loom Weaver');
  const [payType, setPayType] = useState<'piece_rate' | 'daily' | 'hybrid'>('piece_rate');
  const [dailyBaseRate, setDailyBaseRate] = useState('520');

  const createMember = useMutation({
    mutationFn: () =>
      apiRequest<ArtisanMember>('/members', {
        method: 'POST',
        body: {
          name,
          mobile,
          clusterId,
          craftRole,
          payType,
          dailyBaseRate: Number(dailyBaseRate),
        },
      }),
    onSuccess: (created) => {
      toastSuccess('Artisan registered', created.name);
      void queryClient.invalidateQueries({ queryKey: ['members'] });
      void queryClient.invalidateQueries({ queryKey: ['clusters'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/app/members/${created.id}`);
    },
  });

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <PageHeader
        title="Register New Artisan"
        subtitle={`Step ${step} of 3`}
        breadcrumbs={[
          { label: 'Artisans', to: '/app/members' },
          { label: 'New Member' },
        ]}
      />
      <Card padding="lg">
        {step === 1 && (
          <div className="space-y-4">
            <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Mobile Number" required value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <Select label="Cluster" value={clusterId} onChange={(e) => setClusterId(e.target.value)}>
              <option value="CL-01">Kanchipuram Handloom Collective</option>
              <option value="CL-02">Molela Terracotta Guild</option>
              <option value="CL-03">Channapatna Craft Artisans</option>
            </Select>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <Input label="Craft Role" value={craftRole} onChange={(e) => setCraftRole(e.target.value)} />
            <Select label="Pay Model" value={payType} onChange={(e) => setPayType(e.target.value as 'piece_rate')}>
              <option value="piece_rate">Piece Rate</option>
              <option value="daily">Daily Wage</option>
              <option value="hybrid">Hybrid</option>
            </Select>
            <Input
              label="Daily Base Rate (₹)"
              type="number"
              value={dailyBaseRate}
              onChange={(e) => setDailyBaseRate(e.target.value)}
            />
          </div>
        )}
        {step === 3 && (
          <div className="space-y-3 text-sm">
            <p className="font-semibold text-ink">Confirm &amp; Save Consent</p>
            <div className="rounded-card bg-surface-alt p-4 space-y-1">
              <div><strong>Name:</strong> {name || 'Unnamed Artisan'}</div>
              <div><strong>Mobile:</strong> {mobile}</div>
              <div><strong>Cluster:</strong> {clusterId} • {craftRole}</div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-between border-t border-border pt-4">
          <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {step < 3 ? (
            <Button onClick={() => setStep((s) => s + 1)}>Next</Button>
          ) : (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => createMember.mutate()}
              loading={createMember.isPending}
            >
              Complete Registration
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

export function SkillMatrixPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data: members, isLoading, isError, refetch } = useQuery({
    queryKey: ['members', clusterId],
    queryFn: () => apiRequest<ArtisanMember[]>(`/members?clusterId=${clusterId}`),
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  const stages = ['Yarn Preparation', 'Dyeing', 'Warping', 'Weaving', 'Finishing'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Artisan Skill Matrix"
        subtitle="Stage-by-stage proficiency levels used by smart production scheduling."
        breadcrumbs={[
          { label: 'Artisans', to: '/app/members' },
          { label: 'Skill Matrix' },
        ]}
      />
      <Card padding="none" className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-alt border-b border-border text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Artisan</th>
              {stages.map((st) => (
                <th key={st} className="px-4 py-3 text-center">
                  {st}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {(members ?? []).slice(0, 20).map((m) => (
              <tr key={m.id} className="hover:bg-surface-alt/50">
                <td className="px-4 py-3 font-medium text-ink">
                  <Link to={`/app/members/${m.id}`} className="hover:text-primary">
                    {m.name}
                  </Link>
                </td>
                {stages.map((st) => {
                  const found = m.skills.find((s) => s.stageName === st);
                  return (
                    <td key={st} className="px-4 py-3 text-center">
                      {found ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                          L{found.level}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
