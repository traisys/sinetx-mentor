import { createTheme, type Theme } from '@mui/material/styles';
import { THEME_COLORS } from '../shared/themeColors';
import type { ResolvedTheme } from '../shared/types';

export function buildTheme(mode: ResolvedTheme): Theme {
  const isDark = mode === 'dark';
  const tokens = THEME_COLORS[mode];

  return createTheme({
    palette: {
      mode,
      primary: {
        main: tokens.primary,
        light: '#60a5fa',
        dark: '#1d4ed8',
        contrastText: '#ffffff'
      },
      secondary: {
        main: tokens.secondary,
        light: '#f472b6',
        dark: '#be185d',
        contrastText: '#ffffff'
      },
      success: { main: isDark ? '#4ade80' : '#15803d' },
      warning: { main: isDark ? '#fbbf24' : '#b45309' },
      error: { main: isDark ? '#f87171' : '#b91c1c' },
      background: {
        default: tokens.background,
        paper: tokens.surface
      },
      divider: tokens.border,
      text: {
        primary: tokens.foreground,
        secondary: tokens.mutedForeground
      }
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily:
        '"Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      h6: { fontWeight: 600, letterSpacing: '-0.01em' },
      subtitle2: { fontWeight: 600, letterSpacing: '0.04em' },
      body2: { fontSize: '0.875rem' }
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            height: '100%',
            overflow: 'hidden',
            colorScheme: mode,
            backgroundColor: tokens.background
          },
          body: {
            height: '100%',
            margin: 0,
            overflow: 'hidden',
            backgroundColor: tokens.background,
            color: tokens.foreground
          },
          '#root': {
            height: '100%',
            overflow: 'hidden'
          },
          '*': {
            scrollbarColor: `${tokens.scrollbarThumb} ${tokens.scrollbarTrack}`,
            scrollbarWidth: 'thin'
          },
          '*::-webkit-scrollbar': {
            width: '10px',
            height: '10px'
          },
          '*::-webkit-scrollbar-track': {
            backgroundColor: tokens.scrollbarTrack
          },
          '*::-webkit-scrollbar-thumb': {
            backgroundColor: tokens.scrollbarThumb,
            borderRadius: '6px',
            border: `2px solid ${tokens.scrollbarTrack}`,
            minHeight: '36px'
          },
          '*::-webkit-scrollbar-thumb:hover': {
            backgroundColor: tokens.scrollbarThumbHover
          },
          '*::-webkit-scrollbar-thumb:active': {
            backgroundColor: tokens.scrollbarThumbActive
          },
          '*::-webkit-scrollbar-corner': {
            backgroundColor: tokens.scrollbarTrack
          },
          '*::-webkit-scrollbar-button': {
            display: 'none',
            width: 0,
            height: 0
          }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: '1px solid',
            borderColor: tokens.border
          }
        }
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            userSelect: 'none'
          },
          outlinedPrimary: {
            color: isDark ? '#93c5fd' : '#1d4ed8',
            borderColor: isDark ? 'rgba(96, 165, 250, 0.35)' : 'rgba(37, 99, 235, 0.35)',
            '&:hover': {
              borderColor: isDark ? '#60a5fa' : '#2563eb',
              backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(37, 99, 235, 0.06)'
            }
          },
          outlinedSecondary: {
            color: tokens.accentMagenta,
            borderColor: tokens.accentMagentaBorder,
            '&:hover': {
              borderColor: tokens.accentMagenta,
              backgroundColor: tokens.accentMagentaBg
            }
          }
        }
      },
      MuiChip: {
        styleOverrides: { root: { fontWeight: 600, letterSpacing: '0.02em', userSelect: 'none' } }
      }
    }
  });
}
