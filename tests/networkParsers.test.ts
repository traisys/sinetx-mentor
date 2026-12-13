import { describe, expect, it } from 'vitest';
import { formatBitrate } from '../src/modules/dashboard/ThroughputChart';
import {
  decodeWindowsConsoleOutput,
  isIpLiteral,
  lookupWellKnownService,
  parseArpTable,
  parseNetstatE,
  parseNetstatTcpCounts,
  parsePingLine,
  parsePortSpec,
  parseTracertHopLine,
  validateHostOrIp
} from '../src/shared/networkParsers';

describe('network host and port validators', () => {
  it('accepts valid hostnames, IPv4, and IPv6 addresses', () => {
    expect(validateHostOrIp('1.1.1.1')).toBe('1.1.1.1');
    expect(validateHostOrIp('  cloudflare.com  ')).toBe('cloudflare.com');
    expect(validateHostOrIp('2606:4700::6810:922')).toBe('2606:4700::6810:922');
    expect(isIpLiteral('192.168.0.1')).toBe(true);
    expect(isIpLiteral('2606:4700::1')).toBe(true);
    expect(isIpLiteral('example.com')).toBe(false);
  });

  it('rejects flag injection, spaces, newlines, and shell metacharacters', () => {
    expect(validateHostOrIp('-t 1.1.1.1')).toBeNull();
    expect(validateHostOrIp('1.1.1.1 && calc')).toBeNull();
    expect(validateHostOrIp('1.1.1.1;whoami')).toBeNull();
    expect(validateHostOrIp('1.1.1.1\nwhoami')).toBeNull();
    expect(validateHostOrIp('')).toBeNull();
    expect(validateHostOrIp(null)).toBeNull();
  });

  it('parses port lists and ranges cleanly while enforcing bounds and 64-port cap', () => {
    expect(parsePortSpec('443, 80, 22-24, 80')).toEqual({
      ok: true,
      ports: [22, 23, 24, 80, 443]
    });
    expect(parsePortSpec('0').ok).toBe(false);
    expect(parsePortSpec('70000').ok).toBe(false);
    expect(parsePortSpec('1-100').ok).toBe(false);
    expect(parsePortSpec('abc').ok).toBe(false);
    expect(lookupWellKnownService(443)).toBe('HTTPS');
    expect(lookupWellKnownService(11434)).toBe('Ollama');
    expect(lookupWellKnownService(54321)).toBe('—');
  });
});

describe('Windows netstat, ARP, ping, and tracert parsers (EN & RU)', () => {
  it('parses netstat -e counters in both English and Russian', () => {
    const en = [
      'Interface Statistics',
      '                           Received            Sent',
      'Bytes                    4039353800      1219554360',
      'Discards                          2               3',
      'Errors                            1               4'
    ].join('\r\n');
    expect(parseNetstatE(en)).toEqual({
      rxBytes: 4039353800,
      txBytes: 1219554360,
      discards: 5,
      errors: 5
    });

    const ru = [
      'Статистика интерфейса',
      'Байты                        100000          250000',
      'Отброшенные                       0               1',
      'Ошибки                            2               0'
    ].join('\r\n');
    expect(parseNetstatE(ru)).toEqual({
      rxBytes: 100000,
      txBytes: 250000,
      discards: 1,
      errors: 2
    });
  });

  it('counts TCP connection states from netstat -n -p tcp', () => {
    const out = [
      '  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING',
      '  TCP    127.0.0.1:53391        127.0.0.1:53392        ESTABLISHED',
      '  TCP    192.168.0.12:51000     1.1.1.1:443            TIME_WAIT'
    ].join('\r\n');
    expect(parseNetstatTcpCounts(out)).toEqual({
      total: 3,
      established: 1,
      listening: 1
    });
  });

  it('parses arp -a output in English and Russian', () => {
    const out = [
      'Interface: 192.168.0.248 --- 0x2',
      '  192.168.0.1           90-5c-44-98-98-2f     dynamic',
      '  192.168.0.255         ff-ff-ff-ff-ff-ff     static',
      'Интерфейс: 10.0.0.5 --- 0x5',
      '  10.0.0.1              aa-bb-cc-dd-ee-ff     динамический'
    ].join('\r\n');
    expect(parseArpTable(out)).toEqual([
      { interfaceIp: '192.168.0.248', ipAddress: '192.168.0.1', macAddress: '90:5c:44:98:98:2f', type: 'Dynamic' },
      { interfaceIp: '192.168.0.248', ipAddress: '192.168.0.255', macAddress: 'ff:ff:ff:ff:ff:ff', type: 'Static' },
      { interfaceIp: '10.0.0.5', ipAddress: '10.0.0.1', macAddress: 'aa:bb:cc:dd:ee:ff', type: 'Dynamic' }
    ]);
  });

  it('parses Windows ping lines in English and Russian (reply, <1ms, timeout, unreachable)', () => {
    const p1 = parsePingLine('Reply from 1.1.1.1: bytes=32 time=14ms TTL=56', 1, '1.1.1.1');
    expect(p1?.status).toBe('reply');
    expect(p1?.rttMs).toBe(14);
    expect(p1?.ttl).toBe(56);
    expect(p1?.bytes).toBe(32);

    const p2 = parsePingLine('Ответ от 127.0.0.1: число байт=32 время<1мс TTL=128', 2, '127.0.0.1');
    expect(p2?.status).toBe('reply');
    expect(p2?.rttMs).toBe(0.5);

    expect(parsePingLine('Request timed out.', 3, '10.0.0.99')?.status).toBe('timeout');
    expect(parsePingLine('Превышен интервал ожидания для запроса.', 4, '10.0.0.99')?.status).toBe(
      'timeout'
    );
    expect(parsePingLine('Destination host unreachable.', 5, '10.0.0.99')?.status).toBe(
      'unreachable'
    );
  });

  it('parses tracert hop lines including <1 ms and timeouts', () => {
    const h1 = parseTracertHopLine('  1    <1 ms     2 ms     1 ms  192.168.0.1');
    expect(h1).toMatchObject({
      hop: 1,
      rtt1Ms: 0.5,
      rtt2Ms: 2,
      rtt3Ms: 1,
      address: '192.168.0.1',
      timedOut: false
    });

    const h2 = parseTracertHopLine('  2     *        *        *     Request timed out.');
    expect(h2).toMatchObject({
      hop: 2,
      rtt1Ms: null,
      rtt2Ms: null,
      rtt3Ms: null,
      timedOut: true
    });
  });

  it('decodes Windows OEM CP866 Russian console bytes cleanly while keeping ASCII and UTF-8 intact', () => {
    // "Ответ от 127.0.0.1: число байт=32 время<1мс TTL=128" encoded in CP866
    const cp866Reply = Buffer.from([
      0x8e, 0xe2, 0xa2, 0xa5, 0xe2, 0x20, 0xae, 0xe2, 0x20, // "Ответ от "
      0x31, 0x32, 0x37, 0x2e, 0x30, 0x2e, 0x30, 0x2e, 0x31, 0x3a, 0x20, // "127.0.0.1: "
      0xa1, 0xa0, 0xa9, 0xe2, 0x3d, 0x33, 0x32, 0x20, // "байт=32 "
      0xa2, 0xe0, 0xa5, 0xac, 0xef, 0x3c, 0x31, 0xac, 0xe1, 0x20, // "время<1мс "
      0x54, 0x54, 0x4c, 0x3d, 0x31, 0x32, 0x38 // "TTL=128"
    ]);
    const decoded = decodeWindowsConsoleOutput(cp866Reply);
    expect(decoded).toBe('Ответ от 127.0.0.1: байт=32 время<1мс TTL=128');
    expect(parsePingLine(decoded, 1, '127.0.0.1')?.rttMs).toBe(0.5);
    expect(decodeWindowsConsoleOutput(Buffer.from('Reply from 1.1.1.1', 'ascii'))).toBe(
      'Reply from 1.1.1.1'
    );
  });

  it('formats bitrates cleanly', () => {
    expect(formatBitrate(0)).toBe('0 b/s');
    expect(formatBitrate(12500)).toBe('100.0 Kb/s');
    expect(formatBitrate(1_250_000)).toBe('10.00 Mb/s');
  });
});
