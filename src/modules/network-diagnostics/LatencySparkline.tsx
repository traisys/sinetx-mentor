import { Box, Typography } from '@mui/material';
import type { PingSample } from '../../shared/networkTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export interface LatencySparklineProps {
  samples: PingSample[];
  resolvedTheme: ResolvedTheme;
}

export function LatencySparkline({ samples, resolvedTheme }: LatencySparklineProps) {
  const tokens = THEME_COLORS[resolvedTheme];
  const recent = samples.slice(-60);
  const width = 760;
  const height = 110;
  const padLeft = 48;
  const padRight = 12;
  const padTop = 10;
  const padBottom = 16;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const rtts = recent
    .map((s) => s.rttMs)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const maxRtt = Math.max(10, ...rtts);

  if (recent.length === 0) {
    return (
      <Box sx={{ height: 80, display: 'grid', placeItems: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          —
        </Typography>
      </Box>
    );
  }

  const slotW = chartW / Math.max(1, recent.length);
  const barW = Math.max(3, Math.min(14, slotW * 0.68));

  return (
    <Box sx={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', maxHeight: 120, display: 'block' }}
        role="img"
        aria-label="Ping latency timeline"
      >
        {[1, 0.5, 0].map((ratio) => {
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
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fill={tokens.mutedForeground}
                fontSize="10"
                fontFamily='"Cascadia Mono", Consolas, monospace'
              >
                {Math.round(maxRtt * ratio)}ms
              </text>
            </g>
          );
        })}

        {recent.map((sample, idx) => {
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          if (sample.status !== 'reply' || sample.rttMs === null) {
            return (
              <rect
                key={sample.seq}
                x={x}
                y={padTop}
                width={barW}
                height={chartH}
                rx="2"
                fill={tokens.accentMagenta}
                opacity="0.72"
              />
            );
          }
          const h = Math.max(3, (sample.rttMs / maxRtt) * chartH);
          const y = padTop + chartH - h;
          return (
            <rect
              key={sample.seq}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx="2"
              fill={tokens.primaryText}
              opacity="0.88"
            />
          );
        })}
      </svg>
    </Box>
  );
}
