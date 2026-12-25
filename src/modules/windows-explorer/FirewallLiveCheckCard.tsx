import { useState } from 'react';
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
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshIcon from '@mui/icons-material/Refresh';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import { useI18n } from '../../renderer/i18n';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import type { FirewallLiveCheckSnapshot } from '../../shared/windowsArchitectureTypes';

export interface FirewallLiveCheckCardProps {
  resolvedTheme: ResolvedTheme;
  onLiveSnapshotChange: (snapshot: FirewallLiveCheckSnapshot | null) => void;
  onAnalyzeWithMentor: (snapshot: FirewallLiveCheckSnapshot) => void;
}

export function FirewallLiveCheckCard({
  resolvedTheme,
  onLiveSnapshotChange,
  onAnalyzeWithMentor
}: FirewallLiveCheckCardProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];

  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<FirewallLiveCheckSnapshot | null>(null);

  const handleRunCheck = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setLoading(true);
    try {
      const result = await api.runFirewallLiveCheck();
      setSnapshot(result);
      onLiveSnapshotChange(result.ok ? result : null);
    } catch (error) {
      const failed: FirewallLiveCheckSnapshot = {
        ok: false,
        collectedAt: new Date().toISOString(),
        durationMs: 0,
        services: [],
        profiles: [],
        connectionProfiles: [],
        enabledInboundAllowCount: 0,
        enabledInboundBlockCount: 0,
        listeningTcpCount: 0,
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
            <SecurityOutlinedIcon color="success" fontSize="small" />
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {t('winExplorer.liveCheck.title')}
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
                {t('winExplorer.liveCheck.subtitle')}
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
            onClick={() => void handleRunCheck()}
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

            {/* Services (MpsSvc & BFE) */}
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.5 }}
              >
                {t('winExplorer.liveCheck.servicesLabel')}
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {snapshot.services.map((svc) => {
                  const running = svc.status.toLowerCase() === 'running';
                  return (
                    <Chip
                      key={svc.name}
                      size="small"
                      color={running ? 'success' : 'error'}
                      variant="outlined"
                      icon={
                        running ? (
                          <CheckCircleOutlineIcon sx={{ fontSize: '15px !important' }} />
                        ) : (
                          <ErrorOutlineIcon sx={{ fontSize: '15px !important' }} />
                        )
                      }
                      label={`${svc.name}: ${svc.status} (${svc.startType})`}
                      sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                    />
                  );
                })}
              </Stack>
            </Box>

            {/* Firewall Profiles */}
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.5 }}
              >
                {t('winExplorer.liveCheck.profilesLabel')}
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {snapshot.profiles.map((prof) => (
                  <Chip
                    key={prof.name}
                    size="small"
                    color={prof.enabled ? 'primary' : 'warning'}
                    variant="outlined"
                    label={`${prof.name}: ${prof.enabled ? 'ON' : 'OFF'} (In: ${prof.defaultInboundAction})`}
                    sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                  />
                ))}
              </Stack>
            </Box>

            {/* Active Network Categories & Counters */}
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {snapshot.connectionProfiles.map((cp) => (
                <Chip
                  key={`${cp.interfaceAlias}-${cp.name}`}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  label={`${cp.interfaceAlias}: ${cp.networkCategory}`}
                  sx={{ fontSize: '0.71rem' }}
                />
              ))}
              <Chip
                size="small"
                variant="outlined"
                label={t('winExplorer.liveCheck.rulesChip', {
                  allow: snapshot.enabledInboundAllowCount,
                  block: snapshot.enabledInboundBlockCount
                })}
                sx={{ fontSize: '0.71rem' }}
              />
              <Chip
                size="small"
                variant="outlined"
                label={t('winExplorer.liveCheck.tcpChip', { count: snapshot.listeningTcpCount })}
                sx={{ fontSize: '0.71rem' }}
              />
            </Stack>

            {/* Level 5: Interpret with AI Mentor */}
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
