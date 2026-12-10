import { Button, Card, CraftEmblem, StatusChip } from './index';

export default {
  title: 'Loom & Ledger/Design System',
};

export const ButtonsAndStatuses = () => (
  <div className="space-y-6 p-6 bg-canvas">
    <div className="flex flex-wrap gap-3">
      <Button variant="primary">Primary Indigo</Button>
      <Button variant="secondary">Terracotta</Button>
      <Button variant="accent">Turmeric</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="danger">Madder Danger</Button>
      <Button size="field">Field Mode (64px)</Button>
    </div>
    <div className="flex flex-wrap gap-2">
      <StatusChip tone="success" label="Paid & Verified" />
      <StatusChip tone="warning" label="Pending Approval" />
      <StatusChip tone="danger" label="Low Stock" />
      <StatusChip tone="primary" label="In Production" />
    </div>
    <Card className="flex items-center gap-4">
      <CraftEmblem emblem="loom" size={28} />
      <CraftEmblem emblem="kiln" size={28} />
      <CraftEmblem emblem="dyeVat" size={28} />
      <CraftEmblem emblem="block" size={28} />
      <CraftEmblem emblem="chisel" size={28} />
      <CraftEmblem emblem="needle" size={28} />
      <CraftEmblem emblem="pot" size={28} />
      <CraftEmblem emblem="spinningWheel" size={28} />
    </Card>
  </div>
);
