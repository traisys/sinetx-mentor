import { Box, Button, IconButton, Stack, Tooltip } from '@mui/material';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import { useI18n } from '../../renderer/i18n';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export interface AiMentorFloatingDockProps {
  hasKey: boolean;
  resolvedTheme: ResolvedTheme;
  onStartLoupe: () => void;
  onOpenChat: () => void;
}

export function AiMentorFloatingDock({
  hasKey,
  resolvedTheme,
  onStartLoupe,
  onOpenChat
}: AiMentorFloatingDockProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];

  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      sx={{
        position: 'fixed',
        right: 18,
        bottom: 36,
        zIndex: 1300
      }}
    >
      <Tooltip title={t('ai.loupe.tooltip')} placement="top">
        <IconButton
          onClick={onStartLoupe}
          aria-label={t('ai.loupe.button')}
          sx={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            bgcolor: 'background.paper',
            color: 'secondary.main',
            border: '1.5px solid',
            borderColor: tokens.accentMagentaBorder,
            boxShadow:
              resolvedTheme === 'dark'
                ? '0 6px 20px rgba(0, 0, 0, 0.55)'
                : '0 6px 18px rgba(15, 23, 42, 0.16)',
            '&:hover': {
              bgcolor: tokens.accentMagentaBg,
              borderColor: tokens.accentMagenta,
              transform: 'translateY(-1px)'
            },
            transition: 'transform 140ms ease, background-color 140ms ease'
          }}
        >
          <SearchOutlinedIcon sx={{ fontSize: 19 }} />
        </IconButton>
      </Tooltip>

      <Tooltip title={t('ai.chat.openTooltip')} placement="top">
        <Button
          variant="contained"
          onClick={onOpenChat}
          startIcon={<SmartToyOutlinedIcon sx={{ fontSize: 18 }} />}
          sx={{
            borderRadius: 999,
            px: 1.85,
            py: 0.75,
            textTransform: 'none',
            fontWeight: 600,
            fontSize: 12.5,
            background: `linear-gradient(135deg, ${tokens.primary} 0%, ${tokens.accentMagenta} 100%)`,
            color: '#FFFFFF',
            boxShadow:
              resolvedTheme === 'dark'
                ? '0 8px 24px rgba(0, 0, 0, 0.55)'
                : '0 8px 22px rgba(27, 111, 238, 0.30)',
            '&:hover': {
              filter: 'brightness(1.08)',
              transform: 'translateY(-1px)'
            },
            transition: 'transform 140ms ease, filter 140ms ease'
          }}
        >
          <Stack direction="row" spacing={0.8} alignItems="center">
            <span>{t('ai.title')}</span>
            <Box
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                bgcolor: hasKey ? '#4ADE80' : '#FBBF24',
                boxShadow: hasKey
                  ? '0 0 0 2px rgba(74, 222, 128, 0.35)'
                  : '0 0 0 2px rgba(251, 191, 36, 0.35)'
              }}
            />
          </Stack>
        </Button>
      </Tooltip>
    </Stack>
  );
}
