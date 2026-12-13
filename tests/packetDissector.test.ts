import { describe, expect, it } from 'vitest';
import { buildDumpcapPipeArgs } from '../src/main/engines/capture/captureSession';
import {
  decodeXmlEntities,
  formatHexDumpRows,
  parseTsharkHexDump,
  parseTsharkPdml,
  validateDisplayFilter,
  validateFrameNumber
} from '../src/shared/packetDissector';
import { computeTrafficStats } from '../src/shared/trafficStats';
import type { CapturedPacketSummary } from '../src/shared/captureTypes';

describe('Stage 2 display filter & frame validators', () => {
  it('validates Wireshark display filters and rejects control characters', () => {
    expect(validateDisplayFilter('')).toBe('');
    expect(validateDisplayFilter('  tcp.port == 443 && dns  ')).toBe('tcp.port == 443 && dns');
    expect(validateDisplayFilter('tcp\nwhoami')).toBeNull();
    expect(validateDisplayFilter('tcp\0bad')).toBeNull();
    expect(validateDisplayFilter('a'.repeat(600))).toBeNull();
    expect(validateDisplayFilter(42)).toBeNull();
  });

  it('validates 1-based positive integer frame numbers', () => {
    expect(validateFrameNumber(1)).toBe(1);
    expect(validateFrameNumber(500)).toBe(500);
    expect(validateFrameNumber(0)).toBeNull();
    expect(validateFrameNumber(-3)).toBeNull();
    expect(validateFrameNumber(1.5)).toBeNull();
    expect(validateFrameNumber('abc')).toBeNull();
  });

  it('builds safe dumpcap pipe arguments and rejects flag injection', () => {
    const args = buildDumpcapPipeArgs('\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}');
    expect(args).toEqual(['-i', '\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}', '-q', '-w', '-']);
    expect(() => buildDumpcapPipeArgs('-w C:\\evil.pcap')).toThrow();
  });
});

describe('PDML protocol tree and HEX dump parsers', () => {
  it('decodes XML entities cleanly', () => {
    expect(decodeXmlEntities('A &amp; B &lt;tag&gt; &quot;q&quot; &#x2192; &#65;')).toBe(
      'A & B <tag> "q" → A'
    );
  });

  it('parses Wireshark PDML into nested protocol layers while skipping geninfo and hidden fields', () => {
    const samplePdml = `<?xml version="1.0" encoding="utf-8"?>
<pdml version="0" creator="wireshark/4.6.9">
<packet>
  <proto name="geninfo" pos="0" showname="General information" size="74">
    <field name="num" pos="0" show="1" showname="Number" size="74"/>
  </proto>
  <proto name="eth" showname="Ethernet II, Src: aa:bb:cc:dd:ee:01, Dst: 11:22:33:44:55:66" size="14" pos="0">
    <field name="eth.dst" showname="Destination: 11:22:33:44:55:66" size="6" pos="0" show="11:22:33:44:55:66">
      <field name="eth.dst_resolved" showname="Hidden helper" hide="yes" size="6" pos="0" show="foo"/>
      <field name="eth.lg" showname="LG bit: Globally unique" size="1" pos="0" show="0"/>
    </field>
    <field name="eth.type" showname="Type: IPv4 (0x0800)" size="2" pos="12" show="0x0800"/>
  </proto>
  <proto name="tcp" showname="Transmission Control Protocol, Src Port: 443, Dst Port: 53770" size="20" pos="34">
    <field name="tcp.srcport" showname="Source Port: 443" size="2" pos="34" show="443"/>
  </proto>
</packet>
</pdml>`;

    const layers = parseTsharkPdml(samplePdml);
    expect(layers).toHaveLength(2);
    expect(layers[0].name).toBe('eth');
    expect(layers[0].pos).toBe(0);
    expect(layers[0].size).toBe(14);
    expect(layers[0].children).toHaveLength(2);
    // Hidden child field must be skipped, visible child preserved.
    expect(layers[0].children[0].children).toHaveLength(1);
    expect(layers[0].children[0].children[0].name).toBe('eth.lg');
    expect(layers[1].name).toBe('tcp');
    expect(layers[1].children[0].pos).toBe(34);
    expect(layers[1].children[0].size).toBe(2);
  });

  it('parses primary frame bytes from tshark -x and stops before secondary tabs', () => {
    const sampleHex = [
      '0000  90 5c 44 98 98 2f 04 92 26 cd 56 7f 86 dd 60 06   .\\D../..&.V...`.',
      '0010  63 32 00 15                                       c2..',
      '',
      '0000  de ad be ef                                       ....'
    ].join('\r\n');

    const bytes = parseTsharkHexDump(sampleHex);
    expect(bytes).toHaveLength(20);
    expect(bytes[0]).toBe(0x90);
    expect(bytes[1]).toBe(0x5c);
    expect(bytes[19]).toBe(0x15);

    const rows = formatHexDumpRows(bytes);
    expect(rows).toHaveLength(2);
    expect(rows[0].offsetHex).toBe('0000');
    expect(rows[0].cells).toHaveLength(16);
    expect(rows[1].offsetHex).toBe('0010');
    expect(rows[1].cells).toHaveLength(4);
    expect(rows[1].cells[0].ascii).toBe('c');
    expect(rows[1].cells[2].ascii).toBe('.');
  });
});

describe('traffic statistics aggregator', () => {
  it('handles empty packet lists cleanly', () => {
    const empty = computeTrafficStats([]);
    expect(empty.totalPackets).toBe(0);
    expect(empty.protocols).toEqual([]);
    expect(empty.topEndpoints).toEqual([]);
  });

  it('computes protocol shares, average packet bytes, duration, and top talkers', () => {
    const packets: CapturedPacketSummary[] = [
      {
        no: 1,
        timeRelative: 0.0,
        timestampEpoch: 1000,
        source: '192.168.0.10',
        destination: '1.1.1.1',
        protocol: 'DNS',
        length: 80,
        info: 'Query'
      },
      {
        no: 2,
        timeRelative: 0.5,
        timestampEpoch: 1000.5,
        source: '192.168.0.10',
        destination: '192.168.0.1',
        protocol: 'TCP',
        length: 1000,
        info: 'ACK'
      },
      {
        no: 3,
        timeRelative: 2.0,
        timestampEpoch: 1002,
        source: '192.168.0.1',
        destination: '192.168.0.10',
        protocol: 'TCP',
        length: 1000,
        info: 'ACK'
      },
      {
        no: 4,
        timeRelative: 2.5,
        timestampEpoch: 1002.5,
        source: '192.168.0.10',
        destination: '1.1.1.1',
        protocol: 'TLSv1.3',
        length: 520,
        info: 'Client Hello'
      }
    ];

    const stats = computeTrafficStats(packets, 5);
    expect(stats.totalPackets).toBe(4);
    expect(stats.totalBytes).toBe(2600);
    expect(stats.averagePacketBytes).toBe(650);
    expect(stats.durationSeconds).toBe(2.5);
    expect(stats.protocols[0]).toEqual({
      protocol: 'TCP',
      packets: 2,
      bytes: 2000,
      sharePercent: 50
    });
    expect(stats.topEndpoints[0].address).toBe('192.168.0.10');
    expect(stats.topEndpoints[0].totalPackets).toBe(4);
  });
});
