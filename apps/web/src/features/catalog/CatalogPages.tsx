import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackagePlus, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Product } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  AIBadge,
  Button,
  Card,
  CardHeader,
  CraftBadge,
  CraftProductVisual,
  CurrencyDisplay,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  Textarea,
  craftToEmblem,
  statusToTone,
  toastSuccess,
} from '@/design-system';

export function CatalogListPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const [search, setSearch] = useState('');

  const productsQuery = useQuery({
    queryKey: ['products', clusterId],
    queryFn: () => apiRequest<Product[]>(`/products?clusterId=${clusterId}`),
  });

  const filtered = (productsQuery.data ?? []).filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase()) ||
      p.hsnCode.includes(search),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Craft Product Catalog & BOM"
        subtitle="60 handcrafted SKUs with variants, HSN/GST rates, Bill of Materials, and margin pricing."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Catalog' }]}
        primaryAction={
          <Link to="/app/catalog/new">
            <Button icon={<PackagePlus className="h-4 w-4" />}>Add Product</Button>
          </Link>
        }
      />

      <Input
        placeholder="Filter by product name, category, or HSN code..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-md"
      />

      {productsQuery.isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : productsQuery.isError ? (
        <ErrorState onRetry={() => void productsQuery.refetch()} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card key={p.id} interactive className="flex flex-col justify-between">
              <div>
                <CraftProductVisual
                  craft={p.craft}
                  alt={p.name}
                  fallbackColor={p.imagePlaceholderColor}
                  heightClass="h-36"
                  className="mb-3"
                  topRight={
                    <span className="rounded-pill bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                      HSN {p.hsnCode} • {p.gstRatePercent}% GST
                    </span>
                  }
                />
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/app/catalog/${p.id}`}
                    className="font-display text-base font-bold text-ink hover:text-primary transition-colors"
                  >
                    {p.name}
                  </Link>
                  <StatusChip tone={statusToTone(p.lifecycle)} label={p.lifecycle} />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {p.localName} • {p.originVillage}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                <div>
                  <span className="text-ink-muted">Wholesale: </span>
                  <strong className="text-primary">
                    <CurrencyDisplay amount={p.wholesalePrice} />
                  </strong>
                </div>
                <div>
                  <span className="text-ink-muted">MRP: </span>
                  <CurrencyDisplay amount={p.mrp} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetailPage() {
  const { id } = useParams();
  const [aiCopy, setAiCopy] = useState<{ en: string; hi: string; confidence: number } | null>(null);

  const { data: p, isLoading, isError, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => apiRequest<Product>(`/products/${id}`),
  });

  if (isLoading) return <SkeletonCardGrid count={2} />;
  if (isError || !p) return <ErrorState onRetry={() => void refetch()} />;

  const totalCost = p.baseCost + p.laborCost + p.overheadCost;
  const marginPct = Math.round(((p.wholesalePrice - totalCost) / p.wholesalePrice) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title={p.name}
        subtitle={`${p.localName} • Origin: ${p.originVillage} • Artisan Credit: ${p.artisanCredit}`}
        breadcrumbs={[
          { label: 'Catalog', to: '/app/catalog' },
          { label: p.category },
        ]}
        primaryAction={
          <Button
            variant="accent"
            icon={<Sparkles className="h-4 w-4" />}
            onClick={async () => {
              const res = await apiRequest<{ en: string; hi: string; confidence: number }>(
                `/products/${p.id}/description/generate`,
                { method: 'POST' },
              );
              setAiCopy(res);
              toastSuccess('AI multilingual storytelling copy drafted');
            }}
          >
            Generate AI Story Copy
          </Button>
        }
      />

      <CraftProductVisual
        craft={p.craft}
        alt={p.name}
        fallbackColor={p.imagePlaceholderColor}
        heightClass="h-44 sm:h-52"
        className="border border-border shadow-card"
        bottomLeft={
          <div className="flex items-center gap-2">
            <CraftBadge emblem={craftToEmblem(p.craft)} size="sm" />
            <span className="font-semibold text-white">
              {p.originVillage} • Artisan Credit: {p.artisanCredit}
            </span>
          </div>
        }
        bottomRight={
          <span className="rounded-pill bg-black/45 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
            HSN {p.hsnCode} • {p.gstRatePercent}% GST
          </span>
        }
      />

      {aiCopy && (
        <Card className="border-accent/60 bg-accent/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-ink">AI Storytelling Draft (Edit before publish)</span>
            <AIBadge
              confidence={aiCopy.confidence}
              explanation="Drafted from cluster craft metadata, BOM natural materials, and artisan credit."
              dataUsed={['Product BOM', 'Village origin', 'GI tags']}
            />
          </div>
          <p className="text-sm text-ink">{aiCopy.en}</p>
          <p className="text-sm text-ink-muted">{aiCopy.hi}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Costing & Margin Breakdown" />
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Material Cost (BOM)</dt>
              <dd><CurrencyDisplay amount={p.baseCost} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Artisan Piece-Rate Labor</dt>
              <dd><CurrencyDisplay amount={p.laborCost} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Workshop Overhead</dt>
              <dd><CurrencyDisplay amount={p.overheadCost} /></dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-bold">
              <dt>Wholesale Price ({marginPct}% margin)</dt>
              <dd className="text-primary"><CurrencyDisplay amount={p.wholesalePrice} /></dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Bill of Materials (BOM) & Variants" />
          <div className="space-y-2 text-sm">
            {p.bom.map((b) => (
              <div key={b.materialId} className="flex justify-between rounded-input bg-surface-alt p-2.5">
                <span>{b.materialName}</span>
                <span className="tabular-nums font-medium">
                  {b.quantityPerUnit} {b.unit} (+{b.wastagePercent}% waste)
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {p.variants.map((v) => (
              <div key={v.id} className="flex justify-between border-b border-border/60 pb-1.5">
                <span className="font-mono font-semibold">{v.sku}</span>
                <span>{v.size} • {v.color}</span>
                <span className="tabular-nums">{v.stockAvailable} avail</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function CreateProductPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [clusterId, setClusterId] = useState('CL-01');
  const [category, setCategory] = useState('Saree');
  const [hsnCode, setHsnCode] = useState('5007');
  const [mrp, setMrp] = useState('4500');
  const [wholesalePrice, setWholesalePrice] = useState('3200');
  const [description, setDescription] = useState('');

  const createProd = useMutation({
    mutationFn: () =>
      apiRequest<Product>('/products', {
        method: 'POST',
        body: {
          name,
          clusterId,
          category,
          hsnCode,
          mrp: Number(mrp),
          wholesalePrice: Number(wholesalePrice),
          description,
        },
      }),
    onSuccess: (p) => {
      toastSuccess('Product created', p.name);
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate(`/app/catalog/${p.id}`);
    },
  });

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <PageHeader
        title="Add New Craft Product"
        breadcrumbs={[{ label: 'Catalog', to: '/app/catalog' }, { label: 'New Product' }]}
      />
      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createProd.mutate();
          }}
        >
          <Input label="Product Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Cluster" value={clusterId} onChange={(e) => setClusterId(e.target.value)}>
              <option value="CL-01">Kanchipuram Handloom</option>
              <option value="CL-02">Molela Terracotta</option>
              <option value="CL-03">Channapatna Woodcraft</option>
            </Select>
            <Input label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="HSN Code" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} />
            <Input label="Wholesale (₹)" type="number" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} />
            <Input label="MRP (₹)" type="number" value={mrp} onChange={(e) => setMrp(e.target.value)} />
          </div>
          <Textarea label="Craft Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Button type="submit" loading={createProd.isPending}>
            Save Product
          </Button>
        </form>
      </Card>
    </div>
  );
}
