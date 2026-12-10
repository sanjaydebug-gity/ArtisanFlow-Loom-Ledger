export function exportToCSV<T extends Record<string, unknown>>(
  filename: string,
  rows: T[],
  columns?: { key: keyof T; header: string }[],
): void {
  if (!rows.length) return;
  const cols =
    columns ??
    Object.keys(rows[0]).map((key) => ({
      key: key as keyof T,
      header: key,
    }));

  const escapeCell = (value: unknown) => {
    const str = value == null ? '' : String(value);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    cols.map((c) => escapeCell(c.header)).join(','),
    ...rows.map((row) => cols.map((c) => escapeCell(row[c.key])).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
