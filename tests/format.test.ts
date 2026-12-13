import { describe, expect, it } from 'vitest';
import { formatBytes, formatRuntimeInfoRows, formatSystemInfoRows } from '../src/shared/format';
import type { RuntimeInformation } from '../src/shared/types';

describe('formatBytes', () => {
  it('formats byte sizes with sensible precision', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('2 KB');
    expect(formatBytes(17_106_550_784)).toBe('15.9 GB');
  });

  it('rejects invalid input without throwing', () => {
    expect(formatBytes(-1)).toBe('Unknown');
    expect(formatBytes(Number.NaN)).toBe('Unknown');
  });
});

describe('system information rows', () => {
  it('contains every required field with real values', () => {
    const rows = formatSystemInfoRows({
      osName: 'Windows 10 Pro',
      osVersion: '10.0.19045',
      computerName: 'TEST-PC',
      architecture: 'x64',
      processorModel: 'AMD Athlon X4 950',
      totalRamBytes: 17_106_550_784,
      availableRamBytes: 9_000_000_000,
      systemDriveFreeBytes: 87_314_878_464,
      applicationDriveFreeBytes: 90_000_000_000,
      collectedAt: '2026-01-01T00:00:00.000Z'
    });
    const labels = rows.map((row) => row.label);
    expect(labels).toContain('Operating system');
    expect(labels).toContain('Computer name');
    expect(labels).toContain('Total RAM');
    expect(labels).toContain('Application drive free space');
    expect(rows[0].value).toContain('Windows 10 Pro');
  });
});

describe('runtime information rows', () => {
  it('keeps the development Node.js separate from Electron Node.js', () => {
    const runtime: RuntimeInformation = {
      applicationVersion: '0.1.0',
      electronVersion: '33.2.1',
      embeddedNodeVersion: '20.18.1',
      chromiumVersion: '130.0.6723.137',
      executionMode: 'Development',
      developmentNodeVersion: 'v26.7.0',
      platform: 'win32'
    };
    const rows = formatRuntimeInfoRows(runtime);
    expect(rows.find((row) => row.label === 'Node.js (embedded in Electron)')?.value).toBe(
      '20.18.1'
    );
    expect(rows.find((row) => row.label === 'Node.js (development environment)')?.value).toBe(
      'v26.7.0'
    );
  });
});
