import { create } from 'zustand';

export type ScreenId =
  | 'workspace'
  | 'request_editor'
  | 'comparison'
  | 'multi_window'
  | 'dashboard'
  | 'history'
  | 'environments'
  | 'teams';

export type HistoryTab = 'comparisons' | 'requests';

interface PersistedUi {
  splitSizes: Record<string, number>;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
}

const STORAGE_KEY = 'parallax.ui.v1';

function loadPersisted(): PersistedUi {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        splitSizes: parsed.splitSizes ?? {},
        sidebarWidth: parsed.sidebarWidth ?? 260,
        sidebarCollapsed: parsed.sidebarCollapsed ?? false,
      };
    }
  } catch {
    /* corrupted storage falls back to defaults */
  }
  return { splitSizes: {}, sidebarWidth: 260, sidebarCollapsed: false };
}

function persist(state: PersistedUi) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full/unavailable is non-fatal */
  }
}

interface UiState extends PersistedUi {
  activeScreen: ScreenId;
  historyTab: HistoryTab;
  setActiveScreen: (screen: ScreenId) => void;
  setHistoryTab: (tab: HistoryTab) => void;
  setSplitSize: (key: string, fraction: number) => void;
  setSidebarWidth: (px: number) => void;
  toggleSidebarCollapsed: () => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  ...loadPersisted(),
  activeScreen: 'workspace',
  historyTab: 'comparisons',

  setActiveScreen: (activeScreen) => set({ activeScreen }),
  setHistoryTab: (historyTab) => set({ historyTab }),

  setSplitSize: (key, fraction) => {
    const splitSizes = { ...get().splitSizes, [key]: fraction };
    set({ splitSizes });
    persist({ ...get(), splitSizes });
  },

  setSidebarWidth: (px) => {
    const sidebarWidth = Math.min(420, Math.max(180, Math.round(px)));
    set({ sidebarWidth });
    persist({ ...get(), sidebarWidth });
  },

  toggleSidebarCollapsed: () => {
    const sidebarCollapsed = !get().sidebarCollapsed;
    set({ sidebarCollapsed });
    persist({ ...get(), sidebarCollapsed });
  },
}));
