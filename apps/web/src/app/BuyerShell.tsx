import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, Package, ShoppingCart, Sparkles, Store } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { CraftBadge } from '@/design-system';
import { useAuthStore } from '@/stores/authStore';

export function BuyerShell() {
  const user = useAuthStore((s) => s.user);
  const { data: wishlist = [] } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => apiRequest<string[]>('/wishlist'),
  });
  const { data: cart = [] } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiRequest<Array<{ productId: string; qty: number }>>('/cart'),
  });
  const cartCount = cart.reduce((sum, item) => sum + (item.qty || 1), 0);

  return (
    <div className="min-h-screen bg-loom-weave text-ink flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <Link to="/portal" className="group flex items-center gap-2.5 af-press">
            <CraftBadge emblem="loom" size="md" />
            <div>
              <div className="font-display text-lg font-bold text-ink">ArtisanFlow Direct</div>
              <div className="text-xs text-ink-muted">Verified Village Craft Marketplace</div>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm font-medium">
            <NavLink to="/portal" end className={({ isActive }) => (isActive ? 'text-primary font-semibold' : 'text-ink-muted hover:text-ink')}>
              Home
            </NavLink>
            <NavLink to="/portal/catalog" className={({ isActive }) => (isActive ? 'text-primary font-semibold' : 'text-ink-muted hover:text-ink')}>
              Catalog
            </NavLink>
            <NavLink to="/portal/orders" className={({ isActive }) => (isActive ? 'text-primary font-semibold' : 'text-ink-muted hover:text-ink')}>
              <span className="inline-flex items-center gap-1"><Package className="h-4 w-4" /> Orders</span>
            </NavLink>
            <NavLink to="/portal/wishlist" className={({ isActive }) => (isActive ? 'text-primary font-semibold' : 'text-ink-muted hover:text-ink')}>
              <span className="inline-flex items-center gap-1.5 af-press">
                <Heart
                  className={`h-4 w-4 transition-colors ${
                    wishlist.length > 0 ? 'fill-[#DC2626] text-[#DC2626]' : ''
                  }`}
                />
                <span>Wishlist</span>
                {wishlist.length > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-pill bg-[#FEE2E2] px-1.5 text-[11px] font-bold text-[#DC2626]">
                    {wishlist.length}
                  </span>
                )}
              </span>
            </NavLink>
            <NavLink to="/portal/rfq" className={({ isActive }) => (isActive ? 'text-primary font-semibold' : 'text-ink-muted hover:text-ink')}>
              <span className="inline-flex items-center gap-1"><Sparkles className="h-4 w-4 text-accent" /> Bulk RFQ</span>
            </NavLink>
            <NavLink
              to="/portal/cart"
              className="af-press inline-flex items-center gap-1.5 rounded-pill bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="rounded-pill bg-white/25 px-1.5 py-0.5 text-[10px] font-bold">
                  {cartCount}
                </span>
              )}
            </NavLink>
            {user && user.role !== 'buyer' ? (
              <Link to="/app/dashboard" className="text-xs font-semibold text-secondary underline">
                Back to ERP
              </Link>
            ) : !user ? (
              <Link to="/login" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                <Store className="h-3.5 w-3.5" /> Sign in
              </Link>
            ) : null}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface py-6 px-4 text-center text-xs text-ink-muted">
        ArtisanFlow Traceable Craft Marketplace • GI-tagged Handloom, Terracotta &amp; Wooden Crafts
      </footer>
    </div>
  );
}
