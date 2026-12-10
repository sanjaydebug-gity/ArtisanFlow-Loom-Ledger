import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  PauseCircle,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

const TONE_STYLE: Record<StatusTone, string> = {
  success: 'bg-success-soft text-success-foreground border-success/30',
  warning: 'bg-warning-soft text-warning-foreground border-warning/35',
  danger: 'bg-danger-soft text-danger-foreground border-danger/30',
  info: 'bg-primary/10 text-primary border-primary/25',
  primary: 'bg-primary/15 text-primary border-primary/30',
  neutral: 'bg-surface-alt text-ink-muted border-border',
};

const DEFAULT_ICON: Record<StatusTone, ReactNode> = {
  success: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  danger: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  info: <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  primary: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  neutral: <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
};

export function StatusChip({
  tone = 'neutral',
  label,
  icon,
  className = '',
}: {
  tone?: StatusTone;
  label: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs font-semibold leading-none ${TONE_STYLE[tone]} ${className}`}
    >
      {icon ?? DEFAULT_ICON[tone]}
      <span>{label}</span>
    </span>
  );
}

export function statusToTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (
    s.includes('paid') ||
    s.includes('complete') ||
    s.includes('deliver') ||
    s.includes('approv') ||
    s.includes('accept') ||
    s.includes('active') ||
    s.includes('present') ||
    s.includes('green') ||
    s === 'a' ||
    s === 'won' ||
    s === 'low'
  ) {
    return 'success';
  }
  if (s.includes('overrid') || s.includes('dismiss')) {
    return 'neutral';
  }
  if (
    s.includes('warn') ||
    s.includes('pending') ||
    s.includes('partial') ||
    s.includes('late') ||
    s.includes('hold') ||
    s.includes('amber') ||
    s.includes('rework') ||
    s.includes('medium') ||
    s === 'b'
  ) {
    return 'warning';
  }
  if (
    s.includes('fail') ||
    s.includes('reject') ||
    s.includes('cancel') ||
    s.includes('overdue') ||
    s.includes('absent') ||
    s.includes('red') ||
    s.includes('critical') ||
    s.includes('high') ||
    s === 'lost'
  ) {
    return 'danger';
  }
  if (s.includes('progress') || s.includes('confirm') || s.includes('dispatch') || s.includes('sent')) {
    return 'primary';
  }
  return 'neutral';
}
