import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { formatINR } from '@/lib/money';
import { formatDateIST, formatDateTimeIST, formatRelativeTime } from '@/lib/dates';
import { useUiStore } from '@/stores/uiStore';

export function MaskedValue({
  masked,
  revealed,
  label,
  onRevealAudit,
}: {
  masked: string;
  revealed?: string;
  label: string;
  onRevealAudit?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const display = visible && revealed ? revealed : masked;

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
      <span>{display}</span>
      {revealed && (
        <button
          type="button"
          onClick={() => {
            if (!visible && onRevealAudit) onRevealAudit();
            setVisible((v) => !v);
          }}
          aria-label={visible ? `Hide ${label}` : `Reveal ${label}`}
          className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-surface-alt text-ink-muted hover:text-ink"
        >
          {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      )}
    </span>
  );
}

export function CurrencyDisplay({
  amount,
  decimals = 2,
  className = '',
}: {
  amount: number;
  decimals?: number;
  className?: string;
}) {
  const grouping = useUiStore((s) => s.numberGrouping);
  return (
    <span className={`tabular-nums ${className}`}>
      {formatINR(amount, { grouping, decimals })}
    </span>
  );
}

export function DateDisplay({
  value,
  mode = 'date',
  className = '',
}: {
  value: string | Date;
  mode?: 'date' | 'datetime' | 'relative';
  className?: string;
}) {
  const text =
    mode === 'datetime'
      ? formatDateTimeIST(value)
      : mode === 'relative'
        ? formatRelativeTime(value)
        : formatDateIST(value);
  return <span className={`tabular-nums ${className}`}>{text}</span>;
}
