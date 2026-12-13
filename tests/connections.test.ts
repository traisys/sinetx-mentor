import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { ConnectionMonitorEngine } from '../src/main/engines/connections';
import {
  aggregateConnectionsByApplication,
  isExternalRemoteAddress,
  isLoopbackAddress,
  parseEndpointToken,
  parseNetstatAno,
  parseTasklistCsv
} from '../src/shared/connectionParsers';

describe('Connection Monitor parsers & aggregation (v0.6.0)', () => {
  it('parses IPv4, IPv6 bracketed, and wildcard endpoint tokens', () => {
    expect(parseEndpointToken('192.168.0.10:443')).toEqual({ address: '192.168.0.10', port: 443 });
    expect(parseEndpointToken('[::]:445')).toEqual({ address: '::', port: 445 });
    expect(parseEndpointToken('[fe80::1%12]:5353')).toEqual({
      address: 'fe80::1%12',
      port: 5353
    });
    expect(parseEndpointToken('*:*')).toEqual({ address: '*', port: null });
  });

  it('classifies loopback and external remote addresses accurately', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('127.0.0.53')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('192.168.0.1')).toBe(false);

    expect(isExternalRemoteAddress('1.1.1.1')).toBe(true);
    expect(isExternalRemoteAddress('192.168.0.1')).toBe(true);
    expect(isExternalRemoteAddress('127.0.0.1')).toBe(false);
    expect(isExternalRemoteAddress('0.0.0.0')).toBe(false);
    expect(isExternalRemoteAddress('::')).toBe(false);
    expect(isExternalRemoteAddress('*')).toBe(false);
  });

  it('parses tasklist /FO CSV /NH output including localized memory spacing', () => {
    const sampleCsv = [
      '"System Idle Process","0","Services","0","8 КБ"',
      '"System","4","Services","0","168 КБ"',
      '"svchost.exe","1240","Services","0","42 812 КБ"',
      '"chrome.exe","8456","Console","1","256 120 КБ"'
    ].join('\r\n');

    const map = parseTasklistCsv(sampleCsv);
    expect(map.get(0)).toBe('System Idle Process');
    expect(map.get(4)).toBe('System');
    expect(map.get(1240)).toBe('svchost.exe');
    expect(map.get(8456)).toBe('chrome.exe');
  });

  it('parses netstat -ano TCP/UDP IPv4/IPv6 rows, tracks isNew diff, and aggregates by app', () => {
    const pidMap = new Map<number, string>([
      [4, 'System'],
      [1240, 'svchost.exe'],
      [8456, 'chrome.exe'],
      [8457, 'chrome.exe']
    ]);

    const netstat1 = [
      'Активные подключения',
      '',
      '  Имя    Локальный адрес        Внешний адрес          Состояние       PID',
      '  TCP    0.0.0.0:445            0.0.0.0:0              LISTENING       4',
      '  TCP    192.168.0.10:51234     1.1.1.1:443            ESTABLISHED     8456',
      '  TCP    127.0.0.1:8080         127.0.0.1:52000        ESTABLISHED     8457',
      '  TCP    [::]:445               [::]:0                 LISTENING       4',
      '  UDP    0.0.0.0:5353           *:*                                    1240'
    ].join('\r\n');

    const rows1 = parseNetstatAno(netstat1, pidMap, null);
    expect(rows1).toHaveLength(5);
    expect(rows1.every((r) => !r.isNew)).toBe(true);

    const httpsRow = rows1.find((r) => r.remoteAddress === '1.1.1.1');
    expect(httpsRow?.processName).toBe('chrome.exe');
    expect(httpsRow?.service).toBe('HTTPS');
    expect(httpsRow?.isLoopback).toBe(false);

    const loopbackRow = rows1.find((r) => r.localAddress === '127.0.0.1');
    expect(loopbackRow?.isLoopback).toBe(true);

    const prevKeys = new Set(rows1.map((r) => r.key));
    const netstat2 =
      netstat1 + '\r\n  TCP    192.168.0.10:51299     8.8.8.8:443            ESTABLISHED     8456';

    const rows2 = parseNetstatAno(netstat2, pidMap, prevKeys);
    expect(rows2).toHaveLength(6);
    const newRows = rows2.filter((r) => r.isNew);
    expect(newRows).toHaveLength(1);
    expect(newRows[0].remoteAddress).toBe('8.8.8.8');
    // New rows sort to the top.
    expect(rows2[0].isNew).toBe(true);

    const apps = aggregateConnectionsByApplication(rows2);
    const chrome = apps.find((a) => a.processName === 'chrome.exe');
    expect(chrome).toBeDefined();
    expect(chrome?.pids).toEqual([8456, 8457]);
    expect(chrome?.tcpEstablished).toBe(3);
    expect(chrome?.uniqueRemoteHosts).toBe(2);
    expect(chrome?.totalSockets).toBe(3);

    const sys = apps.find((a) => a.processName === 'System');
    expect(sys?.tcpListening).toBe(2);
  });

  it('persists external TCP connection history in SQLite, increments hits, and clears cleanly', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-conn-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    const sampleRows = [
      {
        key: 'TCP|192.168.0.10:51000|1.1.1.1:443|8456',
        protocol: 'TCP' as const,
        localAddress: '192.168.0.10',
        localPort: 51000,
        remoteAddress: '1.1.1.1',
        remotePort: 443,
        state: 'ESTABLISHED',
        pid: 8456,
        processName: 'chrome.exe',
        service: 'HTTPS',
        isLoopback: false,
        isNew: true
      }
    ];

    db1.recordConnectionHistory(sampleRows, '2026-12-07T10:00:00.000Z');
    db1.recordConnectionHistory(sampleRows, '2026-12-07T10:01:00.000Z');
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const history = db2.listConnectionHistory(50);
    expect(history).toHaveLength(1);
    expect(history[0].processName).toBe('chrome.exe');
    expect(history[0].remoteAddress).toBe('1.1.1.1');
    expect(history[0].remotePort).toBe(443);
    expect(history[0].hitCount).toBe(2);
    expect(history[0].firstSeenAt).toBe('2026-12-07T10:00:00.000Z');
    expect(history[0].lastSeenAt).toBe('2026-12-07T10:01:00.000Z');

    db2.clearConnectionHistory();
    expect(db2.listConnectionHistory(50)).toHaveLength(0);
    db2.close();
  });

  it('collects a real live connection snapshot on the Windows host', async () => {
    const engine = new ConnectionMonitorEngine();
    const snap = await engine.collect(null, true);
    expect(snap.totalCount).toBeGreaterThan(0);
    expect(snap.connections.length).toBe(snap.totalCount);
    expect(snap.byApplication.length).toBeGreaterThan(0);
    expect(snap.tcpCount + snap.udpCount).toBe(snap.totalCount);
  }, 15000);
});
