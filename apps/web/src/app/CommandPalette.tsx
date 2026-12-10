import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { hasPermission, type ModuleKey } from '@/lib/permissions';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  to: string;
  module?: ModuleKey;
  keywords?: string;
}

const COMMAND_ITEMS: CommandItem[] = [
  { id: 'dash', label: 'Dashboard', group: 'Workspace', to: '/app/dashboard', module: 'dashboards' },
  { id: 'clusters', label: 'Clusters & Villages', group: 'Operations', to: '/app/clusters', module: 'clusters' },
  { id: 'members', label: 'Artisans Directory', group: 'Operations', to: '/app/members', module: 'members' },
  { id: 'member-new', label: 'Add New Artisan Wizard', group: 'Quick Actions', to: '/app/members/new', module: 'members' },
  { id: 'orders', label: 'Sales Orders', group: 'Sales', to: '/app/sales/orders', module: 'sales', keywords: 'AF-2026' },
  { id: 'order-new', label: 'Create Sales Order', group: 'Quick Actions', to: '/app/sales/orders/new', module: 'sales' },
  { id: 'quotes', label: 'Quotations Builder', group: 'Sales', to: '/app/sales/quotations', module: 'sales' },
  { id: 'invoices', label: 'GST Invoices', group: 'Sales', to: '/app/sales/invoices', module: 'sales' },
  { id: 'crm', label: 'Customers & Lead Pipeline', group: 'Sales', to: '/app/crm/customers', module: 'crm' },
  { id: 'catalog', label: 'Product Catalog & BOM', group: 'Catalog', to: '/app/catalog', module: 'catalog' },
  { id: 'proc', label: 'Suppliers & Purchase Orders', group: 'Supply', to: '/app/procurement/orders', module: 'procurement' },
  { id: 'inv', label: 'Inventory & Stock Movements', group: 'Supply', to: '/app/inventory', module: 'inventory' },
  { id: 'prod', label: 'Production Kanban Board', group: 'Production', to: '/app/production/board', module: 'production' },
  { id: 'gantt', label: 'Production Gantt Schedule', group: 'Production', to: '/app/production/gantt', module: 'production' },
  { id: 'qc', label: 'Quality Inspections & Defects', group: 'Quality', to: '/app/quality/inspections', module: 'quality' },
  { id: 'att', label: 'Live Attendance Floor', group: 'Workforce', to: '/app/attendance/live', module: 'attendance' },
  { id: 'worklogs', label: 'Work Logs & Piece-Rates', group: 'Workforce', to: '/app/worklogs', module: 'worklogs' },
  { id: 'payroll', label: 'Payroll & Wage Runs', group: 'Finance', to: '/app/payroll/periods', module: 'payroll' },
  { id: 'finance', label: 'Finance, Ledgers & GST', group: 'Finance', to: '/app/finance/cash-book', module: 'finance' },
  { id: 'ai', label: 'AI Assistant & Forecasts', group: 'Intelligence', to: '/app/ai/forecast', module: 'ai' },
  { id: 'field', label: 'Switch to Artisan Field Mode', group: 'Modes', to: '/field', module: 'attendance' },
  { id: 'portal', label: 'Open Buyer Portal', group: 'Modes', to: '/portal' },
  { id: 'settings', label: 'Settings & RBAC Matrix', group: 'Admin', to: '/app/settings/roles', module: 'settings' },
];

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen } = useUiStore();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMAND_ITEMS.filter((item) => {
      if (item.module && !hasPermission(user?.role, item.module, 'view', user?.customPermissions)) {
        return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, user]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global command search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-card border border-border bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-5 w-5 text-ink-muted" aria-hidden="true" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, order, artisan, or report..."
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
          />
          <kbd className="rounded border border-border bg-surface-alt px-2 py-0.5 text-xs text-ink-muted">
            ESC
          </kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto divide-y divide-border/50 p-2">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-ink-muted">
              No matching commands found.
            </li>
          ) : (
            filtered.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setCommandPaletteOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-input px-3 py-2.5 text-left text-sm hover:bg-surface-alt"
                >
                  <div>
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="ml-2 text-xs text-ink-muted">{item.group}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
