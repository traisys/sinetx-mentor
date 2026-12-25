import type { ReactNode } from 'react';
import { Box, Divider, IconButton, Tooltip, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import MenuIcon from '@mui/icons-material/Menu';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export const SIDEBAR_EXPANDED_WIDTH = 228;
export const SIDEBAR_COLLAPSED_WIDTH = 56;

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export interface SidebarProps {
  items?: NavItem[];
  groups?: NavGroup[];
  footerItems?: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  resolvedTheme: ResolvedTheme;
  sectionLabel?: string;
  expandLabel?: string;
  collapseLabel?: string;
}

interface SidebarNavButtonProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  resolvedTheme: ResolvedTheme;
  onClick: () => void;
}

function SidebarNavButton({
  item,
  active,
  collapsed,
  resolvedTheme,
  onClick
}: SidebarNavButtonProps) {
  const tokens = THEME_COLORS[resolvedTheme];

  const button = (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={item.label}
      sx={{
        position: 'relative',
        width: '100%',
        height: 38,
        border: 0,
        borderRadius: 1.5,
        px: collapsed ? 0 : 1.25,
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        gap: collapsed ? 0 : 1.25,
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: 'inherit',
        bgcolor: active ? tokens.sidebarActiveBg : 'transparent',
        color: active ? tokens.primaryText : 'text.secondary',
        transition: 'background-color 120ms ease, color 120ms ease',
        '&:hover': {
          bgcolor: active ? tokens.sidebarActiveBg : tokens.sidebarHover,
          color: active ? tokens.primaryText : 'text.primary'
        },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: -2
        },
        '&::before': active
          ? {
              content: '""',
              position: 'absolute',
              left: 0,
              top: 8,
              bottom: 8,
              width: 3,
              borderRadius: '0 3px 3px 0',
              bgcolor: tokens.sidebarActiveIndicator
            }
          : undefined
      }}
    >
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          '& svg': { fontSize: 19 }
        }}
      >
        {item.icon}
      </Box>
      {!collapsed && (
        <Typography
          variant="body2"
          noWrap
          sx={{
            fontSize: '0.84rem',
            fontWeight: active ? 600 : 500,
            color: 'inherit',
            lineHeight: 1.2
          }}
        >
          {item.label}
        </Typography>
      )}
    </Box>
  );

  if (collapsed) {
    return (
      <Tooltip title={item.label} placement="right" arrow>
        {button}
      </Tooltip>
    );
  }
  return button;
}

/**
 * Classic collapsible left navigation sidebar for desktop applications:
 *  - Expands to show icon + label, collapses to a compact icon rail
 *  - Main items at the top, utility/Settings items pinned to the bottom
 */
export function Sidebar({
  items = [],
  groups,
  footerItems = [],
  activeId,
  onSelect,
  collapsed,
  onToggleCollapse,
  resolvedTheme,
  sectionLabel = 'WORKSPACE',
  expandLabel = 'Expand sidebar',
  collapseLabel = 'Collapse sidebar'
}: SidebarProps) {
  const tokens = THEME_COLORS[resolvedTheme];
  const toggleLabel = collapsed ? expandLabel : collapseLabel;
  const hasGroups = Boolean(groups && groups.length > 0);
  const topLabel = hasGroups ? groups![0].label : sectionLabel;

  return (
    <Box
      component="aside"
      aria-label="Primary navigation"
      sx={{
        width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
        minWidth: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: tokens.sidebar,
        borderRight: '1px solid',
        borderColor: tokens.border,
        userSelect: 'none',
        transition: 'width 160ms ease, min-width 160ms ease',
        overflow: 'hidden'
      }}
    >
      <Box
        sx={{
          height: 40,
          px: collapsed ? 0 : 1.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          flexShrink: 0
        }}
      >
        {!collapsed && (
          <Typography
            variant="caption"
            noWrap
            sx={{
              pl: 0.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: 'text.secondary',
              fontSize: '0.68rem'
            }}
          >
            {topLabel}
          </Typography>
        )}
        <Tooltip title={toggleLabel} placement={collapsed ? 'right' : 'bottom'}>
          <IconButton
            size="small"
            onClick={onToggleCollapse}
            aria-label={toggleLabel}
            sx={{
              color: 'text.secondary',
              '&:hover': { color: 'text.primary', bgcolor: tokens.sidebarHover }
            }}
          >
            {collapsed ? <MenuIcon fontSize="small" /> : <ChevronLeftIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Box>

      <Box
        component="nav"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          px: 1,
          py: 0.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5
        }}
      >
        {hasGroups
          ? groups!.map((group, idx) => (
              <Box
                key={group.id}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.5,
                  mt: idx === 0 ? 0 : 1.25
                }}
              >
                {idx > 0 &&
                  (collapsed ? (
                    <Divider sx={{ my: 0.5 }} />
                  ) : (
                    <Typography
                      variant="caption"
                      noWrap
                      sx={{
                        px: 0.75,
                        pt: 0.25,
                        pb: 0.25,
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        color: 'text.secondary',
                        fontSize: '0.66rem',
                        textTransform: 'uppercase'
                      }}
                    >
                      {group.label}
                    </Typography>
                  ))}
                {group.items.map((item) => (
                  <SidebarNavButton
                    key={item.id}
                    item={item}
                    active={item.id === activeId}
                    collapsed={collapsed}
                    resolvedTheme={resolvedTheme}
                    onClick={() => onSelect(item.id)}
                  />
                ))}
              </Box>
            ))
          : items.map((item) => (
              <SidebarNavButton
                key={item.id}
                item={item}
                active={item.id === activeId}
                collapsed={collapsed}
                resolvedTheme={resolvedTheme}
                onClick={() => onSelect(item.id)}
              />
            ))}
      </Box>

      {footerItems.length > 0 && (
        <Box sx={{ flexShrink: 0, px: 1, pb: 1 }}>
          <Divider sx={{ mb: 1 }} />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {footerItems.map((item) => (
              <SidebarNavButton
                key={item.id}
                item={item}
                active={item.id === activeId}
                collapsed={collapsed}
                resolvedTheme={resolvedTheme}
                onClick={() => onSelect(item.id)}
              />
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
