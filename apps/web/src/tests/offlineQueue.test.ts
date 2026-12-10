import { beforeEach, describe, expect, it } from 'vitest';
import { apiRequest } from '@/api/client';
import { clearOfflineQueue, listOfflineQueue } from '@/offline/db';
import { resolveOfflineConflict, syncOfflineQueueNow } from '@/offline/syncEngine';
import { useOfflineStore } from '@/stores/offlineStore';

describe('Offline Queue & Sync Engine', () => {
  beforeEach(async () => {
    await clearOfflineQueue();
    useOfflineStore.getState().setOnline(true);
    useOfflineStore.getState().setPendingCount(0);
    useOfflineStore.getState().setSimulateApiFailure(false);
  });

  it('queues field attendance and work logs while offline and syncs when back online', async () => {
    useOfflineStore.getState().setOnline(false);

    const att = await apiRequest<{ _queuedOffline?: boolean }>('/attendance/check-in', {
      method: 'POST',
      offlineEntityType: 'attendance',
      body: {
        memberId: 'ART-001',
        memberName: 'Meenakshi Sundaram',
        clusterId: 'CL-01',
        workshopId: 'WS-01',
        method: 'geo_selfie',
      },
    });
    expect(att._queuedOffline).toBe(true);

    const wl = await apiRequest<{ _queuedOffline?: boolean }>('/work-logs', {
      method: 'POST',
      offlineEntityType: 'work_log',
      body: {
        memberId: 'ART-001',
        memberName: 'Meenakshi Sundaram',
        clusterId: 'CL-01',
        workOrderId: 'WO-0001',
        woNumber: 'WO-26-0001',
        productName: 'Kanchipuram Korvai Pure Silk Saree',
        stage: 'Weaving',
        quantity: 2,
        unit: 'piece',
        pieceRate: 450,
      },
    });
    expect(wl._queuedOffline).toBe(true);
    expect((await listOfflineQueue()).length).toBe(2);
    expect(useOfflineStore.getState().pendingCount).toBe(2);

    // Come back online and sync
    useOfflineStore.getState().setOnline(true);
    const syncRes = await syncOfflineQueueNow();
    expect(syncRes.synced).toBe(2);
    expect(syncRes.conflicts).toBe(0);
    expect((await listOfflineQueue()).length).toBe(0);
  });

  it('detects server version conflict and resolves with keep_both', async () => {
    useOfflineStore.getState().setOnline(false);

    await apiRequest('/work-logs', {
      method: 'POST',
      offlineEntityType: 'work_log',
      body: {
        memberId: 'ART-001',
        quantity: 3,
        simulateConflict: true,
      },
    });

    useOfflineStore.getState().setOnline(true);
    const res = await syncOfflineQueueNow();
    expect(res.conflicts).toBe(1);
    const conflicts = useOfflineStore.getState().conflicts;
    expect(conflicts).toHaveLength(1);

    await resolveOfflineConflict(conflicts[0].queueItemId, 'keep_both');
    expect(useOfflineStore.getState().conflicts).toHaveLength(0);
    expect((await listOfflineQueue()).length).toBe(0);
  });
});
