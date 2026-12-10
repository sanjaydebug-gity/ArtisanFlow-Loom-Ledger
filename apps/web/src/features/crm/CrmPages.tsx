import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowRight, Kanban, Plus, UserCheck } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Customer, Lead } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CurrencyDisplay,
  DataTable,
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

export function CustomersPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<Customer['type']>('Retailer');
  const [state, setState] = useState('Maharashtra');
  const [gstin, setGstin] = useState('');

  const customersQuery = useQuery({
    queryKey: ['customers'],
    queryFn: () => apiRequest<Customer[]>('/customers'),
  });

  const createCustomer = useMutation({
    mutationFn: () =>
      apiRequest<Customer>('/customers', {
        method: 'POST',
        body: { name, type, state, gstin },
      }),
    onSuccess: (created) => {
      toastSuccess('Customer added', created.name);
      setCreateOpen(false);
      setName('');
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });

  const columns: ColumnDef<Customer, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Customer / Buyer',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-ink">{row.original.name}</div>
            <div className="text-xs text-ink-muted">
              {row.original.city}, {row.original.state} • {row.original.gstin}
            </div>
          </div>
        ),
      },
      { accessorKey: 'type', header: 'Segment' },
      {
        accessorKey: 'totalSpend',
        header: 'Lifetime Spend',
        cell: ({ row }) => <CurrencyDisplay amount={row.original.totalSpend} />,
      },
      {
        accessorKey: 'healthScore',
        header: 'AI Health Score',
        cell: ({ row }) => (
          <StatusChip
            tone={statusToTone(row.original.riskBand)}
            label={`${row.original.healthScore}/100 (${Math.round(row.original.reorderProbability * 100)}% reorder)`}
          />
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers & Buyers (CRM)"
        subtitle="Retailers, exporters, government emporiums, NGOs, and individual buyers."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'CRM' }]}
        secondaryActions={
          <Link to="/app/crm/leads">
            <Button variant="outline" icon={<Kanban className="h-4 w-4" />}>
              Lead Pipeline
            </Button>
          </Link>
        }
        primaryAction={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Add Customer
          </Button>
        }
      />

      <DataTable
        data={(customersQuery.data ?? []) as unknown as Record<string, unknown>[]}
        columns={columns as unknown as ColumnDef<Record<string, unknown>, unknown>[]}
        isLoading={customersQuery.isLoading}
        isError={customersQuery.isError}
        onRetry={() => void customersQuery.refetch()}
        searchPlaceholder="Search buyers, GSTIN, city..."
        exportFilename="artisanflow-customers"
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Customer"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createCustomer.mutate()} loading={createCustomer.isPending}>
              Save Customer
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Company / Buyer Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Select label="Segment" value={type} onChange={(e) => setType(e.target.value as Customer['type'])}>
            <option value="Retailer">Retailer</option>
            <option value="Wholesaler">Wholesaler</option>
            <option value="Exporter">Exporter</option>
            <option value="Government">Government</option>
            <option value="NGO">NGO</option>
            <option value="Individual">Individual</option>
          </Select>
          <Input label="State" value={state} onChange={(e) => setState(e.target.value)} />
          <Input label="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="27AABCU9603R1ZM" />
        </div>
      </Modal>
    </div>
  );
}

const LEAD_STAGES: Array<{ key: Lead['stage']; label: string }> = [
  { key: 'new_enquiry', label: 'New Enquiry' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'sample_sent', label: 'Sample Sent' },
  { key: 'quoted', label: 'Quoted' },
  { key: 'negotiating', label: 'Negotiating' },
  { key: 'won', label: 'Won' },
  { key: 'lost', label: 'Lost' },
];

export function LeadPipelinePage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const queryClient = useQueryClient();

  const leadsQuery = useQuery({
    queryKey: ['leads', clusterId],
    queryFn: () => apiRequest<Lead[]>(`/leads?clusterId=${clusterId}`),
  });

  const moveStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: Lead['stage'] }) =>
      apiRequest<Lead>(`/leads/${id}/stage`, { method: 'PATCH', body: { stage } }),
    onSuccess: (lead) => {
      toastSuccess(`Moved ${lead.companyName} to ${lead.stage}`);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  if (leadsQuery.isLoading) return <SkeletonCardGrid count={4} />;
  if (leadsQuery.isError) return <ErrorState onRetry={() => void leadsQuery.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="B2B Lead Pipeline"
        subtitle="Track samples, buyer quotes, and festival bulk negotiations."
        breadcrumbs={[
          { label: 'CRM', to: '/app/crm/customers' },
          { label: 'Lead Pipeline' },
        ]}
        primaryAction={
          <Link to="/app/crm/customers">
            <Button variant="outline" icon={<UserCheck className="h-4 w-4" />}>
              Customers Directory
            </Button>
          </Link>
        }
      />

      <div className="flex gap-4 overflow-x-auto pb-4">
        {LEAD_STAGES.map((st, idx) => {
          const items = (leadsQuery.data ?? []).filter((l) => l.stage === st.key);
          const next = LEAD_STAGES[idx + 1];
          return (
            <div key={st.key} className="w-68 shrink-0 rounded-card border border-border bg-surface-alt/60 p-3">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-ink">{st.label}</h2>
                <StatusChip tone={statusToTone(st.key)} label={String(items.length)} />
              </div>
              <div className="space-y-2.5">
                {items.map((lead) => (
                  <Card key={lead.id} padding="sm" className="space-y-2">
                    <div className="text-sm font-semibold text-ink">{lead.companyName}</div>
                    <div className="text-xs text-ink-muted">
                      {lead.segment} • <CurrencyDisplay amount={lead.estimatedValue} />
                    </div>
                    {next && st.key !== 'won' && st.key !== 'lost' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => moveStage.mutate({ id: lead.id, stage: next.key })}
                        icon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Move to {next.label}
                      </Button>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
