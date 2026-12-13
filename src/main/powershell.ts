import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { DiagnosticResult } from '../shared/types';

const execFileAsync = promisify(execFile);

const POWERSHELL_TIMEOUT_MS = 15000;

/**
 * F06 — a single predefined, read-only PowerShell command. Arbitrary commands
 * from the user interface are never accepted: no parameter reaches this module.
 */
export async function runPowerShellDiagnostic(): Promise<DiagnosticResult> {
  const startedAt = Date.now();
  const script =
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
    '$os = Get-CimInstance Win32_OperatingSystem; ' +
    'Write-Output ("OS=" + $os.Caption); ' +
    'Write-Output ("Version=" + $os.Version); ' +
    'Write-Output ("Build=" + $os.BuildNumber); ' +
    'Write-Output ("Architecture=" + $os.OSArchitecture)';
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: POWERSHELL_TIMEOUT_MS, windowsHide: true, maxBuffer: 1024 * 1024 }
    );
    const info = stdout.trim();
    if (!info) {
      return {
        id: 'powershell',
        label: 'PowerShell execution',
        status: 'FAILED',
        message: 'PowerShell returned no information.',
        durationMs: Date.now() - startedAt
      };
    }
    return {
      id: 'powershell',
      label: 'PowerShell execution',
      status: 'PASSED',
      message: info,
      durationMs: Date.now() - startedAt
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      id: 'powershell',
      label: 'PowerShell execution',
      status: 'FAILED',
      message: `PowerShell execution failed: ${message}`,
      durationMs: Date.now() - startedAt
    };
  }
}
