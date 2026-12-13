import { execFile } from 'node:child_process';
import { statfsSync } from 'node:fs';
import { cpus, freemem, hostname, release, totalmem, type } from 'node:os';
import { promisify } from 'node:util';
import type { SystemInformation } from '../shared/types';

const execFileAsync = promisify(execFile);

/** Read-only PowerShell query for the Windows edition/version (F02). */
async function readWindowsCaption(): Promise<{ caption: string; version: string }> {
  // OutputEncoding is set for this child process only, so non-ASCII Windows
  // captions arrive as UTF-8 instead of the legacy OEM code page.
  const script =
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
    '$os = Get-CimInstance Win32_OperatingSystem; ' +
    'Write-Output $os.Caption; Write-Output $os.Version';
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 10000, windowsHide: true, maxBuffer: 1024 * 1024 }
    );
    const lines = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return { caption: lines[0] ?? type(), version: lines[1] ?? release() };
  } catch {
    return { caption: type(), version: release() };
  }
}

function driveFreeBytes(driveRoot: string): number {
  try {
    const stats = statfsSync(driveRoot);
    return stats.bsize * stats.bavail;
  } catch {
    return 0;
  }
}

function readProcessorModel(): string {
  const list = cpus();
  const rawModel = list[0]?.model;
  const model = typeof rawModel === 'string' ? rawModel.replace(/\s+/g, ' ').trim() : '';
  if (!model) return 'Unknown';
  return list.length > 1 ? `${model} (${list.length} logical cores)` : model;
}

/** Collects real system information; never returns hardcoded demo values (F02). */
export async function collectSystemInformation(appPath: string): Promise<SystemInformation> {
  const windows = await readWindowsCaption();
  const systemDrive = process.env.SystemDrive ?? 'C:';
  return {
    osName: windows.caption,
    osVersion: windows.version,
    computerName: hostname(),
    architecture: process.arch,
    processorModel: readProcessorModel(),
    totalRamBytes: totalmem(),
    availableRamBytes: freemem(),
    systemDriveFreeBytes: driveFreeBytes(`${systemDrive}\\`),
    applicationDriveFreeBytes: driveFreeBytes(appPath),
    collectedAt: new Date().toISOString()
  };
}
