import { useOfflineStore, type OfflineEntityType } from '@/stores/offlineStore';
import { useAuthStore } from '@/stores/authStore';
import { createClientUuid, queueFieldMutation } from '@/offline/syncEngine';
import type { ApiEnvelope } from './types';

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: Array<{ field?: string; message: string }>;

  constructor(
    message: string,
    code = 'API_ERROR',
    status = 500,
    details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const defaultMode = import.meta.env.PROD ? 'live' : 'mock';
  const mode =
    import.meta.env.MODE === 'test' ? 'mock' : import.meta.env.VITE_API_MODE || defaultMode;
  if (mode === 'live') {
    // Route through Vercel's same-origin /api/v1 proxy so httpOnly cookies stay first-party
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')) {
      return '/api/v1';
    }
    const raw = (import.meta.env.VITE_API_BASE_URL || '/api/v1').trim().replace(/\/+$/, '');
    if (!raw || raw === '/api/v1') return '/api/v1';
    return raw.endsWith('/api/v1') ? raw : `${raw}/api/v1`;
  }
  return '/api/v1';
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshSessionSingleFlight(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  offlineEntityType?: OfflineEntityType;
  skipOfflineFallback?: boolean;
  _retriedAfterRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T & { _queuedOffline?: boolean }> {
  const method = options.method ?? 'GET';
  const offlineStore = useOfflineStore.getState();
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const canQueueOffline =
    Boolean(options.offlineEntityType) &&
    !options.skipOfflineFallback &&
    (method === 'POST' || method === 'PATCH' || method === 'PUT');

  if (!offlineStore.isOnline && canQueueOffline && options.offlineEntityType) {
    const queued = await queueFieldMutation({
      entityType: options.offlineEntityType,
      endpoint: path,
      method: method as 'POST' | 'PATCH' | 'PUT',
      payload: (options.body as Record<string, unknown>) ?? {},
    });
    return {
      ...(options.body as Record<string, unknown>),
      id: queued.id,
      _queuedOffline: true,
    } as unknown as T & { _queuedOffline?: boolean };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {}),
  };

  if (method === 'POST') {
    headers['Idempotency-Key'] = options.idempotencyKey ?? createClientUuid();
  }

  if (offlineStore.simulateApiFailure) {
    headers['X-Simulate-Failure'] = '1';
  }

  const doFetch = () =>
    fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

  try {
    let response = await doFetch();

    if (response.status === 401 && !options._retriedAfterRefresh && !path.startsWith('/auth/')) {
      const refreshed = await refreshSessionSingleFlight();
      if (refreshed) {
        response = await doFetch();
      }
      if (response.status === 401) {
        useAuthStore.getState().clearSession();
      }
    }

    const json = (await response.json()) as ApiEnvelope<T>;
    if (!response.ok || !json.success) {
      throw new ApiClientError(
        json.error?.message || `Request failed (${response.status})`,
        json.error?.code || 'HTTP_ERROR',
        response.status,
        json.error?.details,
      );
    }

    return json.data as T & { _queuedOffline?: boolean };
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }

    if (canQueueOffline && options.offlineEntityType) {
      const queued = await queueFieldMutation({
        entityType: options.offlineEntityType,
        endpoint: path,
        method: method as 'POST' | 'PATCH' | 'PUT',
        payload: (options.body as Record<string, unknown>) ?? {},
      });
      return {
        ...(options.body as Record<string, unknown>),
        id: queued.id,
        _queuedOffline: true,
      } as unknown as T & { _queuedOffline?: boolean };
    }

    throw new ApiClientError(
      "Couldn't reach server. Check your connection or try again.",
      'NETWORK_ERROR',
      0,
    );
  }
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const method = options.method ?? 'GET';
  const offlineStore = useOfflineStore.getState();
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {}),
  };
  if (offlineStore.simulateApiFailure) {
    headers['X-Simulate-Failure'] = '1';
  }

  const doFetch = () =>
    fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

  let response = await doFetch();
  if (response.status === 401 && !options._retriedAfterRefresh && !path.startsWith('/auth/')) {
    const refreshed = await refreshSessionSingleFlight();
    if (refreshed) {
      response = await doFetch();
    }
    if (response.status === 401) {
      useAuthStore.getState().clearSession();
    }
  }

  const json = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !json.success) {
    throw new ApiClientError(
      json.error?.message || `Request failed (${response.status})`,
      json.error?.code || 'HTTP_ERROR',
      response.status,
      json.error?.details,
    );
  }
  return json;
}
