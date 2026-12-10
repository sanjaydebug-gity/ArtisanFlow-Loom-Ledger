import {
  enqueueOfflineMutation,
  listOfflineQueue,
  removeOfflineQueueItem,
  updateOfflineQueueItem,
  type OfflineQueueItem,
} from './db';
import { useOfflineStore, type OfflineEntityType } from '@/stores/offlineStore';
import { apiRequest } from '@/api/client';

export function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `af-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export async function refreshPendingCount(): Promise<number> {
  const items = await listOfflineQueue();
  useOfflineStore.getState().setPendingCount(items.length);
  return items.length;
}

export async function queueFieldMutation(params: {
  entityType: OfflineEntityType;
  endpoint: string;
  method?: 'POST' | 'PATCH' | 'PUT';
  payload: Record<string, unknown>;
}): Promise<OfflineQueueItem> {
  const id = createClientUuid();
  const item = await enqueueOfflineMutation({
    id,
    entityType: params.entityType,
    endpoint: params.endpoint,
    method: params.method ?? 'POST',
    payload: {
      ...params.payload,
      offlineQueueId: id,
      clientTimestamp: new Date().toISOString(),
    },
    idempotencyKey: id,
    createdAt: new Date().toISOString(),
  });
  await refreshPendingCount();
  return item;
}

interface BatchSyncResultItem {
  id: string;
  status: 'synced' | 'conflict' | 'error';
  serverRecord?: Record<string, unknown>;
  message?: string;
}

export async function syncOfflineQueueNow(): Promise<{
  synced: number;
  conflicts: number;
  failed: number;
}> {
  const store = useOfflineStore.getState();
  if (!store.isOnline || store.isSyncing) {
    return { synced: 0, conflicts: 0, failed: 0 };
  }

  const items = await listOfflineQueue();
  const pending = items.filter((i) => i.status === 'pending' || i.status === 'failed');
  if (pending.length === 0) {
    store.setPendingCount(items.length);
    return { synced: 0, conflicts: 0, failed: 0 };
  }

  store.setSyncing(true);
  store.setLastSyncError(null);

  let synced = 0;
  let conflicts = 0;
  let failed = 0;

  try {
    const res = await apiRequest<{ results: BatchSyncResultItem[] }>('/sync', {
      method: 'POST',
      body: { items: pending },
      idempotencyKey: createClientUuid(),
      skipOfflineFallback: true,
    });

    for (const result of res.results) {
      const original = pending.find((p) => p.id === result.id);
      if (!original) continue;

      if (result.status === 'synced') {
        await removeOfflineQueueItem(original.id);
        synced += 1;
      } else if (result.status === 'conflict') {
        await updateOfflineQueueItem({
          ...original,
          status: 'conflict',
          lastError: result.message ?? 'Server version is newer',
        });
        store.addConflict({
          queueItemId: original.id,
          entityType: original.entityType,
          endpoint: original.endpoint,
          localPayload: original.payload,
          serverPayload: result.serverRecord ?? {},
          detectedAt: new Date().toISOString(),
        });
        conflicts += 1;
      } else {
        await updateOfflineQueueItem({
          ...original,
          status: 'failed',
          retries: original.retries + 1,
          lastError: result.message ?? 'Sync failed',
        });
        failed += 1;
      }
    }

    store.setLastSyncedAt(new Date().toISOString());
  } catch (err) {
    store.setLastSyncError(err instanceof Error ? err.message : 'Sync failed');
    failed = pending.length;
  } finally {
    store.setSyncing(false);
    await refreshPendingCount();
  }

  return { synced, conflicts, failed };
}

export async function resolveOfflineConflict(
  queueItemId: string,
  resolution: 'keep_mine' | 'keep_server' | 'keep_both',
): Promise<void> {
  const items = await listOfflineQueue();
  const item = items.find((i) => i.id === queueItemId);
  const store = useOfflineStore.getState();

  if (resolution === 'keep_server' || !item) {
    await removeOfflineQueueItem(queueItemId);
    store.resolveConflict(queueItemId);
    await refreshPendingCount();
    return;
  }

  await apiRequest('/sync', {
    method: 'POST',
    body: {
      items: [
        {
          ...item,
          payload: {
            ...item.payload,
            conflictResolution: resolution,
          },
        },
      ],
    },
    idempotencyKey: createClientUuid(),
    skipOfflineFallback: true,
  });

  await removeOfflineQueueItem(queueItemId);
  store.resolveConflict(queueItemId);
  await refreshPendingCount();
}
