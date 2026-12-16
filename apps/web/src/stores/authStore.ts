import { create } from 'zustand';
import type { User, Workspace } from '@pagecraft/types';
import { apiRequest, setAccessToken } from '../lib/api';

interface AuthState {
  user: User | null;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  isInitialized: boolean;
  isLoading: boolean;
  setSession: (payload: { user: User; workspaces?: Workspace[]; accessToken: string }) => void;
  setActiveWorkspaceId: (id: string) => void;
  bootstrapSession: () => Promise<void>;
  refreshSessionUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const WS_STORAGE_KEY = 'pagecraft_active_workspace_id';
let activeBootstrapPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  workspaces: [],
  activeWorkspaceId:
    typeof window !== 'undefined' ? window.localStorage.getItem(WS_STORAGE_KEY) : null,
  isInitialized: false,
  isLoading: false,

  setSession: ({ user, workspaces, accessToken }) => {
    setAccessToken(accessToken);
    const list = workspaces || get().workspaces;
    const savedId = get().activeWorkspaceId;
    const resolvedWs =
      list.find((w: any) => (w._id || w.id) === savedId) || list[0];
    const nextWsId = resolvedWs ? ((resolvedWs as any)._id || resolvedWs.id) : null;
    if (nextWsId && typeof window !== 'undefined') {
      window.localStorage.setItem(WS_STORAGE_KEY, nextWsId);
    }
    set({
      user,
      ...(workspaces ? { workspaces } : {}),
      ...(nextWsId ? { activeWorkspaceId: nextWsId } : {}),
      isInitialized: true,
    });
  },

  setActiveWorkspaceId: (id) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WS_STORAGE_KEY, id);
    }
    set({ activeWorkspaceId: id });
  },

  bootstrapSession: async () => {
    if (activeBootstrapPromise) return activeBootstrapPromise;
    activeBootstrapPromise = (async () => {
      set({ isLoading: true });
      try {
        const data = await apiRequest<{ user: User; workspaces: Workspace[] }>('/auth/me');
        const savedId = get().activeWorkspaceId;
        const list = data.workspaces || [];
        const matched = list.find((w: any) => (w._id || w.id) === savedId) || list[0];
        const wsId = matched ? ((matched as any)._id || matched.id) : null;
        if (wsId && typeof window !== 'undefined') {
          window.localStorage.setItem(WS_STORAGE_KEY, wsId);
        }
        set({
          user: data.user,
          workspaces: list,
          activeWorkspaceId: wsId,
          isInitialized: true,
          isLoading: false,
        });
      } catch {
        setAccessToken(null);
        set({ user: null, workspaces: [], isInitialized: true, isLoading: false });
      } finally {
        activeBootstrapPromise = null;
      }
    })();
    return activeBootstrapPromise;
  },

  refreshSessionUser: async () => {
    try {
      const data = await apiRequest<{ user: User; workspaces: Workspace[] }>('/auth/me');
      set({ user: data.user, workspaces: data.workspaces || [] });
    } catch {
      // ignore
    }
  },

  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRetry: true });
    } catch {
      // ignore
    } finally {
      setAccessToken(null);
      set({ user: null, workspaces: [], activeWorkspaceId: null, isInitialized: true });
    }
  },
}));
