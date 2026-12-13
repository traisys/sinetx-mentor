import { describe, expect, it } from 'vitest';
import {
  createPendingDiagnostics,
  isSuccessfulRun,
  summarizeDiagnostics,
  upsertDiagnostic
} from '../src/shared/diagnostics';
import type { DiagnosticResult } from '../src/shared/types';

describe('diagnostic processing', () => {
  it('starts every required check as NOT TESTED', () => {
    const pending = createPendingDiagnostics();
    expect(pending).toHaveLength(6);
    expect(pending.every((item) => item.status === 'NOT TESTED')).toBe(true);
  });

  it('replaces an existing result instead of duplicating it', () => {
    const pending = createPendingDiagnostics();
    const updated: DiagnosticResult = {
      id: 'ipc',
      label: 'IPC communication',
      status: 'PASSED',
      message: 'ok',
      durationMs: 5
    };
    const next = upsertDiagnostic(pending, updated);
    expect(next).toHaveLength(6);
    expect(next.find((item) => item.id === 'ipc')?.status).toBe('PASSED');
  });

  it('never reports success unless every check passed', () => {
    const pending = createPendingDiagnostics();
    expect(isSuccessfulRun(pending)).toBe(false);
    const failed = upsertDiagnostic(pending, {
      id: 'sqlite',
      label: 'SQLite',
      status: 'FAILED',
      message: 'boom',
      durationMs: 3
    });
    expect(isSuccessfulRun(failed)).toBe(false);
  });

  it('summarises mixed statuses', () => {
    const list: DiagnosticResult[] = [
      { id: 'ipc', label: 'IPC', status: 'PASSED', message: '', durationMs: 1 },
      { id: 'sqlite', label: 'SQLite', status: 'FAILED', message: 'x', durationMs: 1 },
      { id: 'json', label: 'JSON', status: 'NOT TESTED', message: '', durationMs: 0 }
    ];
    const summary = summarizeDiagnostics(list);
    expect(summary).toContain('1 passed');
    expect(summary).toContain('1 failed');
    expect(summary).toContain('pending');
  });
});
