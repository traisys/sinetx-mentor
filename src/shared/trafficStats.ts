import type {
  CapturedPacketSummary,
  EndpointStatRow,
  ProtocolStatRow,
  TrafficStatsSnapshot
} from './captureTypes';

/**
 * Pure session statistics aggregator for Packet Analyzer (F14).
 * Computes protocol distribution and top talkers directly from captured or
 * loaded packet summaries.
 */
export function computeTrafficStats(
  packets: CapturedPacketSummary[],
  topLimit = 10
): TrafficStatsSnapshot {
  if (packets.length === 0) {
    return {
      totalPackets: 0,
      totalBytes: 0,
      averagePacketBytes: 0,
      durationSeconds: 0,
      protocols: [],
      topEndpoints: []
    };
  }

  let totalBytes = 0;
  let minTime = Number.POSITIVE_INFINITY;
  let maxTime = Number.NEGATIVE_INFINITY;

  const protoMap = new Map<string, { packets: number; bytes: number }>();
  const endpointMap = new Map<
    string,
    { sentPackets: number; receivedPackets: number; totalBytes: number }
  >();

  for (const pkt of packets) {
    const len = Math.max(0, pkt.length);
    totalBytes += len;

    if (Number.isFinite(pkt.timeRelative)) {
      if (pkt.timeRelative < minTime) minTime = pkt.timeRelative;
      if (pkt.timeRelative > maxTime) maxTime = pkt.timeRelative;
    }

    const protoKey = pkt.protocol || 'UNKNOWN';
    const protoEntry = protoMap.get(protoKey);
    if (protoEntry) {
      protoEntry.packets += 1;
      protoEntry.bytes += len;
    } else {
      protoMap.set(protoKey, { packets: 1, bytes: len });
    }

    if (pkt.source && pkt.source !== '—') {
      const src = endpointMap.get(pkt.source);
      if (src) {
        src.sentPackets += 1;
        src.totalBytes += len;
      } else {
        endpointMap.set(pkt.source, { sentPackets: 1, receivedPackets: 0, totalBytes: len });
      }
    }

    if (pkt.destination && pkt.destination !== '—') {
      const dst = endpointMap.get(pkt.destination);
      if (dst) {
        dst.receivedPackets += 1;
        dst.totalBytes += len;
      } else {
        endpointMap.set(pkt.destination, { sentPackets: 0, receivedPackets: 1, totalBytes: len });
      }
    }
  }

  const totalPackets = packets.length;
  const protocols: ProtocolStatRow[] = Array.from(protoMap.entries())
    .map(([protocol, counts]) => ({
      protocol,
      packets: counts.packets,
      bytes: counts.bytes,
      sharePercent: Number(((counts.packets / totalPackets) * 100).toFixed(1))
    }))
    .sort((a, b) => b.packets - a.packets || b.bytes - a.bytes);

  const topEndpoints: EndpointStatRow[] = Array.from(endpointMap.entries())
    .map(([address, counts]) => ({
      address,
      sentPackets: counts.sentPackets,
      receivedPackets: counts.receivedPackets,
      totalPackets: counts.sentPackets + counts.receivedPackets,
      totalBytes: counts.totalBytes
    }))
    .sort((a, b) => b.totalBytes - a.totalBytes || b.totalPackets - a.totalPackets)
    .slice(0, Math.max(1, topLimit));

  const durationSeconds =
    Number.isFinite(minTime) && Number.isFinite(maxTime) && maxTime >= minTime
      ? Number((maxTime - minTime).toFixed(3))
      : 0;

  return {
    totalPackets,
    totalBytes,
    averagePacketBytes: Math.round(totalBytes / totalPackets),
    durationSeconds,
    protocols,
    topEndpoints
  };
}
