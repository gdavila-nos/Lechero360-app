import { create } from 'zustand';
import { User } from '../types';
import { apiClient } from '../api/client';
import { syncService, SyncStatus } from '../sync/syncService';

interface AppState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  syncStatus: SyncStatus;
  isOnline: boolean;
  pendingSyncCount: number;

  // Actions
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setSyncStatus: (status: SyncStatus) => void;
  setOnline: (online: boolean) => void;
  setPendingSyncCount: (count: number) => void;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  triggerSync: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  syncStatus: { status: 'idle', progress: 0 },
  isOnline: true,
  pendingSyncCount: 0,

  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLoading: (isLoading) => set({ isLoading }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setOnline: (isOnline) => set({ isOnline }),
  setPendingSyncCount: (pendingSyncCount) => set({ pendingSyncCount }),

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const result = await apiClient.login(email, password);
      if (result.success && result.user) {
        set({
          user: {
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
            token: result.token,
            milkmaid_id: result.user.milkmaid_id,
          },
          isAuthenticated: true,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await apiClient.logout();
    } finally {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const user = await apiClient.getCurrentUser();
      if (user) {
        set({ user, isAuthenticated: true });
      } else {
        set({ user: null, isAuthenticated: false });
      }
    } catch {
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },

  triggerSync: async () => {
    const { isOnline } = get();
    if (!isOnline) return;

    try {
      await syncService.sync();
      const stats = await syncService.getStats();
      set({ pendingSyncCount: stats.pending + stats.error });
    } catch (error) {
      console.error('Sync failed:', error);
    }
  },
}));
