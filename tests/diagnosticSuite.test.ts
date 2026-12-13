import { describe, expect, it } from 'vitest';
import { runDiagnosticSuite } from '../src/main/diagnostics';
import type { DiagnosticDatabase } from '../src/main/diagnostics';
import type { CaptureEnvironmentStatus } from '../src/shared/captureTypes';
import { buildReport, parseReportText, serializeReport } from '../src/shared/report';
import type { DiagnosticResult, RuntimeInformation, SystemInformation } from '../src/shared/types';

const passingDatabase: DiagnosticDatabase = {
  runDiagnostic: () => ({ ok: true, message: 'Wrote and read back test record.' })
};

const failingDatabase: DiagnosticDatabase = {
  runDiagnostic: () => {
    throw new Error('disk is read-only');
  }
};

const passingPowerShell = async (): Promise<DiagnosticResult> => ({
  id: 'powershell',
  label: 'PowerShell execution',
  status: 'PASSED',
  message: 'OS=Windows 10 Pro',
  durationMs: 1
});

const failingPowerShell = async (): Promise<DiagnosticResult> => ({
  id: 'powershell',
  label: 'PowerShell execution',
  status: 'FAILED',
  message: 'PowerShell execution failed: timeout',
  durationMs: 1
});

const passingCaptureEnv = async (): Promise<CaptureEnvironmentStatus> => ({
  ready: true,
  npcap: { installed: true, running: true, serviceStatus: 'Running', driverDirExists: true },
  tshark: { found: true, path: 'C:\\Program Files\\Wireshark\\tshark.exe', version: '4.6.9' },
  dumpcap: { found: true, path: 'C:\\Program Files\\Wireshark\\dumpcap.exe', version: '4.6.9' },
  customWiresharkPath: '',
  checkedAt: '2026-12-07T00:00:00.000Z'
});

const missingCaptureEnv = async (): Promise<CaptureEnvironmentStatus> => ({
  ready: false,
  npcap: { installed: false, running: false, serviceStatus: 'Not Installed', driverDirExists: false },
  tshark: { found: false, path: null, version: null },
  dumpcap: { found: false, path: null, version: null },
  customWiresharkPath: '',
  checkedAt: '2026-12-07T00:00:00.000Z',
  summaryError: 'Npcap missing.'
});

describe('diagnostic suite in the main process', () => {
  it('runs all six checks and passes when every operation succeeds', async () => {
    const results = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: 'ipc-test-1',
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });
    expect(results).toHaveLength(6);
    expect(results.every((item) => item.status === 'PASSED')).toBe(true);
    expect(results.map((item) => item.id)).toEqual([
      'electronRuntime',
      'ipc',
      'sqlite',
      'powershell',
      'json',
      'captureEngine'
    ]);
  });

  it('reports a database failure as FAILED and never as PASSED', async () => {
    const results = await runDiagnosticSuite({
      database: failingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: 'ipc-test-2',
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });
    const sqlite = results.find((item) => item.id === 'sqlite');
    expect(sqlite?.status).toBe('FAILED');
    expect(sqlite?.message).toContain('read-only');
  });

  it('propagates a PowerShell failure instead of reporting success', async () => {
    const results = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: 'ipc-test-3',
      runPowerShell: failingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });
    expect(results.find((item) => item.id === 'powershell')?.status).toBe('FAILED');
  });

  it('fails the captureEngine check when Npcap or TShark is unavailable', async () => {
    const results = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: 'ipc-test-cap',
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: missingCaptureEnv
    });
    const cap = results.find((item) => item.id === 'captureEngine');
    expect(cap?.status).toBe('FAILED');
    expect(cap?.message).toContain('Npcap missing');
  });

  it('fails the runtime check when the main process is not ready', async () => {
    const results = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: false,
      electronVersion: '',
      ipcProbe: 'ipc-test-4',
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });
    expect(results.find((item) => item.id === 'electronRuntime')?.status).toBe('FAILED');
  });

  it('fails the IPC check when no valid probe token arrived', async () => {
    const results = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: null,
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });
    expect(results.find((item) => item.id === 'ipc')?.status).toBe('FAILED');
  });

  it('a saved report contains all real diagnostic results including captureEngine', async () => {
    const diagnostics = await runDiagnosticSuite({
      database: passingDatabase,
      electronReady: true,
      electronVersion: '33.2.1',
      ipcProbe: 'ipc-test-5',
      runPowerShell: passingPowerShell,
      checkCaptureEnvironment: passingCaptureEnv
    });

    const system: SystemInformation = {
      osName: 'Windows 10 Pro',
      osVersion: '10.0.19045',
      computerName: 'TEST-PC',
      architecture: 'x64',
      processorModel: 'CPU',
      totalRamBytes: 1,
      availableRamBytes: 1,
      systemDriveFreeBytes: 1,
      applicationDriveFreeBytes: 1,
      collectedAt: '2026-01-01T00:00:00.000Z'
    };
    const runtime: RuntimeInformation = {
      applicationVersion: '0.1.0',
      electronVersion: '33.2.1',
      embeddedNodeVersion: '20.18.1',
      chromiumVersion: '130.0.6723.137',
      executionMode: 'Development',
      developmentNodeVersion: 'v26.7.0',
      platform: 'win32'
    };

    const saved = buildReport('0.1.0', system, runtime, diagnostics);
    const loaded = parseReportText(serializeReport(saved));

    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.report.diagnostics).toHaveLength(6);
    expect(loaded.report.diagnostics.every((item) => item.status === 'PASSED')).toBe(true);
    expect(loaded.report.diagnostics.some((item) => item.status === 'NOT TESTED')).toBe(false);
  });
});
