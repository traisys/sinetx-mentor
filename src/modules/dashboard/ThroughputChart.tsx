import { Box, Stack, Typography } from '@mui/material';
import { useI18n } from '../../renderer/i18n';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export interface ThroughputPoint {
  timestamp: string;
  downloadBps: number;
  uploadBps: number;
}

export interface ThroughputChartProps {
  points: ThroughputPoint[];
  resolvedTheme: ResolvedTheme;
}

export function formatBitrate(bytesPerSec: number): string {
  const bitsPerSec = Math.max(0, bytesPerSec) * 8;
  if (bitsPerSec >= 1_000_000) {
    return `${(bitsPerSec / 1_000_000).toFixed(2)} Mb/s`;
  }
  if (bitsPerSec >= 1_000) {
    return `${(bitsPerSec / 1_000).toFixed(1)} Kb/s`;
  }
  return `${Math.round(bitsPerSec)} b/s`;
}

export function ThroughputChart({ points, resolvedTheme }: ThroughputChartProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const width = 760;
  const height = 180;
  const padLeft = 64;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 22;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxBps = Math.max(
    12_500, // 100 Kb/s minimum floor so flat idle lines look calm
    ...points.map((p) => Math.max(p.downloadBps, p.uploadBps))
  );

  const buildPolyline = (selector: (p: ThroughputPoint) => number): string => {
    if (points.length === 0) return '';
    if (points.length === 1) {
      const y = padTop + chartH - (selector(points[0]) / maxBps) * chartH;
      return `${padLeft},${y.toFixed(1)} ${(padLeft + chartW).toFixed(1)},${y.toFixed(1)}`;
    }
    return points
      .map((p, idx) => {
        const x = padLeft + (idx / (points.length - 1)) * chartW;
        const y = padTop + chartH - (selector(p) / maxBps) * chartH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const dlLine = buildPolyline((p) => p.downloadBps);
  const ulLine = buildPolyline((p) => p.uploadBps);
  const dlArea = dlLine
    ? `${padLeft},${padTop + chartH} ${dlLine} ${padLeft + chartW},${padTop + chartH}`
    : '';

  const gridLevels = [1, 0.5, 0];

  return (
    <Box>
      {points.length === 0 ? (
        <Box sx={{ height: 150, display: 'grid', placeItems: 'center' }}>
          <Typography variant="caption" color="text.secondary">
            {t('dash.chart.waiting')}
          </Typography>
        </Box>
      ) : (
        <Box sx={{ width: '100%', overflow: 'hidden' }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', height: 'auto', maxHeight: 195, display: 'block' }}
            role="img"
            aria-label={t('dash.chart.title')}
          >
            <defs>
              <linearGradient id="sinetxDlGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tokens.primary} stopOpacity="0.28" />
                <stop offset="100%" stopColor={tokens.primary} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {gridLevels.map((ratio) => {
              const y = padTop + chartH * (1 - ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + chartW}
                    y2={y}
                    stroke={tokens.border}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={tokens.mutedForeground}
                    fontSize="10"
                    fontFamily='"Cascadia Mono", Consolas, monospace'
                  >
                    {formatBitrate(maxBps * ratio)}
                  </text>
                </g>
              );
            })}

            {dlArea && <polygon points={dlArea} fill="url(#sinetxDlGrad)" />}
            {dlLine && (
              <polyline
                fill="none"
                stroke={tokens.primaryText}
                strokeWidth="2.2"
                strokeLinejoin="round"
                points={dlLine}
              />
            )}
            {ulLine && (
              <polyline
                fill="none"
                stroke={tokens.accentMagenta}
                strokeWidth="2"
                strokeLinejoin="round"
                points={ulLine}
              />
            )}
          </svg>
        </Box>
      )}

      <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 0.75 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: tokens.primaryText }} />
          <Typography variant="caption" color="text.secondary">
            {t('dash.chart.download')}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: tokens.accentMagenta }} />
          <Typography variant="caption" color="text.secondary">
            {t('dash.chart.upload')}
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
