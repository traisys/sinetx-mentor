import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export interface StatusBarProps {
  resolvedTheme: ResolvedTheme;
  children: ReactNode;
}

export function StatusBar({ resolvedTheme, children }: StatusBarProps) {
  const tokens = THEME_COLORS[resolvedTheme];
  return (
    <Box
      component="footer"
      sx={{
        minHeight: 30,
        flexShrink: 0,
        px: 2,
        py: 0.5,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 2,
        bgcolor: tokens.statusBar,
        borderTop: '1px solid',
        borderColor: tokens.border,
        userSelect: 'none'
      }}
    >
      {children}
    </Box>
  );
}
