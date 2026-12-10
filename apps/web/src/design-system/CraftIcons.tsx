import type { SVGProps } from 'react';
import type { CraftEmblemId } from '@/api/types';

export interface CraftIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

export function LoomIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fillOpacity="0.1" />
      <path d="M7 4v16M12 4v16M17 4v16" />
      <path d="M3 9h18M3 15h18" />
      <path d="M8.5 12h7" strokeWidth={2.4} />
      <circle cx="8.5" cy="12" r="0.8" fill="currentColor" />
      <circle cx="15.5" cy="12" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function KilnIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M5 20h14" />
      <path d="M6 20v-6a6 6 0 0 1 12 0v6" fill="currentColor" fillOpacity="0.12" />
      <path d="M10 4h4v4h-4z" fill="currentColor" fillOpacity="0.18" />
      <path d="M10 20v-4a2 2 0 0 1 4 0v4" fill="currentColor" fillOpacity="0.25" />
      <path d="M9 11c.5-1 1.5-1 2 0s1.5 1 2 0 1.5-1 2 0" />
    </svg>
  );
}

export function DyeVatIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4 9h16l-1.5 9a2 2 0 0 1-2 1.7H7.5a2 2 0 0 1-2-1.7L4 9Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M6 12c2 1 4-1 6 0s4-1 6 0" />
      <path d="M9 5c0 1.2 1 1.8 1 3M14 4c0 1.2 1 1.8 1 3" />
    </svg>
  );
}

export function BlockPrintIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M9 4h6v4H9z" fill="currentColor" fillOpacity="0.18" />
      <rect x="4" y="8" width="16" height="9" rx="1.5" fill="currentColor" fillOpacity="0.1" />
      <path d="M4 19h16" />
      <path d="M8 11v3M12 11v3M16 11v3" />
    </svg>
  );
}

export function ChiselIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M14 4l6 6-3 3-6-6 3-3Z" fill="currentColor" fillOpacity="0.2" />
      <path d="M11 7l-6 6v5h5l6-6" fill="currentColor" fillOpacity="0.08" />
      <path d="M4 20h16" />
    </svg>
  );
}

export function NeedleIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M19 5L5 19" />
      <circle cx="17.5" cy="6.5" r="1.4" fill="currentColor" fillOpacity="0.25" />
      <path d="M18 4c3 2 2 7-2 9s-7 2-9 6" />
    </svg>
  );
}

export function PotIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M8 4h8l-1 3c3 1.5 4.5 4.5 3.5 8-.8 2.8-2.8 5-6.5 5s-5.7-2.2-6.5-5C4.5 11.5 6 8.5 9 7L8 4Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M7 13h10" />
      <path d="M9.5 16.5h5" strokeOpacity="0.6" />
    </svg>
  );
}

export function SpinningWheelIcon({ size = 24, className = '', ...props }: CraftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="9" cy="11" r="6" fill="currentColor" fillOpacity="0.1" />
      <circle cx="9" cy="11" r="1.6" fill="currentColor" fillOpacity="0.35" />
      <path d="M9 5v12M3 11h12M4.8 6.8l8.4 8.4M13.2 6.8l-8.4 8.4" />
      <path d="M3 19h18M17 19v-7l3-2" />
    </svg>
  );
}

const EMBLEM_MAP: Record<CraftEmblemId, (props: CraftIconProps) => JSX.Element> = {
  loom: LoomIcon,
  kiln: KilnIcon,
  dyeVat: DyeVatIcon,
  block: BlockPrintIcon,
  chisel: ChiselIcon,
  needle: NeedleIcon,
  pot: PotIcon,
  spinningWheel: SpinningWheelIcon,
};

const EMBLEM_TONES: Record<CraftEmblemId, string> = {
  loom: 'bg-primary/12 text-primary border-primary/25',
  dyeVat: 'bg-primary/12 text-primary border-primary/25',
  needle: 'bg-primary/12 text-primary border-primary/25',
  pot: 'bg-secondary/14 text-secondary border-secondary/25',
  kiln: 'bg-secondary/14 text-secondary border-secondary/25',
  chisel: 'bg-accent/20 text-ink border-accent/45',
  block: 'bg-accent/20 text-ink border-accent/45',
  spinningWheel: 'bg-success/14 text-success border-success/25',
};

export function CraftEmblem({
  emblem,
  size = 24,
  className = '',
}: {
  emblem: CraftEmblemId;
  size?: number;
  className?: string;
}) {
  const Icon = EMBLEM_MAP[emblem] ?? LoomIcon;
  return <Icon size={size} className={className} />;
}

/** Medallion badge wrapping a craft emblem with warm craft-tinted surface. */
export function CraftBadge({
  emblem,
  size = 'md',
  className = '',
}: {
  emblem: CraftEmblemId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-card' : 'h-10 w-10 rounded-input';
  const iconSize = size === 'sm' ? 17 : size === 'lg' ? 26 : 21;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border shadow-xs transition-transform duration-200 group-hover:scale-105 ${dims} ${EMBLEM_TONES[emblem] ?? EMBLEM_TONES.loom} ${className}`}
    >
      <CraftEmblem emblem={emblem} size={iconSize} />
    </span>
  );
}
