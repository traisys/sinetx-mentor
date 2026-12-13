import { DIAGNOSTIC_LABELS } from '../shared/diagnostics';
import type { CaptureEnvironmentStatus } from '../shared/captureTypes';
import type { DiagnosticResult } from '../shared/types';

export interface DiagnosticDatabase {
  runDiagnostic(): { ok: boolean; message: string };
}

export interface DiagnosticContext {
  database: DiagnosticDatabase;
  electronReady: boolean;
  electronVersion: string;
  ipcProbe: string | null;
  runPowerShell: () => Promise<DiagnosticResult>;
  checkCaptureEnvironment?: () => Promise<CaptureEnvironmentStatus>;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs every self-test check in the main process so saved reports contain real
 * observed outcomes.
 */
export async function runDiagnosticSuite(
  context: DiagnosticContext
): Promise<DiagnosticResult[]> {
  const results: DiagnosticResult[] = [];

  // 1. Electron runtime availability.
  let startedAt = Date.now();
  const runtimeOk = context.electronReady && context.electronVersion.length > 0;
  results.push({
    id: 'electronRuntime',
    label: DIAGNOSTIC_LABELS.electronRuntime,
    status: runtimeOk ? 'PASSED' : 'FAILED',
    message: runtimeOk
      ? `Electron ${context.electronVersion} is running and the main process is ready.`
      : 'The Electron runtime did not report a ready main process.',
    durationMs: Date.now() - startedAt
  });

  // 2. IPC communication.
  startedAt = Date.now();
  const ipcOk =
    typeof context.ipcProbe === 'string' &&
    context.ipcProbe.length > 0 &&
    context.ipcProbe.length <= 64 &&
    /^ipc-[a-zA-Z0-9-]+$/.test(context.ipcProbe);
  results.push({
    id: 'ipc',
    label: DIAGNOSTIC_LABELS.ipc,
    status: ipcOk ? 'PASSED' : 'FAILED',
    message: ipcOk
      ? `Verified IPC round trip (probe ${context.ipcProbe}).`
      : 'IPC probe token was missing or invalid.',
    durationMs: Date.now() - startedAt
  });

  // 3. SQLite write/read.
  startedAt = Date.now();
  let sqliteOk = false;
  let sqliteMessage: string;
  try {
    const outcome = context.database.runDiagnostic();
    sqliteOk = outcome.ok;
    sqliteMessage = outcome.message;
  } catch (error) {
    sqliteMessage = `SQLite operation failed: ${describe(error)}`;
  }
  results.push({
    id: 'sqlite',
    label: DIAGNOSTIC_LABELS.sqlite,
    status: sqliteOk ? 'PASSED' : 'FAILED',
    message: sqliteMessage,
    durationMs: Date.now() - startedAt
  });

  // 4. PowerShell execution.
  startedAt = Date.now();
  try {
    const outcome = await context.runPowerShell();
    results.push({ ...outcome, durationMs: Date.now() - startedAt });
  } catch (error) {
    results.push({
      id: 'powershell',
      label: DIAGNOSTIC_LABELS.powershell,
      status: 'FAILED',
      message: `PowerShell execution failed: ${describe(error)}`,
      durationMs: Date.now() - startedAt
    });
  }

  // 5. JSON serialization and parsing.
  startedAt = Date.now();
  let jsonOk = false;
  let jsonMessage: string;
  try {
    const probe = { id: `probe-${Date.now()}`, values: [1, 2, 3] };
    const text = JSON.stringify(probe);
    const parsed = JSON.parse(text) as { id?: string };
    jsonOk = parsed.id === probe.id;
    jsonMessage = jsonOk
      ? 'Serialised and parsed a probe object.'
      : 'The parsed value did not match the serialised value.';
  } catch (error) {
    jsonMessage = `JSON round trip failed: ${describe(error)}`;
  }
  results.push({
    id: 'json',
    label: DIAGNOSTIC_LABELS.json,
    status: jsonOk ? 'PASSED' : 'FAILED',
    message: jsonMessage,
    durationMs: Date.now() - startedAt
  });

  // 6. Capture engine readiness (Npcap / TShark / Dumpcap).
  startedAt = Date.now();
  if (context.checkCaptureEnvironment) {
    try {
      const env = await context.checkCaptureEnvironment();
      const summary = [
        `Npcap: ${env.npcap.serviceStatus}`,
        `TShark: ${env.tshark.found ? env.tshark.version || 'found' : 'missing'}`,
        `Dumpcap: ${env.dumpcap.found ? env.dumpcap.version || 'found' : 'missing'}`
      ].join(' · ');
      results.push({
        id: 'captureEngine',
        label: DIAGNOSTIC_LABELS.captureEngine,
        status: env.ready ? 'PASSED' : 'FAILED',
        message: env.ready ? summary : `${summary}. ${env.summaryError ?? ''}`.trim(),
        durationMs: Date.now() - startedAt
      });
    } catch (error) {
      results.push({
        id: 'captureEngine',
        label: DIAGNOSTIC_LABELS.captureEngine,
        status: 'FAILED',
        message: `Capture environment probe failed: ${describe(error)}`,
        durationMs: Date.now() - startedAt
      });
    }
  } else {
    results.push({
      id: 'captureEngine',
      label: DIAGNOSTIC_LABELS.captureEngine,
      status: 'FAILED',
      message: 'Capture environment check was not configured.',
      durationMs: Date.now() - startedAt
    });
  }

  return results;
}
