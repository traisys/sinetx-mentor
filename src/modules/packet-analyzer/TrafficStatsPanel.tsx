import { useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import { useI18n } from '../../renderer/i18n';
import { formatBytes } from '../../shared/format';
import { computeTrafficStats } from '../../shared/trafficStats';
import type { CapturedPacketSummary } from '../../shared/captureTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface TrafficStatsPanelProps {
  packets: CapturedPacketSummary[];
}

export function TrafficStatsPanel({ packets }: TrafficStatsPanelProps) {
  const { t } = useI18n();
  const stats = useMemo(() => computeTrafficStats(packets, 8), [packets]);

  return (
    <Card sx={{ flexShrink: 0, maxHeight: 260, overflowY: 'auto' }}>
      <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          {t('packet.stats.panelTitle')}
        </Typography>

        {stats.totalPackets === 0 ? (
          <Typography variant="caption" color="text.secondary">
            {t('packet.stats.empty')}
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {/* Summary strip */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
                gap: 1.25
              }}
            >
              <Box sx={{ p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('packet.stats.totalPackets')}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: MONO_FONT }}>
                  {stats.totalPackets.toLocaleString()}
                </Typography>
              </Box>
              <Box sx={{ p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('packet.stats.totalBytes')}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: MONO_FONT }}>
                  {formatBytes(stats.totalBytes)}
                </Typography>
              </Box>
              <Box sx={{ p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('packet.stats.avgSize')}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: MONO_FONT }}>
                  {stats.averagePacketBytes} B
                </Typography>
              </Box>
              <Box sx={{ p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t('packet.stats.duration')}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: MONO_FONT }}>
                  {stats.durationSeconds.toFixed(2)} s
                </Typography>
              </Box>
            </Box>

            <Divider />

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              {/* Protocols */}
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                  {t('packet.stats.protocolsHeading')}
                </Typography>
                <Table size="small" sx={{ mt: 0.5 }}>
                  <TableHead>
                    <TableRow sx={{ '& th': { py: 0.35, fontSize: '0.72rem', color: 'text.secondary' } }}>
                      <TableCell sx={{ pl: 0 }}>{t('packet.stats.colProtocol')}</TableCell>
                      <TableCell align="right">{t('packet.stats.colPackets')}</TableCell>
                      <TableCell align="right">{t('packet.stats.colBytes')}</TableCell>
                      <TableCell sx={{ width: 96, pr: 0 }}>{t('packet.stats.colShare')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.protocols.slice(0, 8).map((row) => (
                      <TableRow key={row.protocol} sx={{ '& td': { py: 0.35, fontSize: '0.74rem' } }}>
                        <TableCell sx={{ pl: 0, fontFamily: MONO_FONT, fontWeight: 600 }}>
                          {row.protocol}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {row.packets.toLocaleString()}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {formatBytes(row.bytes)}
                        </TableCell>
                        <TableCell sx={{ pr: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(100, row.sharePercent)}
                              sx={{ flex: 1, height: 5, borderRadius: 2 }}
                            />
                            <Typography variant="caption" sx={{ fontFamily: MONO_FONT, minWidth: 36, textAlign: 'right' }}>
                              {row.sharePercent}%
                            </Typography>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>

              {/* Top Talkers */}
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                  {t('packet.stats.endpointsHeading')}
                </Typography>
                <Table size="small" sx={{ mt: 0.5 }}>
                  <TableHead>
                    <TableRow sx={{ '& th': { py: 0.35, fontSize: '0.72rem', color: 'text.secondary' } }}>
                      <TableCell sx={{ pl: 0 }}>{t('packet.stats.colAddress')}</TableCell>
                      <TableCell align="right">{t('packet.stats.colSentRecv')}</TableCell>
                      <TableCell align="right" sx={{ pr: 0 }}>
                        {t('packet.stats.colBytes')}
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.topEndpoints.map((ep) => (
                      <TableRow key={ep.address} sx={{ '& td': { py: 0.35, fontSize: '0.74rem' } }}>
                        <TableCell
                          sx={{
                            pl: 0,
                            fontFamily: MONO_FONT,
                            maxWidth: 180,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          title={ep.address}
                        >
                          {ep.address}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {ep.sentPackets} / {ep.receivedPackets}
                        </TableCell>
                        <TableCell align="right" sx={{ pr: 0, fontFamily: MONO_FONT }}>
                          {formatBytes(ep.totalBytes)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Box>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
