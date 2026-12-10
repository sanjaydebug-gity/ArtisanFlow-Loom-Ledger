import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LocaleCode } from '@/i18n/locales';
import type { NumberGrouping } from '@/lib/money';
import type { RoleId } from '@/lib/permissions';

export type ThemeMode = 'light' | 'dark';
export type ContrastMode = 'normal' | 'high';
export type TextScaleMode = 'normal' | 'large';

export interface DashboardWidgetConfig {
  id: string;
  title: string;
  colSpan: 1 | 2 | 3;
  order: number;
  visible: boolean;
}

interface UiState {
  theme: ThemeMode;
  contrast: ContrastMode;
  textScale: TextScaleMode;
  locale: LocaleCode;
  languageSelected: boolean;
  numberGrouping: NumberGrouping;
  lowDataMode: boolean;
  wifiOnlySync: boolean;
  sidebarCollapsed: boolean;
  activeClusterId: string;
  commandPaletteOpen: boolean;
  aiEnabledByCluster: Record<string, boolean>;
  dashboardLayouts: Partial<Record<RoleId, DashboardWidgetConfig[]>>;

  setTheme: (theme: ThemeMode) => void;
  setContrast: (contrast: ContrastMode) => void;
  setTextScale: (scale: TextScaleMode) => void;
  setLocale: (locale: LocaleCode) => void;
  markLanguageSelected: () => void;
  setNumberGrouping: (grouping: NumberGrouping) => void;
  setLowDataMode: (val: boolean) => void;
  setWifiOnlySync: (val: boolean) => void;
  toggleSidebar: () => void;
  setActiveClusterId: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAiEnabledForCluster: (clusterId: string, enabled: boolean) => void;
  setDashboardLayout: (role: RoleId, widgets: DashboardWidgetConfig[]) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'light',
      contrast: 'normal',
      textScale: 'normal',
      locale: ((import.meta.env.VITE_DEFAULT_LOCALE as LocaleCode) || 'en') as LocaleCode,
      languageSelected: false,
      numberGrouping: 'indian',
      lowDataMode: false,
      wifiOnlySync: false,
      sidebarCollapsed: false,
      activeClusterId: 'ALL',
      commandPaletteOpen: false,
      aiEnabledByCluster: { 'CL-01': true, 'CL-02': true, 'CL-03': true },
      dashboardLayouts: {},

      setTheme: (theme) => set({ theme }),
      setContrast: (contrast) => set({ contrast }),
      setTextScale: (textScale) => set({ textScale }),
      setLocale: (locale) => set({ locale }),
      markLanguageSelected: () => set({ languageSelected: true }),
      setNumberGrouping: (numberGrouping) => set({ numberGrouping }),
      setLowDataMode: (lowDataMode) => set({ lowDataMode }),
      setWifiOnlySync: (wifiOnlySync) => set({ wifiOnlySync }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setActiveClusterId: (activeClusterId) => set({ activeClusterId }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setAiEnabledForCluster: (clusterId, enabled) =>
        set((s) => ({
          aiEnabledByCluster: { ...s.aiEnabledByCluster, [clusterId]: enabled },
        })),
      setDashboardLayout: (role, widgets) =>
        set((s) => ({
          dashboardLayouts: { ...s.dashboardLayouts, [role]: widgets },
        })),
    }),
    {
      name: 'artisanflow-ui-prefs',
      partialize: (state) => ({
        theme: state.theme,
        contrast: state.contrast,
        textScale: state.textScale,
        locale: state.locale,
        languageSelected: state.languageSelected,
        numberGrouping: state.numberGrouping,
        lowDataMode: state.lowDataMode,
        wifiOnlySync: state.wifiOnlySync,
        sidebarCollapsed: state.sidebarCollapsed,
        activeClusterId: state.activeClusterId,
        aiEnabledByCluster: state.aiEnabledByCluster,
        dashboardLayouts: state.dashboardLayouts,
      }),
    },
  ),
);
