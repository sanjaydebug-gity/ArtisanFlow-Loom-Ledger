import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Moon, Send } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AppNotification } from '@/api/types';
import {
  Button,
  Card,
  CardHeader,
  DateDisplay,
  Input,
  PageHeader,
  Select,
  StatusChip,
  Textarea,
  toastSuccess,
} from '@/design-system';

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [broadcastAudience, setBroadcastAudience] = useState('All Artisans (120)');
  const [broadcastMsg, setBroadcastMsg] = useState(
    'Namaste! Week 48 wage slips are ready. Check Field Mode > Earnings.',
  );
  const [dndStart, setDndStart] = useState('21:00');

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<AppNotification[]>('/notifications'),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications, WhatsApp Templates & Broadcasts"
        subtitle="Multi-channel alerts (In-app, PWA Push, SMS, WhatsApp) with local 9 PM Do-Not-Disturb hours."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Notifications' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 space-y-3">
          <CardHeader title="Notification Center" icon={<Bell className="h-5 w-5" />} />
          {(notifQuery.data ?? []).map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-card border p-3.5 text-sm ${
                n.read ? 'border-border bg-surface' : 'border-primary/40 bg-primary/5'
              }`}
            >
              <div>
                <Link to={n.linkTo} className="font-semibold text-ink hover:text-primary">
                  {n.title}
                </Link>
                <p className="text-xs text-ink-muted">{n.body}</p>
                <span className="text-[11px] text-ink-muted">
                  <DateDisplay value={n.createdAt} mode="relative" />
                </span>
              </div>
              {!n.read ? (
                <Button size="sm" variant="outline" icon={<Check className="h-3.5 w-3.5" />} onClick={() => markRead.mutate(n.id)}>
                  Mark Read
                </Button>
              ) : (
                <StatusChip tone="neutral" label="Read" />
              )}
            </div>
          ))}
        </Card>

        <div className="space-y-4">
          <Card className="space-y-3">
            <CardHeader title="Broadcast Composer" />
            <Select label="Audience" value={broadcastAudience} onChange={(e) => setBroadcastAudience(e.target.value)}>
              <option>All Artisans (120)</option>
              <option>Kanchipuram Weavers (40)</option>
              <option>Molela Potters (40)</option>
              <option>Channapatna Woodworkers (40)</option>
            </Select>
            <Textarea
              label="WhatsApp / SMS Message"
              value={broadcastMsg}
              onChange={(e) => setBroadcastMsg(e.target.value)}
            />
            <Button
              className="w-full"
              icon={<Send className="h-4 w-4" />}
              onClick={() => toastSuccess(`Broadcast queued for ${broadcastAudience}`)}
            >
              Send Broadcast
            </Button>
          </Card>

          <Card className="space-y-3">
            <CardHeader title="Quiet Hours (DND)" icon={<Moon className="h-4 w-4" />} />
            <Input
              label="No non-critical alerts after"
              type="time"
              value={dndStart}
              onChange={(e) => setDndStart(e.target.value)}
              helpText="Default 9:00 PM IST to respect village workshop hours."
            />
            <Button size="sm" variant="outline" onClick={() => toastSuccess('Quiet hours saved')}>
              Save Quiet Hours
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
