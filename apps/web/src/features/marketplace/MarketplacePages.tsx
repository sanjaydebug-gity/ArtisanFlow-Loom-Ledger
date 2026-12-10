import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Store } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, StatusChip, toastSuccess } from '@/design-system';

export function MarketplaceChannelsPage() {
  const [channels, setChannels] = useState([
    { id: 'CH-1', name: 'Shopify Direct Store', status: 'Connected', lastSync: '14 mins ago', mappedSkus: 48 },
    { id: 'CH-2', name: 'Amazon Karigar', status: 'Connected', lastSync: '1 hour ago', mappedSkus: 36 },
    { id: 'CH-3', name: 'Flipkart Samarth', status: 'Connected', lastSync: '2 hours ago', mappedSkus: 32 },
    { id: 'CH-4', name: 'Etsy Global Export', status: 'Attention', lastSync: 'Yesterday', mappedSkus: 18 },
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marketplace Channels & Storefront"
        subtitle="Sync inventory, pricing, and orders across Shopify, Amazon Karigar, Flipkart Samarth, and Etsy."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Marketplace' }]}
        primaryAction={
          <Link to="/portal">
            <Button icon={<Store className="h-4 w-4" />}>Open Buyer Storefront</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {channels.map((ch) => (
          <Card key={ch.id} className="space-y-3">
            <CardHeader
              title={ch.name}
              subtitle={`${ch.mappedSkus} SKUs mapped • Last sync ${ch.lastSync}`}
              action={
                <StatusChip
                  tone={ch.status === 'Connected' ? 'success' : 'warning'}
                  label={ch.status}
                />
              }
            />
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => {
                  setChannels((prev) =>
                    prev.map((c) => (c.id === ch.id ? { ...c, lastSync: 'just now', status: 'Connected' } : c)),
                  );
                  toastSuccess(`Synced catalog & stock with ${ch.name}`);
                }}
              >
                Sync Now
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
