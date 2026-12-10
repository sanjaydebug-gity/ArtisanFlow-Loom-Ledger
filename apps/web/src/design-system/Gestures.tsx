import { useEffect, useState, type ReactNode } from 'react';
import { Heart } from 'lucide-react';
import type { CraftEmblemId } from '@/api/types';
import { CraftEmblem } from './CraftIcons';

/** Maps a craft key to its curated photograph/artwork under public/images/. */
export function getCraftImageUrl(craft?: string): string {
  switch (craft) {
    case 'pottery':
      return '/images/craft-pottery.svg';
    case 'woodcraft':
      return '/images/craft-woodcraft.svg';
    case 'handloom':
    default:
      return '/images/craft-handloom.jpg';
  }
}

export function craftToEmblem(craft?: string): CraftEmblemId {
  if (craft === 'pottery') return 'pot';
  if (craft === 'woodcraft') return 'chisel';
  return 'loom';
}

/**
 * Tactile Wishlist Heart button that animates with a spring pop + burst halo
 * and turns vivid crimson red when saved.
 */
export function WishlistHeartButton({
  wishlisted,
  onToggle,
  loading = false,
  size = 'md',
  showLabel = false,
  className = '',
}: {
  wishlisted: boolean;
  onToggle: () => void;
  loading?: boolean;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}) {
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(() => setAnimating(false), 520);
    return () => window.clearTimeout(t);
  }, [animating]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAnimating(true);
    onToggle();
  };

  const btnDims = showLabel
    ? 'min-h-[42px] px-4 py-2 gap-2 rounded-input'
    : size === 'sm'
      ? 'h-9 w-9 rounded-full'
      : 'h-11 w-11 rounded-full';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-pressed={wishlisted}
      aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
      title={wishlisted ? 'Saved to wishlist' : 'Save to wishlist'}
      className={`relative inline-flex items-center justify-center border font-medium af-press backdrop-blur-sm transition-all duration-200 ${btnDims} ${
        wishlisted
          ? 'border-[#FCA5A5] bg-[#FEE2E2]/95 text-[#DC2626] shadow-sm dark:border-[#B3262E] dark:bg-[#B3262E]/25 dark:text-[#FF6B6B]'
          : 'border-border bg-surface/90 text-ink-muted hover:border-[#FCA5A5] hover:bg-surface hover:text-[#DC2626]'
      } ${className}`}
    >
      {animating && wishlisted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#DC2626] af-heart-burst"
        />
      )}
      <Heart
        aria-hidden="true"
        className={`transition-colors duration-200 ${size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} ${
          wishlisted ? 'fill-[#DC2626] text-[#DC2626] dark:fill-[#FF6B6B] dark:text-[#FF6B6B]' : ''
        } ${animating ? 'af-heart-pop' : ''}`}
      />
      {showLabel && (
        <span className="text-sm font-semibold">
          {wishlisted ? 'Wishlisted' : 'Wishlist'}
        </span>
      )}
    </button>
  );
}

/**
 * Rich craft image showcase with hover zoom gesture, double-tap heart burst,
 * craft tint fallback, and corner badge slots.
 */
export function CraftProductVisual({
  craft,
  alt,
  fallbackColor = '#2E3A8C',
  heightClass = 'h-40',
  topRight,
  bottomLeft,
  bottomRight,
  onDoubleTap,
  className = '',
}: {
  craft?: string;
  alt: string;
  fallbackColor?: string;
  heightClass?: string;
  topRight?: ReactNode;
  bottomLeft?: ReactNode;
  bottomRight?: ReactNode;
  onDoubleTap?: () => void;
  className?: string;
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const src = getCraftImageUrl(craft);
  const emblem = craftToEmblem(craft);

  const handleDoubleClick = () => {
    if (!onDoubleTap) return;
    setBurstKey((k) => k + 1);
    onDoubleTap();
  };

  return (
    <div
      onDoubleClick={handleDoubleClick}
      title={onDoubleTap ? 'Double-tap to wishlist' : undefined}
      className={`group relative overflow-hidden rounded-input select-none ${heightClass} ${
        onDoubleTap ? 'cursor-pointer' : ''
      } ${className}`}
      style={{ backgroundColor: fallbackColor }}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setImgLoaded(true)}
        className={`h-full w-full object-cover af-img-zoom transition-opacity duration-300 ${
          imgLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Warm depth scrim so badges and text always remain legible */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/20"
      />

      {/* Top-left craft medallion */}
      <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-pill bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
        <CraftEmblem emblem={emblem} size={14} />
        <span className="capitalize">{craft ?? 'craft'}</span>
      </div>

      {topRight && <div className="absolute right-2.5 top-2.5 z-10">{topRight}</div>}

      {(bottomLeft || bottomRight) && (
        <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2 text-xs text-white">
          <div>{bottomLeft}</div>
          <div>{bottomRight}</div>
        </div>
      )}

      {/* Double-tap heart burst feedback */}
      {burstKey > 0 && (
        <div
          key={burstKey}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <Heart className="h-14 w-14 fill-[#DC2626] text-white drop-shadow-lg af-double-tap-heart" />
        </div>
      )}
    </div>
  );
}
