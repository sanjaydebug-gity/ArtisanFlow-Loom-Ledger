import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  alternate?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const PADDING_MAP = {
  none: '',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  alternate = false,
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  // Omit default surface background if caller provides a custom `bg-*` class (Tailwind source order can otherwise let `bg-surface` override `bg-primary`).
  const hasCustomBg = /(?:^|\s)bg-/.test(className);
  const surfaceClass = hasCustomBg ? '' : alternate ? 'bg-surface-alt' : 'bg-surface';

  return (
    <div
      className={`rounded-card border border-border shadow-card transition-colors duration-ui ${surfaceClass} ${
        interactive ? 'af-card-interactive hover:border-primary/35' : ''
      } ${PADDING_MAP[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        {icon && <div className="mt-0.5 text-primary">{icon}</div>}
        <div>
          <h3 className="font-display text-lg font-semibold leading-snug text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
