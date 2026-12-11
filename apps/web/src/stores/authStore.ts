import { create } from 'zustand';
import type { RoleId, RolePermissionMatrix } from '@/lib/permissions';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: RoleId;
  clusterIds: string[];
  memberId?: string;
  avatarUrl?: string;
  twoFactorEnabled: boolean;
  preferredLocale: string;
  customPermissions?: RolePermissionMatrix;
}

export interface ImpersonationSession {
  originalUser: AuthUser;
  targetUser: AuthUser;
  startedAt: string;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  sessionNeedsValidation: boolean;
  pending2FAUser: AuthUser | null;
  impersonation: ImpersonationSession | null;
  lastActivityAt: number;
  sessionWarningOpen: boolean;

  setSession: (user: AuthUser) => void;
  markSessionValidated: (user?: AuthUser) => void;
  setPending2FA: (user: AuthUser | null) => void;
  clearSession: () => void;
  startImpersonation: (targetUser: AuthUser) => void;
  stopImpersonation: () => void;
  touchActivity: () => void;
  setSessionWarningOpen: (open: boolean) => void;
}

const sessionResetListeners = new Set<() => void>();

export function registerSessionResetListener(listener: () => void): () => void {
  sessionResetListeners.add(listener);
  return () => sessionResetListeners.delete(listener);
}

const SESSION_KEY = 'artisanflow_active_profile';

function loadSessionProfile(): AuthUser | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function saveSessionProfile(user: AuthUser | null) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (user) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const initialUser = loadSessionProfile();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initialUser,
  isAuthenticated: Boolean(initialUser),
  sessionNeedsValidation: Boolean(initialUser),
  pending2FAUser: null,
  impersonation: null,
  lastActivityAt: Date.now(),
  sessionWarningOpen: false,

  setSession: (user) => {
    saveSessionProfile(user);
    set({
      user,
      isAuthenticated: true,
      sessionNeedsValidation: false,
      pending2FAUser: null,
      lastActivityAt: Date.now(),
      sessionWarningOpen: false,
    });
  },

  markSessionValidated: (user) => {
    if (user) saveSessionProfile(user);
    set((s) => ({
      user: user ?? s.user,
      isAuthenticated: true,
      sessionNeedsValidation: false,
    }));
  },

  setPending2FA: (pending2FAUser) => set({ pending2FAUser }),

  clearSession: () => {
    saveSessionProfile(null);
    set({
      user: null,
      isAuthenticated: false,
      sessionNeedsValidation: false,
      pending2FAUser: null,
      impersonation: null,
      sessionWarningOpen: false,
    });
    sessionResetListeners.forEach((fn) => fn());
  },

  startImpersonation: (targetUser) => {
    const current = get().user;
    if (!current) return;
    saveSessionProfile(targetUser);
    set({
      impersonation: {
        originalUser: current,
        targetUser,
        startedAt: new Date().toISOString(),
      },
      user: targetUser,
    });
  },

  stopImpersonation: () => {
    const imp = get().impersonation;
    if (!imp) return;
    saveSessionProfile(imp.originalUser);
    set({
      user: imp.originalUser,
      impersonation: null,
    });
  },

  touchActivity: () => set({ lastActivityAt: Date.now(), sessionWarningOpen: false }),

  setSessionWarningOpen: (sessionWarningOpen) => set({ sessionWarningOpen }),
}));
