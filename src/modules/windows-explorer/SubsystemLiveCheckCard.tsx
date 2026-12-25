import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Typography
} from '@mui/material';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useI18n } from '../../renderer/i18n';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import type {
  SubsystemLiveCheckKind,
  SubsystemLiveCheckSnapshot
} from '../../shared/windowsArchitectureTypes';

export interface SubsystemLiveCheckCardProps {
  kind: SubsystemLiveCheckKind;
  title: string;
  subtitle: string;
  resolvedTheme: ResolvedTheme;
  onLiveSnapshotChange: (snapshot: SubsystemLiveCheckSnapshot | null) => void;
  onAnalyzeWithMentor: (snapshot: SubsystemLiveCheckSnapshot) => void;
}

export function SubsystemLiveCheckCard({
  kind,
  title,
  subtitle,
  resolvedTheme,
  onLiveSnapshotChange,
  onAnalyzeWithMentor
}: SubsystemLiveCheckCardProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);

  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<SubsystemLiveCheckSnapshot | null>(null);

  // Reset snapshot when switching subsystem kind
  useEffect(() => {
    setSnapshot(null);
    onLiveSnapshotChange(null);
  }, [kind, onLiveSnapshotChange]);

  const handleRun = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setLoading(true);
    try {
      const res = await api.runSubsystemLiveCheck(kind);
      setSnapshot(res);
      onLiveSnapshotChange(res.ok ? res : null);
    } catch (error) {
      const failed: SubsystemLiveCheckSnapshot = {
        ok: false,
        kind,
        collectedAt: new Date().toISOString(),
        durationMs: 0,
        sections: [],
        rawSummaryText: '',
        error: error instanceof Error ? error.message : String(error)
      };
      setSnapshot(failed);
      onLiveSnapshotChange(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      sx={{
        border: '1.5px solid',
        borderColor: snapshot?.ok ? 'success.main' : tokens.border,
        bgcolor:
          resolvedTheme === 'dark' ? 'rgba(34,197,94,0.04)' : 'rgba(22,163,74,0.03)'
      }}
    >
      <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          spacing={1}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <MonitorHeartOutlinedIcon color="success" fontSize="small" />
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {title}
                </Typography>
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  label={t('winExplorer.liveCheck.badge')}
                  sx={{ height: 20, fontSize: '0.64rem', fontWeight: 700 }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
            </Box>
          </Stack>

          <Button
            size="small"
            variant="contained"
            color="success"
            disabled={loading}
            startIcon={
              loading ? (
                <CircularProgress size={14} color="inherit" />
              ) : snapshot ? (
                <RefreshIcon sx={{ fontSize: 16 }} />
              ) : (
                <PlayArrowRoundedIcon sx={{ fontSize: 16 }} />
              )
            }
            onClick={() => void handleRun()}
            sx={{ textTransform: 'none', fontWeight: 600, flexShrink: 0 }}
          >
            {loading
              ? t('winExplorer.liveCheck.running')
              : snapshot
                ? t('winExplorer.liveCheck.refresh')
                : t('winExplorer.liveCheck.run')}
          </Button>
        </Stack>

        {snapshot && !snapshot.ok && (
          <Alert severity="error" sx={{ mt: 1.25, py: 0.4 }}>
            {snapshot.error ?? t('winExplorer.liveCheck.failed')}
          </Alert>
        )}

        {snapshot && snapshot.ok && (
          <Stack spacing={1.25} sx={{ mt: 1.5 }}>
            <Divider />

            {snapshot.sections.map((sec) => (
              <Box key={sec.title.en}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.5 }}
                >
                  {loc(sec.title)}
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {sec.items.map((item, idx) => (
                    <Chip
                      key={`${item.label}-${idx}`}
                      size="small"
                      color={item.tone ?? 'default'}
                      variant="outlined"
                      label={item.label}
                      sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                    />
                  ))}
                </Stack>
              </Box>
            ))}

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
              sx={{ pt: 0.25 }}
            >
              <Typography variant="caption" color="text.secondary">
                {t('winExplorer.liveCheck.capturedAt', {
                  time: new Date(snapshot.collectedAt).toLocaleTimeString(),
                  ms: snapshot.durationMs
                })}
              </Typography>
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<AutoAwesomeOutlinedIcon sx={{ fontSize: 15 }} />}
                onClick={() => onAnalyzeWithMentor(snapshot)}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                {t('winExplorer.liveCheck.analyzeWithAi')}
              </Button>
            </Stack>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
