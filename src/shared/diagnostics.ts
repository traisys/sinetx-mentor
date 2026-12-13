import type { DiagnosticId, DiagnosticResult, DiagnosticStatus } from './types';

export const DIAGNOSTIC_LABELS: Record<DiagnosticId, string> = {
  electronRuntime: 'Electron runtime availability',
  ipc: 'IPC communication',
  sqlite: 'SQLite write/read operation',
  powershell: 'PowerShell execution',
  json: 'JSON serialization and parsing',
  captureEngine: 'Capture engine (Npcap / TShark / Dumpcap)'
};

export const DIAGNOSTIC_ORDER: DiagnosticId[] = [
  'electronRuntime',
  'ipc',
  'sqlite',
  'powershell',
  'json',
  'captureEngine'
];

/** Every required self-test check starts as NOT TESTED. */
export function createPendingDiagnostics(): DiagnosticResult[] {
  return DIAGNOSTIC_ORDER.map((id) => ({
    id,
    label: DIAGNOSTIC_LABELS[id],
    status: 'NOT TESTED' as DiagnosticStatus,
    message: 'Not executed yet.',
    durationMs: 0
  }));
}

export function upsertDiagnostic(
  current: DiagnosticResult[],
  next: DiagnosticResult
): DiagnosticResult[] {
  const index = current.findIndex((item) => item.id === next.id);
  if (index === -1) return [...current, next];
  const copy = current.slice();
  copy[index] = next;
  return copy;
}

/** A check may only be PASSED when the operation really succeeded. */
export function isSuccessfulRun(diagnostics: DiagnosticResult[]): boolean {
  return diagnostics.length > 0 && diagnostics.every((item) => item.status === 'PASSED');
}

export function summarizeDiagnostics(diagnostics: DiagnosticResult[]): string {
  const passed = diagnostics.filter((item) => item.status === 'PASSED').length;
  const failed = diagnostics.filter((item) => item.status === 'FAILED').length;
  const pending = diagnostics.filter((item) => item.status === 'NOT TESTED').length;
  const running = diagnostics.filter((item) => item.status === 'RUNNING').length;
  if (pending === 0 && running === 0) {
    return failed === 0
      ? `All ${passed} checks passed.`
      : `${passed} passed, ${failed} failed.`;
  }
  return `${passed} passed, ${failed} failed, ${pending + running} pending.`;
}
