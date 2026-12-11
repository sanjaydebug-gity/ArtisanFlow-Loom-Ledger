import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowUpDown, Columns3, Download, Search } from 'lucide-react';
import { Button } from './Button';
import { EmptyState, ErrorState, SkeletonTable } from './States';
import { exportToCSV } from '@/lib/export';

export interface SavedViewOption {
  id: string;
  label: string;
  search?: string;
}

export interface DataTableProps<TData extends Record<string, unknown>> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  searchPlaceholder?: string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  exportFilename?: string;
  filterSlot?: ReactNode;
  bulkActions?: (selectedRows: TData[], clearSelection: () => void) => ReactNode;
  savedViews?: SavedViewOption[];
  pageSize?: number;
  virtualizeThreshold?: number;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData extends Record<string, unknown>>({
  data,
  columns,
  searchPlaceholder = 'Search...',
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try clearing your search or filters, or create a new record.',
  emptyActionLabel,
  onEmptyAction,
  exportFilename = 'artisanflow-export',
  filterSlot,
  bulkActions,
  savedViews,
  pageSize = 20,
  virtualizeThreshold = 200,
  onRowClick,
}: DataTableProps<TData>) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const shouldVirtualize = data.length > virtualizeThreshold;

  const table = useReactTable({
    data,
    columns,
    state: {
      globalFilter,
      sorting,
      columnVisibility,
      rowSelection,
    },
    enableRowSelection: Boolean(bulkActions),
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(shouldVirtualize ? {} : { getPaginationRowModel: getPaginationRowModel() }),
    initialState: {
      pagination: { pageSize },
    },
  });

  const rows = table.getRowModel().rows;
  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,
    overscan: 10,
    enabled: shouldVirtualize,
  });

  const selectedData = useMemo(
    () => table.getSelectedRowModel().rows.map((r) => r.original),
    [table, rowSelection],
  );

  if (isLoading) return <SkeletonTable rows={6} />;
  if (isError) return <ErrorState message={errorMessage} onRetry={onRetry} />;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-card border border-border bg-surface p-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full min-h-[42px] rounded-input border border-border bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          {savedViews && savedViews.length > 0 && (
            <select
              aria-label="Saved views"
              onChange={(e) => {
                const view = savedViews.find((v) => v.id === e.target.value);
                if (view) setGlobalFilter(view.search ?? '');
              }}
              className="min-h-[42px] rounded-input border border-border bg-surface px-3 text-sm text-ink"
            >
              <option value="">All views</option>
              {savedViews.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          )}

          {filterSlot}
        </div>

        <div className="flex items-center gap-2 relative">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setColMenuOpen((o) => !o)}
            icon={<Columns3 className="h-4 w-4" />}
          >
            Columns
          </Button>
          {colMenuOpen && (
            <div className="absolute right-24 top-11 z-30 w-52 rounded-card border border-border bg-surface p-2.5 shadow-lg space-y-1">
              {table
                .getAllLeafColumns()
                .filter((col) => col.getCanHide())
                .map((col) => (
                  <label
                    key={col.id}
                    className="flex items-center gap-2 rounded px-2 py-1 text-xs text-ink hover:bg-surface-alt cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      onChange={col.getToggleVisibilityHandler()}
                    />
                    <span className="truncate">{String(col.columnDef.header ?? col.id)}</span>
                  </label>
                ))}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportToCSV(
                exportFilename,
                rows.map((r) => r.original),
              )
            }
            icon={<Download className="h-4 w-4" />}
          >
            CSV
          </Button>
        </div>
      </div>

      {/* Bulk actions bar */}
      {bulkActions && selectedData.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm">
          <span className="font-medium text-primary">
            {selectedData.length} row{selectedData.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            {bulkActions(selectedData, () => setRowSelection({}))}
          </div>
        </div>
      )}

      {/* Table or Empty */}
      {rows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          actionLabel={emptyActionLabel}
          onAction={onEmptyAction}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div
            ref={parentRef}
            className={`overflow-x-auto ${shouldVirtualize ? 'max-h-[560px] overflow-y-auto' : ''}`}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-border bg-surface-alt text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => (
                      <th key={header.id} className="px-4 py-3 whitespace-nowrap">
                        {header.isPlaceholder ? null : (
                          <button
                            type="button"
                            disabled={!header.column.getCanSort()}
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 font-semibold hover:text-ink disabled:cursor-default"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {header.column.getCanSort() && (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>

              <tbody className="divide-y divide-border/70">
                {shouldVirtualize ? (
                  <>
                    {rowVirtualizer.getVirtualItems().length > 0 && (
                      <tr style={{ height: rowVirtualizer.getVirtualItems()[0].start }}>
                        <td colSpan={columns.length} />
                      </tr>
                    )}
                    {rowVirtualizer.getVirtualItems().map((vRow) => {
                      const row = rows[vRow.index];
                      return (
                        <tr
                          key={row.id}
                          onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                          className={`hover:bg-surface-alt/60 transition-colors ${
                            onRowClick ? 'cursor-pointer' : ''
                          }`}
                        >
                          {row.getVisibleCells().map((cell) => (
                            <td key={cell.id} className="px-4 py-3 align-middle text-ink">
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </>
                ) : (
                  rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                      className={`hover:bg-surface-alt/60 transition-colors ${
                        onRowClick ? 'cursor-pointer' : ''
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3 align-middle text-ink">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!shouldVirtualize && table.getPageCount() > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs text-ink-muted">
              <span className="tabular-nums">
                Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} (
                {table.getFilteredRowModel().rows.length} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
