import type { ReactNode } from 'react';
import { Box, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined';
import MemoryIcon from '@mui/icons-material/Memory';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme, ThemeName } from '../../shared/types';

export const TITLE_BAR_HEIGHT_PX = 38;
// Reserves space on the right for Windows' native titleBarOverlay (_ □ ×).
const WINDOW_CONTROLS_RESERVE_PX = 142;

export interface TitleBarLabels {
  themeAriaLabel?: string;
  lightTooltip?: string;
  darkTooltip?: string;
  systemTooltip?: string;
}

export interface TitleBarProps {
  title: string;
  subtitle?: string;
  version?: string;
  icon?: ReactNode;
  logo?: ReactNode;
  themePreference: ThemeName;
  resolvedTheme: ResolvedTheme;
  onThemeChange: (next: ThemeName) => void;
  rightSlot?: ReactNode;
  labels?: TitleBarLabels;
}

export function TitleBar({
  title,
  subtitle,
  version,
  icon,
  logo,
  themePreference,
  resolvedTheme,
  onThemeChange,
  rightSlot,
  labels
}: TitleBarProps) {
  const tokens = THEME_COLORS[resolvedTheme];
  const themeAriaLabel = labels?.themeAriaLabel ?? 'Application theme';
  const lightTooltip = labels?.lightTooltip ?? 'Light theme';
  const darkTooltip = labels?.darkTooltip ?? 'Dark theme';
  const systemTooltip = labels?.systemTooltip ?? 'Follow Windows theme';

  return (
    <Box
      component="header"
      sx={{
        height: TITLE_BAR_HEIGHT_PX,
        minHeight: TITLE_BAR_HEIGHT_PX,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        pl: 1.5,
        pr: `${WINDOW_CONTROLS_RESERVE_PX}px`,
        bgcolor: tokens.titleBar,
        borderBottom: '1px solid',
        borderColor: tokens.border,
        userSelect: 'none',
        WebkitAppRegion: 'drag'
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
        {logo ? (
          <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{logo}</Box>
        ) : (
          <>
            <Box
              sx={{
                width: 22,
                height: 22,
                borderRadius: 1,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                flexShrink: 0
              }}
            >
              {icon ?? <MemoryIcon sx={{ fontSize: 14 }} />}
            </Box>
            <Typography
              variant="body2"
              noWrap
              sx={{ fontWeight: 600, color: tokens.primaryText, lineHeight: 1 }}
            >
              {title}
            </Typography>
          </>
        )}
        {version && (
          <Typography
            variant="caption"
            noWrap
            sx={{
              color: 'text.secondary',
              fontSize: '0.72rem',
              px: 0.75,
              py: 0.15,
              borderRadius: 1,
              border: '1px solid',
              borderColor: tokens.border,
              lineHeight: 1.3
            }}
          >
            v{version}
          </Typography>
        )}
        {subtitle && (
          <Typography
            variant="caption"
            noWrap
            sx={{
              color: 'text.secondary',
              fontSize: '0.74rem',
              display: { xs: 'none', md: 'inline' },
              ml: 0.5
            }}
          >
            · {subtitle}
          </Typography>
        )}
      </Stack>

      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ WebkitAppRegion: 'no-drag', flexShrink: 0 }}
      >
        {rightSlot}
        <ToggleButtonGroup
          size="small"
          exclusive
          value={themePreference}
          aria-label={themeAriaLabel}
          onChange={(_event, value: ThemeName | null) => {
            if (value) onThemeChange(value);
          }}
          sx={{
            height: 26,
            bgcolor: resolvedTheme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(16,24,40,0.04)',
            borderRadius: 1.5,
            p: '2px',
            '& .MuiToggleButton-root': {
              border: 0,
              borderRadius: '6px !important',
              px: 0.85,
              py: 0.25,
              color: 'text.secondary',
              '&.Mui-selected': {
                bgcolor: tokens.surface,
                color: tokens.primaryText,
                boxShadow:
                  resolvedTheme === 'dark'
                    ? '0 1px 2px rgba(0,0,0,0.45)'
                    : '0 1px 2px rgba(16,24,40,0.12)',
                '&:hover': {
                  bgcolor: tokens.surface
                }
              }
            }
          }}
        >
          <ToggleButton value="light" aria-label={lightTooltip}>
            <Tooltip title={lightTooltip}>
              <LightModeOutlinedIcon sx={{ fontSize: 15 }} />
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="dark" aria-label={darkTooltip}>
            <Tooltip title={darkTooltip}>
              <DarkModeOutlinedIcon sx={{ fontSize: 15 }} />
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="system" aria-label={systemTooltip}>
            <Tooltip title={systemTooltip}>
              <SettingsBrightnessOutlinedIcon sx={{ fontSize: 15 }} />
            </Tooltip>
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>
    </Box>
  );
}
