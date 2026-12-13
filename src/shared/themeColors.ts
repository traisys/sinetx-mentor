import type { ResolvedTheme } from './types';

export interface ThemePaletteTokens {
  background: string;
  surface: string;
  titleBar: string;
  sidebar: string;
  sidebarHover: string;
  sidebarActiveBg: string;
  sidebarActiveIndicator: string;
  statusBar: string;
  foreground: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryText: string;
  secondary: string;
  accentMagenta: string;
  accentMagentaBg: string;
  accentMagentaBorder: string;
  scrollbarTrack: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
  scrollbarThumbActive: string;
}

/**
 * Single source of truth for SiNETx window chrome, title bar overlay, sidebar,
 * page surfaces and custom scrollbars shared between main and renderer.
 * Preserves the template's clean desktop surfaces with SiNETx Blue + Magenta accents.
 */
export const THEME_COLORS: Record<ResolvedTheme, ThemePaletteTokens> = {
  light: {
    background: '#f4f7fb',
    surface: '#ffffff',
    titleBar: '#eaf0f6',
    sidebar: '#eef3f8',
    sidebarHover: 'rgba(16, 24, 40, 0.055)',
    sidebarActiveBg: 'rgba(37, 99, 235, 0.11)',
    sidebarActiveIndicator: '#2563eb',
    statusBar: '#eaf0f6',
    foreground: '#101828',
    mutedForeground: '#5b6879',
    border: 'rgba(16, 24, 40, 0.10)',
    primary: '#2563eb',
    primaryText: '#1d4ed8',
    secondary: '#db2777',
    accentMagenta: '#db2777',
    accentMagentaBg: 'rgba(219, 39, 119, 0.10)',
    accentMagentaBorder: 'rgba(219, 39, 119, 0.32)',
    scrollbarTrack: '#eaf0f6',
    scrollbarThumb: '#c0cbd8',
    scrollbarThumbHover: '#9aa8ba',
    scrollbarThumbActive: '#7a8ba1'
  },
  dark: {
    background: '#0f1419',
    surface: '#161d24',
    titleBar: '#121820',
    sidebar: '#121820',
    sidebarHover: 'rgba(255, 255, 255, 0.055)',
    sidebarActiveBg: 'rgba(59, 130, 246, 0.15)',
    sidebarActiveIndicator: '#3b82f6',
    statusBar: '#121820',
    foreground: '#e6edf3',
    mutedForeground: '#9fb0c0',
    border: 'rgba(255, 255, 255, 0.09)',
    primary: '#2563eb',
    primaryText: '#60a5fa',
    secondary: '#ec228b',
    accentMagenta: '#f43f97',
    accentMagentaBg: 'rgba(236, 34, 139, 0.16)',
    accentMagentaBorder: 'rgba(244, 63, 151, 0.36)',
    scrollbarTrack: '#11171e',
    scrollbarThumb: '#2e3a48',
    scrollbarThumbHover: '#3f4f61',
    scrollbarThumbActive: '#53677d'
  }
};
