import type { ReactNode } from 'react';
import { Box, Tab, Tabs } from '@mui/material';

export interface LiveLabTabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export interface LiveLabTabBarProps<T extends string> {
  tabs: LiveLabTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
}

export function LiveLabTabBar<T extends string>({
  tabs,
  value,
  onChange
}: LiveLabTabBarProps<T>) {
  return (
    <Box
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        mb: 2,
        flexShrink: 0
      }}
    >
      <Tabs
        value={value}
        onChange={(_e, next: T) => onChange(next)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          minHeight: 38,
          '& .MuiTab-root': {
            minHeight: 38,
            py: 0.75,
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.84rem'
          }
        }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            label={tab.label}
            icon={tab.icon ? <Box sx={{ display: 'inline-flex', '& svg': { fontSize: 17 } }}>{tab.icon}</Box> : undefined}
            iconPosition="start"
          />
        ))}
      </Tabs>
    </Box>
  );
}
