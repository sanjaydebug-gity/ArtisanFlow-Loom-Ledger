import { create } from 'zustand';

export type OfflineEntityType =
  | 'attendance'
  | 'work_log'
  | 'inspection'
  | 'stock_movement'
  | 'defect';

export interface OfflineConflict {
  queueItemId: string;
  entityType: OfflineEntityType;
  endpoint: string;
  localPayload: Record<string, unknown>;
  serverPayload: Record<string, unknown>;
  detectedAt: string;
}

interface OfflineState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  conflicts: OfflineConflict[];
  simulateApiFailure: boolean;
  simulatedLatencyMs: number;

  setOnline: (online: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setPendingCount: (count: number) => void;
  setLastSyncedAt: (iso: string) => void;
  setLastSyncError: (err: string | null) => void;
  addConflict: (conflict: OfflineConflict) => void;
  resolveConflict: (queueItemId: string) => void;
  setSimulateApiFailure: (val: boolean) => void;
  setSimulatedLatencyMs: (ms: number) => void;
}

export const useOfflineStore = create<OfflineState>((set) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingCount: 0,
  lastSyncedAt: null,
  lastSyncError: null,
  conflicts: [],
  simulateApiFailure: false,
  simulatedLatencyMs: 250,

  setOnline: (isOnline) => set({ isOnline }),
  setSyncing: (isSyncing) => set({ isSyncing }),
  setPendingCount: (pendingCount) => set({ pendingCount }),
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
  setLastSyncError: (lastSyncError) => set({ lastSyncError }),
  addConflict: (conflict) =>
    set((s) => ({
      conflicts: [...s.conflicts.filter((c) => c.queueItemId !== conflict.queueItemId), conflict],
    })),
  resolveConflict: (queueItemId) =>
    set((s) => ({
      conflicts: s.conflicts.filter((c) => c.queueItemId !== queueItemId),
    })),
  setSimulateApiFailure: (simulateApiFailure) => set({ simulateApiFailure }),
  setSimulatedLatencyMs: (simulatedLatencyMs) => set({ simulatedLatencyMs }),
}));
