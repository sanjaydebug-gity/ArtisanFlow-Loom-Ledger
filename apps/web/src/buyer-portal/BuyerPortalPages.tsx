import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingCart,
  Sparkles,
  Store,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Order, Product } from '@/api/types';
import {
  Button,
  Card,
  CardHeader,
  CraftBadge,
  CraftEmblem,
  CraftProductVisual,
  CurrencyDisplay,
  DateDisplay,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  Textarea,
  WishlistHeartButton,
  craftToEmblem,
  statusToTone,
  toastSuccess,
} from '@/design-system';

function useWishlistToggle() {
  const queryClient = useQueryClient();
  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => apiRequest<string[]>('/wishlist'),
  });

  const toggleMutation = useMutation({
    mutationFn: (productId: string) =>
      apiRequest<string[]>('/wishlist', { method: 'POST', body: { productId } }),
    onMutate: async (productId: string) => {
      await queryClient.cancelQueries({ queryKey: ['wishlist'] });
      const prev = queryClient.getQueryData<string[]>(['wishlist']) ?? [];
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      queryClient.setQueryData<string[]>(['wishlist'], next);
      return { prev, added: !exists };
    },
    onError: (_err, _pid, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['wishlist'], ctx.prev);
    },
    onSuccess: (next, productId) => {
      queryClient.setQueryData(['wishlist'], next);
      const saved = next.includes(productId);
      toastSuccess(saved ? 'Saved to wishlist' : 'Removed from wishlist');
    },
  });

  const wishlistIds = wishlistQuery.data ?? [];
  return {
    wishlistIds,
    isWishlisted: (id: string) => wishlistIds.includes(id),
    toggleWishlist: (id: string) => toggleMutation.mutate(id),
    addIfNotWishlisted: (id: string) => {
      if (!wishlistIds.includes(id)) toggleMutation.mutate(id);
    },
  };
}

export function BuyerHomePage() {
  const { data: products, isLoading } = useQuery({
    queryKey: ['buyer-catalog'],
    queryFn: () => apiRequest<Product[]>('/buyer/catalog'),
  });
  const { isWishlisted, toggleWishlist, addIfNotWishlisted } = useWishlistToggle();

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-card border border-border bg-primary text-primary-foreground shadow-card">
        <img
          src="/images/workshop-hero.jpg"
          alt="Village artisan cooperative courtyard workshop in golden sunlight"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#1A225C]/95 via-[#1A225C]/80 to-[#1A225C]/35"
        />
        <div className="relative z-10 max-w-2xl space-y-3 p-6 sm:p-8 lg:p-10">
          <StatusChip
            tone="info"
            label="GI-Certified Direct from Village Artisans"
            className="bg-white/15 text-white border-white/25"
          />
          <h1 className="font-display text-3xl sm:text-4xl font-bold drop-shadow-sm">
            Authentic Handloom, Molela Terracotta &amp; Channapatna Crafts
          </h1>
          <p className="text-sm text-white/90">
            Every order traces back to the exact village workshop, natural dye/clay batch, and
            artisan collective that crafted it. Double-tap or tap the heart on any craft to save it.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/portal/catalog">
              <Button variant="accent" size="lg" icon={<Store className="h-4 w-4" />}>
                Browse Craft Catalog
              </Button>
            </Link>
            <Link to="/trace/AF-CERT-2026001">
              <Button
                variant="outline"
                size="lg"
                icon={<QrCode className="h-4 w-4" />}
                className="bg-white/15 text-white border-white/35 hover:bg-white/25"
              >
                Sample QR Traceability
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(products ?? []).slice(0, 6).map((p) => (
            <Card key={p.id} interactive className="flex flex-col justify-between">
              <div>
                <CraftProductVisual
                  craft={p.craft}
                  alt={p.name}
                  fallbackColor={p.imagePlaceholderColor}
                  heightClass="h-44"
                  className="mb-3.5"
                  onDoubleTap={() => addIfNotWishlisted(p.id)}
                  topRight={
                    <WishlistHeartButton
                      size="sm"
                      wishlisted={isWishlisted(p.id)}
                      onToggle={() => toggleWishlist(p.id)}
                    />
                  }
                  bottomLeft={
                    <span className="rounded-pill bg-black/45 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                      {p.originVillage}
                    </span>
                  }
                />
                <Link
                  to={`/portal/product/${p.slug}`}
                  className="font-display text-lg font-bold text-ink hover:text-primary transition-colors"
                >
                  {p.name}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">Crafted by {p.artisanCredit}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <span className="font-display text-lg font-bold text-primary">
                  <CurrencyDisplay amount={p.mrp} />
                </span>
                <Link to={`/portal/product/${p.slug}`}>
                  <Button size="sm">View &amp; Order</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

const CRAFT_PILLS = [
  { id: 'ALL', label: 'All Crafts', emblem: 'loom' as const },
  { id: 'handloom', label: 'Handloom Weaving', emblem: 'loom' as const },
  { id: 'pottery', label: 'Terracotta Pottery', emblem: 'pot' as const },
  { id: 'woodcraft', label: 'Wooden Toys', emblem: 'chisel' as const },
];

export function BuyerCatalogPage() {
  const [craftFilter, setCraftFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const { data: products, isLoading, isError, refetch } = useQuery({
    queryKey: ['buyer-catalog'],
    queryFn: () => apiRequest<Product[]>('/buyer/catalog'),
  });
  const { isWishlisted, toggleWishlist, addIfNotWishlisted } = useWishlistToggle();

  const filtered = (products ?? []).filter(
    (p) =>
      (craftFilter === 'ALL' || p.craft === craftFilter) &&
      p.name.toLowerCase().includes(search.toLowerCase()),
  );

  if (isLoading) return <SkeletonCardGrid count={6} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Craft Storefront Catalog"
        subtitle="Filter by craft, GI certification, and village cluster. Double-tap a craft photo or click the heart to save."
        emblem={<CraftEmblem emblem="loom" size={22} />}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search sarees, plaques, wooden toys..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-72"
        />
        <div className="flex flex-wrap gap-2">
          {CRAFT_PILLS.map((pill) => {
            const active = craftFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCraftFilter(pill.id)}
                className={`af-press inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-surface text-ink hover:bg-surface-alt'
                }`}
              >
                <CraftEmblem emblem={pill.emblem} size={15} />
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.slice(0, 24).map((p) => (
          <Card key={p.id} interactive className="flex flex-col justify-between">
            <div>
              <CraftProductVisual
                craft={p.craft}
                alt={p.name}
                fallbackColor={p.imagePlaceholderColor}
                heightClass="h-40"
                className="mb-3"
                onDoubleTap={() => addIfNotWishlisted(p.id)}
                topRight={
                  <WishlistHeartButton
                    size="sm"
                    wishlisted={isWishlisted(p.id)}
                    onToggle={() => toggleWishlist(p.id)}
                  />
                }
                bottomLeft={
                  <span className="rounded-pill bg-black/45 px-2 py-0.5 text-[11px] backdrop-blur-sm">
                    {p.originVillage}
                  </span>
                }
              />
              <Link
                to={`/portal/product/${p.slug}`}
                className="font-display text-base font-bold text-ink hover:text-primary transition-colors"
              >
                {p.name}
              </Link>
              <p className="text-xs text-ink-muted mt-1">
                {p.artisanCredit} • {p.giTags.join(', ') || 'Handmade Certified'}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <CurrencyDisplay amount={p.mrp} className="font-display text-base font-bold text-primary" />
              <Link to={`/portal/product/${p.slug}`}>
                <Button size="sm" variant="outline">Details →</Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function BuyerProductDetailPage() {
  const { slug } = useParams();
  const queryClient = useQueryClient();
  const [qty, setQty] = useState(1);
  const { isWishlisted, toggleWishlist, addIfNotWishlisted } = useWishlistToggle();

  const { data: p, isLoading } = useQuery({
    queryKey: ['buyer-product', slug],
    queryFn: () => apiRequest<Product>(`/buyer/products/${slug}`),
  });

  const addCart = useMutation({
    mutationFn: () =>
      apiRequest('/cart', {
        method: 'POST',
        body: {
          productId: p?.id,
          variantId: p?.variants[0]?.id,
          name: p?.name,
          price: p?.mrp ?? 1000,
          qty,
        },
      }),
    onSuccess: () => {
      toastSuccess('Added to cart');
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  if (isLoading || !p) return <SkeletonCardGrid count={2} />;

  const wishlisted = isWishlisted(p.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <CraftProductVisual
        craft={p.craft}
        alt={p.name}
        fallbackColor={p.imagePlaceholderColor}
        heightClass="min-h-[300px] lg:min-h-[380px]"
        className="border border-border shadow-card"
        onDoubleTap={() => addIfNotWishlisted(p.id)}
        topRight={
          <WishlistHeartButton
            wishlisted={wishlisted}
            onToggle={() => toggleWishlist(p.id)}
          />
        }
        bottomLeft={
          <div className="space-y-0.5">
            <div className="text-[11px] uppercase tracking-wide text-white/85">
              {p.giTags.join(' • ') || 'Village Collective Craft'}
            </div>
            <div className="font-display text-xl font-bold text-white">{p.originVillage}</div>
          </div>
        }
      />

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CraftBadge emblem={craftToEmblem(p.craft)} size="md" />
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">{p.name}</h1>
              <p className="text-sm text-ink-muted">{p.localName} • Crafted by {p.artisanCredit}</p>
            </div>
          </div>
        </div>
        <div className="font-display text-3xl font-bold text-primary">
          <CurrencyDisplay amount={p.mrp} />
        </div>
        <p className="text-sm text-ink leading-relaxed">{p.description}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <div className="inline-flex items-center rounded-input border border-border bg-surface-alt p-1">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="af-press flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQty((q) => q + 1)}
              className="af-press flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <Button icon={<ShoppingCart className="h-4 w-4" />} loading={addCart.isPending} onClick={() => addCart.mutate()}>
            Add to Cart
          </Button>
          <WishlistHeartButton
            showLabel
            wishlisted={wishlisted}
            onToggle={() => toggleWishlist(p.id)}
          />
        </div>
      </Card>
    </div>
  );
}

export function BuyerCartCheckoutPage() {
  const queryClient = useQueryClient();
  const [customerName, setCustomerName] = useState('Asha Menon');
  const [gateway, setGateway] = useState('Razorpay');
  const [orderDone, setOrderDone] = useState<string | null>(null);

  const cartQuery = useQuery({
    queryKey: ['cart'],
    queryFn: () =>
      apiRequest<Array<{ productId: string; name: string; price: number; qty: number }>>('/cart'),
  });

  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ orderNumber: string; totalPaid: number }>('/checkout', {
        method: 'POST',
        body: { customerName, paymentMethod: gateway },
      }),
    onSuccess: (res) => {
      setOrderDone(res.orderNumber);
      toastSuccess(`Order ${res.orderNumber} confirmed!`);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const items = cartQuery.data ?? [];
  const total = items.reduce((a, b) => a + b.price * b.qty, 0);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-ink">Shopping Cart &amp; Checkout</h1>
      {orderDone ? (
        <Card className="text-center space-y-3" padding="lg">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <h2 className="font-display text-xl font-bold text-ink">Order Confirmed: {orderDone}</h2>
          <p className="text-sm text-ink-muted">Thank you for supporting village artisans directly.</p>
          <Link to="/portal/orders">
            <Button>Track My Orders</Button>
          </Link>
        </Card>
      ) : items.length === 0 ? (
        <Card className="text-center py-10 space-y-3">
          <p className="text-sm text-ink-muted">Your cart is empty.</p>
          <Link to="/portal/catalog">
            <Button>Browse Catalog</Button>
          </Link>
        </Card>
      ) : (
        <Card className="space-y-4">
          {items.map((item) => (
            <div key={item.productId} className="flex justify-between border-b border-border/60 pb-2 text-sm">
              <span>{item.name} × {item.qty}</span>
              <CurrencyDisplay amount={item.price * item.qty} />
            </div>
          ))}
          <div className="flex justify-between font-display text-xl font-bold text-primary">
            <span>Total</span>
            <CurrencyDisplay amount={total} />
          </div>
          <Input label="Buyer Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          <Select label="Payment Gateway (Placeholder)" value={gateway} onChange={(e) => setGateway(e.target.value)}>
            <option value="Razorpay">Razorpay (UPI / Cards / Netbanking)</option>
            <option value="PayU">PayU India</option>
            <option value="Stripe">Stripe International (USD / EUR)</option>
          </Select>
          <Button className="w-full" size="lg" onClick={() => checkoutMutation.mutate()}>
            Pay &amp; Place Order
          </Button>
        </Card>
      )}
    </div>
  );
}

export function BuyerOrdersPage() {
  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders-buyer'],
    queryFn: () => apiRequest<Order[]>('/orders?limit=10'),
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-ink">My Orders &amp; Tracking</h1>
      <div className="space-y-3">
        {(orders ?? []).slice(0, 8).map((o) => (
          <Card key={o.id} interactive className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-primary">{o.orderNumber}</div>
              <div className="text-xs text-ink-muted">
                Placed <DateDisplay value={o.orderDate} /> • Due <DateDisplay value={o.dueDate} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <CurrencyDisplay amount={o.totalAmount} className="font-bold" />
              <StatusChip tone={statusToTone(o.status)} label={o.status} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function BuyerRfqAndWishlistPage({ mode }: { mode: 'rfq' | 'wishlist' }) {
  const [notes, setNotes] = useState('');
  const { wishlistIds, toggleWishlist } = useWishlistToggle();
  const { data: catalog = [] } = useQuery({
    queryKey: ['buyer-catalog'],
    queryFn: () => apiRequest<Product[]>('/buyer/catalog'),
    enabled: mode === 'wishlist',
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2.5">
        {mode === 'wishlist' ? (
          <Heart className="h-6 w-6 fill-[#DC2626] text-[#DC2626]" />
        ) : (
          <Sparkles className="h-6 w-6 text-accent" />
        )}
        <span>{mode === 'rfq' ? 'B2B Custom / Bulk Request for Quote' : 'Saved Craft Wishlist'}</span>
      </h1>
      {mode === 'rfq' ? (
        <Card className="space-y-4">
          <Input label="Company / Boutique Name" placeholder="e.g. FabHeritage Retail" />
          <Input label="Estimated Quantity" type="number" defaultValue="50" />
          <Textarea
            label="Custom Colors, Motif, or Export Packaging Requirements"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Button
            icon={<Sparkles className="h-4 w-4" />}
            onClick={() => toastSuccess('B2B RFQ submitted to cluster coordinator')}
          >
            Submit Bulk RFQ
          </Button>
        </Card>
      ) : wishlistIds.length === 0 ? (
        <Card className="text-center py-10 space-y-3">
          <Heart className="mx-auto h-9 w-9 text-ink-muted" />
          <div className="font-display text-lg font-bold text-ink">No saved crafts yet</div>
          <p className="text-sm text-ink-muted">Tap the heart on any product to bookmark it here.</p>
          <Link to="/portal/catalog">
            <Button>Explore Craft Catalog</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {wishlistIds.map((id) => {
            const prod = catalog.find((p) => p.id === id);
            return (
              <Card key={id} interactive className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {prod ? (
                    <CraftProductVisual
                      craft={prod.craft}
                      alt={prod.name}
                      fallbackColor={prod.imagePlaceholderColor}
                      heightClass="h-20 w-28 shrink-0"
                    />
                  ) : (
                    <CraftBadge emblem="loom" size="lg" />
                  )}
                  <div>
                    <Link
                      to={`/portal/product/${prod?.slug ?? id}`}
                      className="font-display text-base font-bold text-ink hover:text-primary"
                    >
                      {prod?.name ?? `Craft Product ${id}`}
                    </Link>
                    <div className="text-xs text-ink-muted">
                      {prod ? `${prod.originVillage} • ${prod.artisanCredit}` : `ID: ${id}`}
                    </div>
                    {prod && (
                      <CurrencyDisplay amount={prod.mrp} className="mt-1 block text-sm font-bold text-primary" />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <WishlistHeartButton
                    size="sm"
                    wishlisted
                    onToggle={() => toggleWishlist(id)}
                  />
                  <Link to={`/portal/product/${prod?.slug ?? id}`}>
                    <Button size="sm" variant="outline">Open →</Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PublicTraceabilityPage() {
  const { code } = useParams();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['trace', code],
    queryFn: () =>
      apiRequest<{
        code: string;
        productName: string;
        clusterName: string;
        originVillage: string;
        artisanName: string;
        certifications: string[];
        grade: string;
        inspectedAt: string;
        materials: string[];
      }>(`/trace/${code}`),
  });

  if (isLoading) return <SkeletonCardGrid count={2} />;
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="min-h-screen bg-loom-weave py-10 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card padding="lg" className="space-y-5">
          <CraftProductVisual
            craft={
              data.clusterName.toLowerCase().includes('pot')
                ? 'pottery'
                : data.clusterName.toLowerCase().includes('wood')
                  ? 'woodcraft'
                  : 'handloom'
            }
            alt={data.productName}
            heightClass="h-44"
            bottomLeft={
              <span className="rounded-pill bg-black/50 px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
                {data.originVillage} • {data.clusterName}
              </span>
            }
          />
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-card bg-primary text-primary-foreground">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-secondary">
                  Verified Craft Provenance
                </div>
                <h1 className="font-display text-2xl font-bold text-ink">{data.productName}</h1>
              </div>
            </div>
            <StatusChip tone="success" label={`QC Grade ${data.grade}`} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-card bg-surface-alt p-3.5">
              <div className="text-xs text-ink-muted flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> Origin Cluster &amp; Village
              </div>
              <div className="mt-1 font-bold text-ink">{data.clusterName}</div>
              <div className="text-xs text-ink-muted">Village: {data.originVillage}</div>
            </div>
            <div className="rounded-card bg-surface-alt p-3.5">
              <div className="text-xs text-ink-muted flex items-center gap-1">
                <Award className="h-3.5 w-3.5" /> Artisan Attribution
              </div>
              <div className="mt-1 font-bold text-ink">{data.artisanName}</div>
              <div className="text-xs text-ink-muted">
                Inspected <DateDisplay value={data.inspectedAt} />
              </div>
            </div>
          </div>

          <div>
            <CardHeader title="Raw Materials & Certifications" />
            <div className="flex flex-wrap gap-2 mb-3">
              {data.certifications.map((c) => (
                <StatusChip key={c} tone="success" label={c} />
              ))}
            </div>
            <ul className="list-disc pl-5 text-sm text-ink-muted space-y-1">
              {data.materials.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="flex justify-between items-center border-t border-border pt-4 text-xs text-ink-muted">
            <span>Certificate Code: {data.code}</span>
            <Link to="/portal" className="font-semibold text-primary hover:underline">
              Explore Cluster Storefront →
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
