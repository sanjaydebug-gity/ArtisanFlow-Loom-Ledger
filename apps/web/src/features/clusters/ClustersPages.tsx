import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Plus, ShieldCheck, Users, Warehouse } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { Cluster, Village, Workshop } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import {
  Button,
  Card,
  CardHeader,
  CraftBadge,
  CraftEmblem,
  CraftProductVisual,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCardGrid,
  StatusChip,
  toastError,
  toastSuccess,
} from '@/design-system';

// Fix Leaflet default marker icon paths for Vite bundling
const markerIcon = new L.DivIcon({
  className: 'custom-af-pin',
  html: `<div style="width:18px;height:18px;border-radius:999px;background:#2E3A8C;border:3px solid #FBF7F0;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export function ClustersPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [craft, setCraft] = useState<'handloom' | 'pottery' | 'woodcraft'>('handloom');
  const [state, setState] = useState('Tamil Nadu');
  const [district, setDistrict] = useState('');

  const clustersQuery = useQuery({
    queryKey: ['clusters'],
    queryFn: () => apiRequest<Cluster[]>('/clusters'),
  });
  const workshopsQuery = useQuery({
    queryKey: ['workshops'],
    queryFn: () => apiRequest<Workshop[]>('/workshops'),
  });

  const createCluster = useMutation({
    mutationFn: () =>
      apiRequest<Cluster>('/clusters', {
        method: 'POST',
        body: {
          name: name.trim(),
          code: code.trim(),
          craft,
          state: state.trim(),
          district: district.trim() || state.trim(),
        },
      }),
    onSuccess: (created) => {
      toastSuccess('Cluster created', created.name);
      setModalOpen(false);
      setName('');
      setCode('');
      setDistrict('');
      void queryClient.invalidateQueries({ queryKey: ['clusters'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toastError(err instanceof Error ? err.message : 'Could not create cluster');
    },
  });

  const handleCreateSubmit = () => {
    if (name.trim().length < 2 || code.trim().length < 2 || state.trim().length < 2) {
      toastError('Please fill Cluster Name, Code, and State (min 2 characters each)');
      return;
    }
    createCluster.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clusters & Villages"
        subtitle="Producer collectives, craft certifications, workshops, and attendance geo-fences."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Clusters' }]}
        emblem={<CraftEmblem emblem="loom" size={22} />}
        primaryAction={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
            Add Cluster
          </Button>
        }
        secondaryActions={
          <Link to="/app/villages">
            <Button variant="outline">Village Directory</Button>
          </Link>
        }
      />

      {clustersQuery.isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : clustersQuery.isError ? (
        <ErrorState onRetry={() => void clustersQuery.refetch()} />
      ) : !clustersQuery.data?.length ? (
        <EmptyState
          title="No clusters yet"
          description="Register your first village artisan cluster to begin."
          actionLabel="Add Cluster"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {clustersQuery.data.map((cluster) => (
              <Card key={cluster.id} interactive className="flex flex-col justify-between overflow-hidden">
                <div>
                  <CraftProductVisual
                    craft={cluster.craft}
                    alt={cluster.name}
                    heightClass="h-28"
                    className="mb-3.5"
                    topRight={
                      <StatusChip
                        tone={cluster.giTagStatus === 'GI_REGISTERED' ? 'success' : 'warning'}
                        label={cluster.giTagStatus === 'GI_REGISTERED' ? 'GI Tag' : 'Applied'}
                      />
                    }
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CraftBadge emblem={cluster.emblem} size="md" />
                      <div>
                        <h2 className="font-display text-lg font-bold text-ink">{cluster.name}</h2>
                        <p className="text-xs text-ink-muted">
                          {cluster.district}, {cluster.state} • {cluster.code}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cluster.certifications.map((cert) => (
                      <span
                        key={cert}
                        className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface-alt px-2 py-0.5 text-[11px] font-medium text-ink"
                      >
                        <ShieldCheck className="h-3 w-3 text-success" />
                        {cert}
                      </span>
                    ))}
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-card bg-surface-alt/70 p-3 text-center text-xs">
                    <div>
                      <dt className="text-ink-muted">Artisans</dt>
                      <dd className="font-display text-base font-bold tabular-nums text-ink">
                        {cluster.membersCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Villages</dt>
                      <dd className="font-display text-base font-bold tabular-nums text-ink">
                        {cluster.villagesCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Orders</dt>
                      <dd className="font-display text-base font-bold tabular-nums text-ink">
                        {cluster.activeOrdersCount}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="text-ink-muted">Lead: {cluster.coordinatorName}</span>
                  <Link
                    to={`/app/clusters/${cluster.id}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    Open Cluster →
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader
              title="Cluster Geography & Workshop Geo-Fences"
              subtitle="Click any workshop marker to inspect attendance geo-fence radius and capacity."
              icon={<MapPin className="h-5 w-5" />}
            />
            <div className="h-[360px] w-full overflow-hidden rounded-card border border-border z-0 relative">
              <MapContainer
                center={[19.5, 76.5]}
                zoom={5}
                style={{ height: '100%', width: '100%' }}
                scrollWheelZoom={false}
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {clustersQuery.data.map((c) => (
                  <Marker key={c.id} position={[c.lat, c.lng]} icon={markerIcon}>
                    <Popup>
                      <strong>{c.name}</strong>
                      <br />
                      {c.district}, {c.state} ({c.membersCount} artisans)
                    </Popup>
                  </Marker>
                ))}
                {(workshopsQuery.data ?? []).map((ws) => (
                  <Circle
                    key={ws.id}
                    center={[ws.lat, ws.lng]}
                    radius={ws.geoFenceMeters * 40}
                    pathOptions={{ color: '#B5532E', fillOpacity: 0.15 }}
                  >
                    <Popup>
                      <strong>{ws.name}</strong>
                      <br />
                      Geo-fence: {ws.geoFenceMeters}m • Stations: {ws.capacityWorkstations}
                    </Popup>
                  </Circle>
                ))}
              </MapContainer>
            </div>
          </Card>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Cluster"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSubmit} loading={createCluster.isPending}>
              Create Cluster
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Cluster Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Cluster Code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. BHUJ-WJ" />
          <Select label="Craft" value={craft} onChange={(e) => setCraft(e.target.value as 'handloom')}>
            <option value="handloom">Handloom Weaving</option>
            <option value="pottery">Pottery &amp; Terracotta</option>
            <option value="woodcraft">Woodcraft &amp; Lacquer</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="State" value={state} onChange={(e) => setState(e.target.value)} />
            <Input label="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ClusterDetailPage() {
  const { id } = useParams();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['cluster-map', id],
    queryFn: () =>
      apiRequest<{ cluster: Cluster; villages: Village[]; workshops: Workshop[] }>(
        `/clusters/${id}/map`,
      ),
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />;

  const { cluster, villages, workshops } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={cluster.name}
        subtitle={`${cluster.district}, ${cluster.state} • Coordinator: ${cluster.coordinatorName}`}
        breadcrumbs={[
          { label: 'Workspace', to: '/app/dashboard' },
          { label: 'Clusters', to: '/app/clusters' },
          { label: cluster.code },
        ]}
        emblem={<CraftEmblem emblem={cluster.emblem} size={22} />}
        primaryAction={
          <Link to="/app/members/new">
            <Button icon={<Users className="h-4 w-4" />}>Register Artisan</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Villages in Cluster" icon={<MapPin className="h-5 w-5" />} />
          <div className="space-y-2.5">
            {villages.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-card border border-border bg-surface-alt/50 p-3 text-sm"
              >
                <div>
                  <div className="font-semibold text-ink">{v.name}</div>
                  <div className="text-xs text-ink-muted">
                    Block: {v.block} • PIN {v.pincode}
                  </div>
                </div>
                <div className="text-right tabular-nums text-xs">
                  <div className="font-bold text-ink">{v.artisansCount} artisans</div>
                  <div className="text-ink-muted">{v.workshopsCount} workshop(s)</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Workshops & Geo-Fence Centers" icon={<Warehouse className="h-5 w-5" />} />
          <div className="space-y-2.5">
            {workshops.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-card border border-border bg-surface-alt/50 p-3 text-sm"
              >
                <div>
                  <div className="font-semibold text-ink">{w.name}</div>
                  <div className="text-xs text-ink-muted">
                    Supervisor: {w.supervisorName} • QR Gate: {w.qrGateToken}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <StatusChip tone="info" label={`${w.geoFenceMeters}m fence`} />
                  <div className="mt-1 text-ink-muted">{w.capacityWorkstations} stations</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function VillagesPage() {
  const clusterId = useUiStore((s) => s.activeClusterId);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['villages', clusterId],
    queryFn: () => apiRequest<Village[]>(`/villages?clusterId=${clusterId}`),
  });

  if (isLoading) return <SkeletonCardGrid count={3} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Village Directory"
        subtitle="Cluster villages, block jurisdictions, and artisan distribution."
        breadcrumbs={[
          { label: 'Workspace', to: '/app/dashboard' },
          { label: 'Clusters', to: '/app/clusters' },
          { label: 'Villages' },
        ]}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data ?? []).map((v) => (
          <Card key={v.id}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">{v.name}</h2>
                <p className="text-xs text-ink-muted">
                  Block {v.block} • PIN {v.pincode}
                </p>
              </div>
              <StatusChip tone="primary" label={`${v.artisansCount} Artisans`} />
            </div>
            <div className="mt-3 text-xs text-ink-muted tabular-nums">
              GPS: {v.lat.toFixed(4)}, {v.lng.toFixed(4)}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
