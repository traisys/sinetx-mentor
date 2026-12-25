import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { Sidebar, type NavGroup, type NavItem } from './Sidebar';
import { StatusBar } from './StatusBar';
import { TitleBar, type TitleBarLabels } from './TitleBar';
import type { ResolvedTheme, ThemeName } from '../../shared/types';

export interface AppShellProps {
  title: string;
  subtitle?: string;
  version?: string;
  icon?: ReactNode;
  logo?: ReactNode;
  themePreference: ThemeName;
  resolvedTheme: ResolvedTheme;
  onThemeChange: (next: ThemeName) => void;
  titleBarRight?: ReactNode;
  titleBarLabels?: TitleBarLabels;
  navItems?: NavItem[];
  navGroups?: NavGroup[];
  footerNavItems?: NavItem[];
  activeNavId?: string;
  onNavSelect?: (id: string) => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  sidebarSectionLabel?: string;
  sidebarExpandLabel?: string;
  sidebarCollapseLabel?: string;
  statusBar?: ReactNode;
  maxWidth?: number;
  fullHeight?: boolean;
  children: ReactNode;
}

/**
 * Reusable desktop application frame:
 *  - Fixed themed TitleBar aligned with Windows titleBarOverlay controls
 *  - Optional collapsible left Sidebar (icon rail when collapsed, footer slot for Settings)
 *  - Independently scrollable main viewport with themed scrollbar strictly
 *    below the TitleBar (never colliding with _ □ × buttons)
 *  - Optional fixed StatusBar pinned to the bottom of the window
 */
export function AppShell({
  title,
  subtitle,
  version,
  icon,
  logo,
  themePreference,
  resolvedTheme,
  onThemeChange,
  titleBarRight,
  titleBarLabels,
  navItems,
  navGroups,
  footerNavItems,
  activeNavId,
  onNavSelect,
  sidebarCollapsed = false,
  onToggleSidebar,
  sidebarSectionLabel,
  sidebarExpandLabel,
  sidebarCollapseLabel,
  statusBar,
  maxWidth = 1180,
  fullHeight = false,
  children
}: AppShellProps) {
  const hasSidebar = Boolean(
    ((navItems && navItems.length > 0) || (navGroups && navGroups.length > 0)) &&
      activeNavId &&
      onNavSelect &&
      onToggleSidebar
  );

  return (
    <Box
      sx={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        bgcolor: 'background.default',
        color: 'text.primary'
      }}
    >
      <TitleBar
        title={title}
        subtitle={subtitle}
        version={version}
        icon={icon}
        logo={logo}
        themePreference={themePreference}
        resolvedTheme={resolvedTheme}
        onThemeChange={onThemeChange}
        rightSlot={titleBarRight}
        labels={titleBarLabels}
      />
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        {hasSidebar && (
          <Sidebar
            items={navItems}
            groups={navGroups}
            footerItems={footerNavItems}
            activeId={activeNavId!}
            onSelect={onNavSelect!}
            collapsed={sidebarCollapsed}
            onToggleCollapse={onToggleSidebar!}
            resolvedTheme={resolvedTheme}
            sectionLabel={sidebarSectionLabel}
            expandLabel={sidebarExpandLabel}
            collapseLabel={sidebarCollapseLabel}
          />
        )}
        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            overflowY: fullHeight ? 'hidden' : 'auto',
            overflowX: 'hidden',
            display: fullHeight ? 'flex' : 'block',
            flexDirection: 'column',
            userSelect: 'text'
          }}
        >
          {fullHeight ? (
            <Box
              sx={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                px: 2.5,
                py: 2
              }}
            >
              {children}
            </Box>
          ) : (
            <Box sx={{ maxWidth, mx: 'auto', px: 3, py: 2.5 }}>{children}</Box>
          )}
        </Box>
      </Box>
      {statusBar && <StatusBar resolvedTheme={resolvedTheme}>{statusBar}</StatusBar>}
    </Box>
  );
}
