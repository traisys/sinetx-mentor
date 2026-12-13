import { describe, expect, it } from 'vitest';
import { buildTsharkCaptureArgs } from '../src/main/engines/capture/captureSession';
import {
  appendToRingBuffer,
  clampMaxPacketBuffer,
  computeVirtualWindow,
  isBenignCaptureStderr,
  matchesPacketFilter,
  parseTsharkFieldLine,
  parseTsharkInterfaceList,
  parseTsharkVersion,
  validateInterfaceId,
  validateWiresharkDir
} from '../src/shared/captureParsers';
import type { CapturedPacketSummary } from '../src/shared/captureTypes';

describe('capture validators and safe argument builder', () => {
  it('accepts valid Windows NPF and loopback interface identifiers', () => {
    expect(validateInterfaceId('\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}')).toBe(
      '\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}'
    );
    expect(validateInterfaceId('\\Device\\NPF_Loopback')).toBe('\\Device\\NPF_Loopback');
    expect(validateInterfaceId('4')).toBe('4');
  });

  it('rejects flag injection, shell metacharacters, whitespace, and non-strings', () => {
    expect(validateInterfaceId('-w C:\\evil.pcap')).toBeNull();
    expect(validateInterfaceId('1; whoami')).toBeNull();
    expect(validateInterfaceId('eth0 && calc.exe')).toBeNull();
    expect(validateInterfaceId('eth0|dir')).toBeNull();
    expect(validateInterfaceId('')).toBeNull();
    expect(validateInterfaceId(null)).toBeNull();
  });

  it('validates custom Wireshark directory paths and rejects unsafe characters', () => {
    expect(validateWiresharkDir('')).toBe('');
    expect(validateWiresharkDir('C:\\Program Files\\Wireshark')).toBe(
      'C:\\Program Files\\Wireshark'
    );
    expect(validateWiresharkDir('C:\\Wireshark|evil')).toBeNull();
    expect(validateWiresharkDir('C:\\Wireshark\r\n')).toBeNull();
    expect(validateWiresharkDir(123)).toBeNull();
  });

  it('clamps packet buffer sizes cleanly', () => {
    expect(clampMaxPacketBuffer(20000)).toBe(20000);
    expect(clampMaxPacketBuffer(5)).toBe(1000);
    expect(clampMaxPacketBuffer(500000)).toBe(100000);
    expect(clampMaxPacketBuffer('not-a-number')).toBe(20000);
  });

  it('builds safe argument arrays for tshark without shell interpolation', () => {
    const args = buildTsharkCaptureArgs('\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}');
    expect(args[0]).toBe('-i');
    expect(args[1]).toBe('\\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037}');
    expect(args).toContain('-l');
    expect(args).toContain('-T');
    expect(args).toContain('fields');
    expect(() => buildTsharkCaptureArgs('-r evil.pcap')).toThrow();
  });
});

describe('tshark/dumpcap output parsers', () => {
  it('parses Windows dumpcap/tshark -D output including Russian names and skips extcaps', () => {
    const sample = [
      '1. \\Device\\NPF_{DE568EE4-E8BB-4EAA-907F-A323B4D7BA79} (Подключение по локальной сети* 10)',
      '4. \\Device\\NPF_{0707E945-B577-4FA5-8773-683B20917037} (Ethernet)',
      '6. \\Device\\NPF_Loopback (Adapter for loopback traffic capture)',
      '7. \\Device\\NPF_{F62B421B-8F1D-4CC9-8587-83ACC275E83C} (Ethernet 2)',
      '8. etwdump (Event Tracing for Windows (ETW) reader)'
    ].join('\r\n');

    const parsed = parseTsharkInterfaceList(sample);
    expect(parsed).toHaveLength(4);
    expect(parsed[0].friendlyName).toBe('Подключение по локальной сети* 10');
    expect(parsed[1].guid).toBe('{0707E945-B577-4FA5-8773-683B20917037}');
    expect(parsed[2].isLoopback).toBe(true);
    expect(parsed.some((p) => p.id === 'etwdump')).toBe(false);
  });

  it('extracts version number from tshark --version', () => {
    expect(
      parseTsharkVersion('TShark (Wireshark) 4.6.9 (v4.6.9-0-g2d548b197c75).\r\nCopyright ...')
    ).toBe('4.6.9');
    expect(parseTsharkVersion('')).toBeNull();
  });

  it('parses tab-separated tshark field lines including MACs and empty Info', () => {
    const tcpLine =
      '2\t0.009432900\t1796655930.627081500\t192.168.0.12\t1.1.1.1\tTCP\t86\t443 → 53770 [ACK]\taa:bb:cc:dd:ee:01\t11:22:33:44:55:66';
    const parsed = parseTsharkFieldLine(tcpLine);
    expect(parsed).toEqual({
      no: 2,
      timeRelative: 0.0094329,
      timestampEpoch: 1796655930.6270815,
      source: '192.168.0.12',
      destination: '1.1.1.1',
      protocol: 'TCP',
      length: 86,
      info: '443 → 53770 [ACK]',
      srcMac: 'aa:bb:cc:dd:ee:01',
      dstMac: '11:22:33:44:55:66'
    });

    const emptyInfoLine = '3\t0.534\t1796655931.1\t10:5a:95:9f:34:74\tff:ff:ff:ff:ff:ff\tARP\t60\t\t\t';
    const parsedEmpty = parseTsharkFieldLine(emptyInfoLine);
    expect(parsedEmpty?.protocol).toBe('ARP');
    expect(parsedEmpty?.info).toBe('');
    expect(parseTsharkFieldLine('not-a-packet')).toBeNull();
  });

  it('distinguishes benign tshark stderr progress from real errors', () => {
    expect(isBenignCaptureStderr("Capturing on 'Ethernet'")).toBe(true);
    expect(isBenignCaptureStderr('5 packets captured')).toBe(true);
    expect(isBenignCaptureStderr('tshark: The capture session could not be initiated')).toBe(false);
  });
});

describe('ring buffer, filtering, and virtual list math', () => {
  it('caps ring buffer cleanly without dropping newest packets', () => {
    const first = appendToRingBuffer([1, 2, 3], [4, 5], 4);
    expect(first.trimmed).toBe(true);
    expect(first.items).toEqual([2, 3, 4, 5]);

    const huge = appendToRingBuffer([1, 2], [10, 11, 12, 13, 14], 3);
    expect(huge.trimmed).toBe(true);
    expect(huge.items).toEqual([12, 13, 14]);
  });

  it('matches multi-term packet filters case-insensitively', () => {
    const pkt: CapturedPacketSummary = {
      no: 42,
      timeRelative: 1.25,
      timestampEpoch: 1700000000,
      source: '192.168.1.10',
      destination: '8.8.8.8',
      protocol: 'DNS',
      length: 74,
      info: 'Standard query A example.com',
      srcMac: 'aa:bb:cc:dd:ee:ff'
    };
    expect(matchesPacketFilter(pkt, '')).toBe(true);
    expect(matchesPacketFilter(pkt, 'dns 8.8.8.8')).toBe(true);
    expect(matchesPacketFilter(pkt, 'example.com')).toBe(true);
    expect(matchesPacketFilter(pkt, '42')).toBe(true);
    expect(matchesPacketFilter(pkt, 'aa:bb:cc')).toBe(true);
    expect(matchesPacketFilter(pkt, 'tcp')).toBe(false);
  });

  it('computes accurate virtual table slice bounds', () => {
    const win = computeVirtualWindow(10000, 2800, 560, 28, 10);
    expect(win.totalHeight).toBe(280000);
    expect(win.startIndex).toBe(90);
    expect(win.endIndex).toBe(131);
    expect(win.offsetY).toBe(90 * 28);
    expect(computeVirtualWindow(0, 0, 500, 28)).toEqual({
      startIndex: 0,
      endIndex: 0,
      offsetY: 0,
      totalHeight: 0
    });
  });
});
