import { appendFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { APP_CONFIG } from '../shared/appConfig';
import type { DiagnosticResult } from '../shared/types';

let logDirectoryReady = false;

function logFilePath(): string {
  return join(app.getPath('logs'), APP_CONFIG.logFileName);
}

function ensureLogDirectory(): void {
  if (logDirectoryReady) return;
  // app.getPath('logs') resolves to %APPDATA%\<app>\logs on Windows.
  mkdirSync(app.getPath('logs'), { recursive: true });
  logDirectoryReady = true;
}

/**
 * Appends a timestamped line to the application log. Logging must never break
 * a user action, so every failure here is swallowed.
 */
export function appendLog(message: string): void {
  try {
    ensureLogDirectory();
    const line = `${new Date().toISOString()} ${message}\n`;
    void appendFile(logFilePath(), line, 'utf8').catch(() => undefined);
  } catch {
    // Logging is best effort.
  }
}

/** Records one diagnostic run so a failed check can be investigated later. */
export function appendDiagnosticLog(results: DiagnosticResult[]): void {
  try {
    ensureLogDirectory();
    const passed = results.filter((item) => item.status === 'PASSED').length;
    const failed = results.filter((item) => item.status === 'FAILED').length;
    const lines = [
      `Diagnostics: ${passed} passed, ${failed} failed, ${results.length} total`
    ];
    for (const item of results) {
      const detail = item.message.replace(/\s+/g, ' ').slice(0, 300);
      lines.push(`  ${item.status} | ${item.id} | ${detail}`);
    }
    void appendFile(
      logFilePath(),
      `${new Date().toISOString()} ${lines.join('\n')}\n`,
      'utf8'
    ).catch(() => undefined);
  } catch {
    // Logging is best effort.
  }
}

export function getLogFilePath(): string {
  return logFilePath();
}
