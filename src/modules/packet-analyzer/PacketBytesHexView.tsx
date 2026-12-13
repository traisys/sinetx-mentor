import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { useI18n } from '../../renderer/i18n';
import { formatHexDumpRows } from '../../shared/packetDissector';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface PacketBytesHexViewProps {
  rawBytes: number[];
  highlightPos: number;
  highlightSize: number;
  resolvedTheme: ResolvedTheme;
}

export function PacketBytesHexView({
  rawBytes,
  highlightPos,
  highlightSize,
  resolvedTheme
}: PacketBytesHexViewProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const [clickedByteIdx, setClickedByteIdx] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setClickedByteIdx(null);
  }, [rawBytes]);

  useEffect(() => {
    if (highlightSize <= 0 || !containerRef.current) return;
    const targetRow = Math.floor(highlightPos / 16);
    const rowEl = containerRef.current.querySelector(`[data-hex-row="${targetRow}"]`);
    if (rowEl && typeof rowEl.scrollIntoView === 'function') {
      rowEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightPos, highlightSize]);

  const rows = useMemo(() => formatHexDumpRows(rawBytes), [rawBytes]);

  const isHighlighted = (idx: number): boolean => {
    if (clickedByteIdx !== null && idx === clickedByteIdx) return true;
    return highlightSize > 0 && idx >= highlightPos && idx < highlightPos + highlightSize;
  };

  const clickedByteVal =
    clickedByteIdx !== null && clickedByteIdx < rawBytes.length ? rawBytes[clickedByteIdx] : null;

  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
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
      {/* Header */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          height: 30,
          px: 1.25,
          bgcolor: resolvedTheme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(16,24,40,0.035)',
          borderBottom: '1px solid',
          borderColor: tokens.border,
          flexShrink: 0,
          userSelect: 'none'
        }}
      >
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {t('packet.bytes.title')}
        </Typography>

        {clickedByteVal !== null && clickedByteIdx !== null ? (
          <Typography
            variant="caption"
            sx={{ fontFamily: MONO_FONT, fontSize: '0.7rem', color: tokens.accentMagenta }}
          >
            {t('packet.bytes.selectedByte', {
              hex: `0x${clickedByteVal.toString(16).padStart(2, '0').toUpperCase()}`,
              dec: clickedByteVal,
              offset: clickedByteIdx.toString(16).padStart(4, '0')
            })}
          </Typography>
        ) : highlightSize > 0 ? (
          <Typography
            variant="caption"
            sx={{ fontFamily: MONO_FONT, fontSize: '0.7rem', color: tokens.primaryText }}
          >
            {t('packet.bytes.selectedRange', { pos: highlightPos, size: highlightSize })}
          </Typography>
        ) : null}
      </Stack>

      {/* Body */}
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'auto',
          p: 1,
          fontFamily: MONO_FONT,
          fontSize: '0.74rem',
          lineHeight: 1.55
        }}
      >
        {rows.length === 0 ? (
          <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', p: 2 }}>
            <Typography variant="caption" color="text.secondary" textAlign="center">
              {t('packet.bytes.empty')}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ minWidth: 500 }}>
            {rows.map((row, rowIndex) => (
              <Box
                key={row.offsetHex}
                data-hex-row={rowIndex}
                sx={{ display: 'flex', alignItems: 'center', whiteSpace: 'pre' }}
              >
                {/* Offset */}
                <Box
                  component="span"
                  sx={{
                    color: 'text.secondary',
                    mr: 1.5,
                    userSelect: 'none',
                    opacity: 0.8
                  }}
                >
                  {row.offsetHex}
                </Box>

                {/* Hex columns (8 + 8) */}
                <Box component="span" sx={{ display: 'inline-flex', mr: 1.75 }}>
                  {Array.from({ length: 16 }).map((_, colIdx) => {
                    const cell = row.cells[colIdx];
                    const gapAfter8 = colIdx === 7 ? '8px' : '3px';
                    if (!cell) {
                      return (
                        <Box
                          key={`empty-${colIdx}`}
                          component="span"
                          sx={{ width: '18px', mr: gapAfter8, display: 'inline-block' }}
                        >
                          {'  '}
                        </Box>
                      );
                    }
                    const active = isHighlighted(cell.index);
                    const isClicked = clickedByteIdx === cell.index;
                    return (
                      <Box
                        key={cell.index}
                        component="span"
                        onClick={() => setClickedByteIdx(cell.index)}
                        sx={{
                          px: '2px',
                          mr: gapAfter8,
                          borderRadius: '3px',
                          cursor: 'pointer',
                          bgcolor: isClicked
                            ? tokens.accentMagentaBg
                            : active
                              ? tokens.sidebarActiveBg
                              : 'transparent',
                          color: isClicked
                            ? tokens.accentMagenta
                            : active
                              ? tokens.primaryText
                              : 'text.primary',
                          fontWeight: active ? 700 : 400
                        }}
                      >
                        {cell.hex}
                      </Box>
                    );
                  })}
                </Box>

                {/* ASCII column */}
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    pl: 1,
                    borderLeft: '1px solid',
                    borderColor: tokens.border
                  }}
                >
                  {row.cells.map((cell) => {
                    const active = isHighlighted(cell.index);
                    const isClicked = clickedByteIdx === cell.index;
                    return (
                      <Box
                        key={`a-${cell.index}`}
                        component="span"
                        onClick={() => setClickedByteIdx(cell.index)}
                        sx={{
                          cursor: 'pointer',
                          borderRadius: '2px',
                          bgcolor: isClicked
                            ? tokens.accentMagentaBg
                            : active
                              ? tokens.sidebarActiveBg
                              : 'transparent',
                          color: isClicked
                            ? tokens.accentMagenta
                            : active
                              ? tokens.primaryText
                              : cell.ascii === '.'
                                ? 'text.secondary'
                                : 'text.primary',
                          fontWeight: active ? 700 : 400
                        }}
                      >
                        {cell.ascii}
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
