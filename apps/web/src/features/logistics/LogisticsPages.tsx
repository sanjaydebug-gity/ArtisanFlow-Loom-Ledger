import { useState } from 'react';
import { Printer, QrCode, Truck } from 'lucide-react';
import { Button, Card, CardHeader, Input, PageHeader, Select, StatusChip, toastSuccess } from '@/design-system';

export function LogisticsDispatchPage() {
  const [courier, setCourier] = useState('Delhivery');
  const [awb, setAwb] = useState('DLV892014412');

  const queue = [
    { order: 'AF-2026-0006', buyer: 'FabHeritage Retail', boxes: 4, weightKg: 28, courier: 'Delhivery', status: 'Ready to Pack' },
    { order: 'AF-2026-0018', buyer: 'Kyoto FairTrade Imports', boxes: 6, weightKg: 42, courier: 'DHL Export', status: 'Dispatched' },
    { order: 'AF-2026-0024', buyer: 'Nalli Silk Emporium', boxes: 2, weightKg: 14, courier: 'Blue Dart', status: 'Delivered' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Logistics, Packing & Dispatch"
        subtitle="Pick lists, QR box labels, courier AWB generation, and proof of delivery."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Logistics' }]}
        primaryAction={
          <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print Pick &amp; Packing List
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 space-y-3">
          <CardHeader title="Dispatch Queue" icon={<Truck className="h-5 w-5" />} />
          {queue.map((q) => (
            <div key={q.order} className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-alt p-3 text-sm">
              <div>
                <div className="font-bold text-primary">{q.order} — {q.buyer}</div>
                <div className="text-xs text-ink-muted">
                  {q.boxes} boxes • {q.weightKg} kg • {q.courier}
                </div>
              </div>
              <StatusChip tone={q.status === 'Delivered' ? 'success' : 'primary'} label={q.status} />
            </div>
          ))}
        </Card>

        <Card className="space-y-3">
          <CardHeader title="Create Shipment & QR Box Label" icon={<QrCode className="h-5 w-5" />} />
          <Select label="Courier Partner" value={courier} onChange={(e) => setCourier(e.target.value)}>
            <option value="Delhivery">Delhivery Surface/Air</option>
            <option value="Blue Dart">Blue Dart Express</option>
            <option value="India Post">India Post Speed Post</option>
          </Select>
          <Input label="AWB / Tracking #" value={awb} onChange={(e) => setAwb(e.target.value)} />
          <Button
            className="w-full"
            onClick={() => toastSuccess(`Shipment ${awb} booked with ${courier}`)}
          >
            Generate Label &amp; Dispatch
          </Button>
        </Card>
      </div>
    </div>
  );
}
