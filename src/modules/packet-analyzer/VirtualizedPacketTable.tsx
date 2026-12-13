import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useI18n } from '../../renderer/i18n';
import { computeVirtualWindow } from '../../shared/captureParsers';
import type { CapturedPacketSummary } from '../../shared/captureTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export const PACKET_ROW_HEIGHT = 28;
const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface VirtualizedPacketTableProps {
  packets: CapturedPacketSummary[];
  selectedNo: number | null;
  onSelect: (packet: CapturedPacketSummary) => void;
  autoScroll: boolean;
  resolvedTheme: ResolvedTheme;
}

interface ProtocolTone {
  bg: string;
  fg: string;
}

function getProtocolTone(protocol: string, resolvedTheme: ResolvedTheme): ProtocolTone {
  const isDark = resolvedTheme === 'dark';
  const upper = protocol.toUpperCase();
  if (
    upper.includes('TLS') ||
    upper.includes('SSL') ||
    upper.includes('HTTP') ||
    upper.includes('QUIC')
  ) {
    return isDark
      ? { bg: 'rgba(236, 34, 139, 0.20)', fg: '#f472b6' }
      : { bg: 'rgba(219, 39, 119, 0.12)', fg: '#be185d' };
  }
  if (upper === 'TCP') {
    return isDark
      ? { bg: 'rgba(59, 130, 246, 0.20)', fg: '#60a5fa' }
      : { bg: 'rgba(37, 99, 235, 0.12)', fg: '#1d4ed8' };
  }
  if (upper.includes('DNS') || upper.includes('DHCP') || upper.includes('MDNS')) {
    return isDark
      ? { bg: 'rgba(74, 222, 128, 0.18)', fg: '#4ade80' }
      : { bg: 'rgba(21, 128, 61, 0.12)', fg: '#15803d' };
  }
  if (upper.includes('ARP') || upper.includes('ICMP') || upper.includes('IGMP')) {
    return isDark
      ? { bg: 'rgba(251, 191, 36, 0.18)', fg: '#fbbf24' }
      : { bg: 'rgba(180, 83, 9, 0.12)', fg: '#b45309' };
  }
  return isDark
    ? { bg: 'rgba(148, 163, 184, 0.16)', fg: '#cbd5e1' }
    : { bg: 'rgba(71, 85, 105, 0.10)', fg: '#334155' };
}

const GRID_COLUMNS = '64px 88px minmax(140px, 1.15fr) minmax(140px, 1.15fr) 92px 68px minmax(200px, 2.2fr)';

export function VirtualizedPacketTable({
  packets,
  selectedNo,
  onSelect,
  autoScroll,
  resolvedTheme
}: VirtualizedPacketTableProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const updateHeight = () => {
      setViewportHeight(el.clientHeight || 400);
    };
    updateHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!autoScroll) return;
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = Math.max(0, packets.length * PACKET_ROW_HEIGHT - el.clientHeight);
    el.scrollTop = targetTop;
    setScrollTop(targetTop);
  }, [autoScroll, packets.length]);

  const windowSlice = useMemo(
    () => computeVirtualWindow(packets.length, scrollTop, viewportHeight, PACKET_ROW_HEIGHT, 14),
    [packets.length, scrollTop, viewportHeight]
  );

  const visibleRows = useMemo(
    () => packets.slice(windowSlice.startIndex, windowSlice.endIndex),
    [packets, windowSlice.startIndex, windowSlice.endIndex]
  );

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid',
        borderColor: tokens.border,
        borderRadius: 1.5,
        bgcolor: tokens.surface,
        overflow: 'hidden'
      }}
    >
      {/* Fixed table header */}
      <Box
        role="row"
        sx={{
          display: 'grid',
          gridTemplateColumns: GRID_COLUMNS,
          alignItems: 'center',
          height: 32,
          px: 1.25,
          gap: 1,
          bgcolor: resolvedTheme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(16,24,40,0.035)',
          borderBottom: '1px solid',
          borderColor: tokens.border,
          flexShrink: 0,
          userSelect: 'none'
        }}
      >
        <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'right', color: 'text.secondary' }}>
          {t('packet.col.no')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'right', color: 'text.secondary' }}>
          {t('packet.col.time')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {t('packet.col.source')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {t('packet.col.destination')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {t('packet.col.protocol')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'right', color: 'text.secondary' }}>
          {t('packet.col.length')}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {t('packet.col.info')}
        </Typography>
      </Box>

      {/* Virtualized scroll container */}
      <Box
        ref={scrollRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'auto',
          position: 'relative'
        }}
      >
        <Box sx={{ height: windowSlice.totalHeight, position: 'relative', minWidth: 780 }}>
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${windowSlice.offsetY}px)`
            }}
          >
            {visibleRows.map((packet, idx) => {
              const absoluteIdx = windowSlice.startIndex + idx;
              const isSelected = selectedNo === packet.no;
              const tone = getProtocolTone(packet.protocol, resolvedTheme);
              const zebraBg =
                absoluteIdx % 2 === 1
                  ? resolvedTheme === 'dark'
                    ? 'rgba(255,255,255,0.015)'
                    : 'rgba(16,24,40,0.018)'
                  : 'transparent';

              return (
                <Box
                  key={`${packet.no}-${absoluteIdx}`}
                  role="row"
                  onClick={() => onSelect(packet)}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: GRID_COLUMNS,
                    alignItems: 'center',
                    height: PACKET_ROW_HEIGHT,
                    px: 1.25,
                    gap: 1,
                    cursor: 'pointer',
                    borderBottom: '1px solid',
                    borderColor:
                      resolvedTheme === 'dark'
                        ? 'rgba(255,255,255,0.035)'
                        : 'rgba(16,24,40,0.045)',
                    bgcolor: isSelected ? tokens.sidebarActiveBg : zebraBg,
                    '&:hover': {
                      bgcolor: isSelected ? tokens.sidebarActiveBg : tokens.sidebarHover
                    }
                  }}
                >
                  <Typography
                    noWrap
                    sx={{
                      fontFamily: MONO_FONT,
                      fontSize: '0.76rem',
                      textAlign: 'right',
                      color: 'text.secondary'
                    }}
                  >
                    {packet.no}
                  </Typography>
                  <Typography
                    noWrap
                    sx={{
                      fontFamily: MONO_FONT,
                      fontSize: '0.76rem',
                      textAlign: 'right',
                      color: 'text.secondary'
                    }}
                  >
                    {packet.timeRelative.toFixed(4)}
                  </Typography>
                  <Typography
                    noWrap
                    title={packet.srcMac ? `${packet.source} (${packet.srcMac})` : packet.source}
                    sx={{ fontFamily: MONO_FONT, fontSize: '0.77rem' }}
                  >
                    {packet.source}
                  </Typography>
                  <Typography
                    noWrap
                    title={
                      packet.dstMac
                        ? `${packet.destination} (${packet.dstMac})`
                        : packet.destination
                    }
                    sx={{ fontFamily: MONO_FONT, fontSize: '0.77rem' }}
                  >
                    {packet.destination}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                    <Box
                      component="span"
                      sx={{
                        px: 0.75,
                        py: 0.1,
                        borderRadius: 0.75,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        fontFamily: MONO_FONT,
                        bgcolor: tone.bg,
                        color: tone.fg,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {packet.protocol}
                    </Box>
                  </Box>
                  <Typography
                    noWrap
                    sx={{
                      fontFamily: MONO_FONT,
                      fontSize: '0.76rem',
                      textAlign: 'right',
                      color: 'text.secondary'
                    }}
                  >
                    {packet.length}
                  </Typography>
                  <Typography
                    noWrap
                    title={packet.info}
                    sx={{
                      fontFamily: MONO_FONT,
                      fontSize: '0.76rem',
                      color: 'text.primary'
                    }}
                  >
                    {packet.info || '—'}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
