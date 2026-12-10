import { openDB, type IDBPDatabase } from 'idb';
import type { OfflineEntityType } from '@/stores/offlineStore';

export interface OfflineQueueItem {
  id: string;
  entityType: OfflineEntityType;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'PUT';
  payload: Record<string, unknown>;
  idempotencyKey: string;
  createdAt: string;
  status: 'pending' | 'conflict' | 'failed';
  retries: number;
  lastError?: string;
}

export interface OfflineCacheEntry<T = unknown> {
  key: string;
  data: T;
  updatedAt: string;
}

const DB_NAME = 'artisanflow_offline_db';
const DB_VERSION = 1;

// In-memory fallback for environments without IndexedDB (e.g. unit tests)
const memQueue = new Map<string, OfflineQueueItem>();
const memCache = new Map<string, OfflineCacheEntry>();

let dbPromise: Promise<IDBPDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function getDb(): Promise<IDBPDatabase | null> {
  if (!hasIndexedDb()) return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('queue')) {
          db.createObjectStore('queue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function enqueueOfflineMutation(
  item: Omit<OfflineQueueItem, 'status' | 'retries'>,
): Promise<OfflineQueueItem> {
  const full: OfflineQueueItem = {
    ...item,
    status: 'pending',
    retries: 0,
  };
  const db = await getDb();
  if (!db) {
    memQueue.set(full.id, full);
    return full;
  }
  await db.put('queue', full);
  return full;
}

export async function listOfflineQueue(): Promise<OfflineQueueItem[]> {
  const db = await getDb();
  if (!db) {
    return Array.from(memQueue.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const items = (await db.getAll('queue')) as OfflineQueueItem[];
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function updateOfflineQueueItem(item: OfflineQueueItem): Promise<void> {
  const db = await getDb();
  if (!db) {
    memQueue.set(item.id, item);
    return;
  }
  await db.put('queue', item);
}

export async function removeOfflineQueueItem(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    memQueue.delete(id);
    return;
  }
  await db.delete('queue', id);
}

export async function clearOfflineQueue(): Promise<void> {
  const db = await getDb();
  if (!db) {
    memQueue.clear();
    return;
  }
  await db.clear('queue');
}

export async function setOfflineCache<T>(key: string, data: T): Promise<void> {
  const entry: OfflineCacheEntry<T> = {
    key,
    data,
    updatedAt: new Date().toISOString(),
  };
  const db = await getDb();
  if (!db) {
    memCache.set(key, entry);
    return;
  }
  await db.put('cache', entry);
}

export async function getOfflineCache<T>(key: string): Promise<OfflineCacheEntry<T> | null> {
  const db = await getDb();
  if (!db) {
    return (memCache.get(key) as OfflineCacheEntry<T> | undefined) ?? null;
  }
  return ((await db.get('cache', key)) as OfflineCacheEntry<T> | undefined) ?? null;
}
