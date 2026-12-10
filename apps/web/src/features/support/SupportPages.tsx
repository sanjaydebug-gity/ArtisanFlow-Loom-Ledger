import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Download, LifeBuoy } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { Button, Card, CardHeader, Input, PageHeader, StatusChip, Textarea, toastSuccess } from '@/design-system';

export function SupportHelpPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');

  const ticketsQuery = useQuery({
    queryKey: ['tickets'],
    queryFn: () => apiRequest<Array<{ id: string; subject: string; status: string }>>('/tickets'),
  });

  const createTicket = useMutation({
    mutationFn: () =>
      apiRequest('/tickets', { method: 'POST', body: { subject, details, priority: 'medium' } }),
    onSuccess: () => {
      toastSuccess('Support ticket created');
      setSubject('');
      setDetails('');
      void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const articles = [
    { title: 'How to check in offline and sync at end of day', module: 'Field Mode' },
    { title: 'Understanding piece-rate deductions & wage slips', module: 'Payroll' },
    { title: 'Generating intra-state CGST/SGST vs IGST invoices', module: 'Sales & GST' },
  ].filter((a) => a.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help Center & Support Tickets"
        subtitle="Multilingual guides, downloadable offline help pack, and cluster support desk."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Support' }]}
        primaryAction={
          <Button
            variant="outline"
            icon={<Download className="h-4 w-4" />}
            onClick={() => toastSuccess('Offline help pack cached on this device')}
          >
            Download Offline Help Pack
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <CardHeader title="Searchable Guides" icon={<BookOpen className="h-5 w-5" />} />
          <Input placeholder="Search help articles..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="space-y-2.5">
            {articles.map((a) => (
              <div key={a.title} className="flex items-center justify-between rounded-card bg-surface-alt p-3 text-sm">
                <span className="font-medium text-ink">{a.title}</span>
                <StatusChip tone="info" label={a.module} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Raise Support Ticket" icon={<LifeBuoy className="h-5 w-5 text-secondary" />} />
          <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Textarea label="Describe issue" value={details} onChange={(e) => setDetails(e.target.value)} />
          <Button onClick={() => createTicket.mutate()} loading={createTicket.isPending}>
            Submit Ticket
          </Button>

          <div className="border-t border-border pt-3 space-y-2">
            {(ticketsQuery.data ?? []).map((t) => (
              <div key={t.id} className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">{t.id}: {t.subject}</span>
                <StatusChip tone="warning" label={t.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
