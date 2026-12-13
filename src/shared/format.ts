/** Pure formatting helpers for system information (F02, §9 test minimum 1). */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const decimals = unit <= 1 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unit]}`;
}

export interface DisplayRow {
  label: string;
  value: string;
}

export interface RawSystemInfo {
  osName: string;
  osVersion: string;
  computerName: string;
  architecture: string;
  processorModel: string;
  totalRamBytes: number;
  availableRamBytes: number;
  systemDriveFreeBytes: number;
  applicationDriveFreeBytes: number;
  collectedAt: string;
}

/** Builds the ordered display rows shown in the System Information section. */
export function formatSystemInfoRows(info: RawSystemInfo): DisplayRow[] {
  return [
    {
      label: 'Operating system',
      value: `${info.osName || 'Unknown'} (${info.osVersion || 'unknown version'})`
    },
    { label: 'Computer name', value: info.computerName || 'Unknown' },
    { label: 'System architecture', value: info.architecture || 'Unknown' },
    { label: 'Processor', value: info.processorModel || 'Unknown' },
    { label: 'Total RAM', value: formatBytes(info.totalRamBytes) },
    { label: 'Available RAM', value: formatBytes(info.availableRamBytes) },
    { label: 'System drive free space', value: formatBytes(info.systemDriveFreeBytes) },
    { label: 'Application drive free space', value: formatBytes(info.applicationDriveFreeBytes) }
  ];
}

export interface RawRuntimeInfo {
  applicationVersion: string;
  electronVersion: string;
  embeddedNodeVersion: string;
  chromiumVersion: string;
  executionMode: 'Development' | 'Production';
  developmentNodeVersion: string;
  platform: string;
}

/** Runtime rows keep the development Node.js separate from Electron's Node.js (F03). */
export function formatRuntimeInfoRows(info: RawRuntimeInfo): DisplayRow[] {
  return [
    { label: 'Application version', value: info.applicationVersion },
    { label: 'Electron version', value: info.electronVersion },
    { label: 'Node.js (embedded in Electron)', value: info.embeddedNodeVersion },
    { label: 'Chromium version', value: info.chromiumVersion },
    { label: 'Execution mode', value: info.executionMode },
    {
      label: 'Node.js (development environment)',
      value: info.developmentNodeVersion
    },
    { label: 'Platform', value: info.platform }
  ];
}

/** Human-readable relative time used in the status line. */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', { hour12: false });
}
