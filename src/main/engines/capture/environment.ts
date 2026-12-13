import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { parseTsharkVersion, validateWiresharkDir } from '../../../shared/captureParsers';
import type {
  CaptureEnvironmentStatus,
  CaptureToolStatus,
  NpcapStatus
} from '../../../shared/captureTypes';

const execFileAsync = promisify(execFile);

const STANDARD_WIRESHARK_DIRS = [
  'C:\\Program Files\\Wireshark',
  'C:\\Program Files (x86)\\Wireshark'
];

const NPCAP_DRIVER_DIR = 'C:\\Windows\\System32\\Npcap';

async function findExecutableInPath(binaryName: string): Promise<string | null> {
  if (process.platform !== 'win32') return null;
  try {
    const { stdout } = await execFileAsync('where.exe', [binaryName], {
      windowsHide: true,
      timeout: 3000
    });
    const first = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && existsSync(line));
    return first ?? null;
  } catch {
    return null;
  }
}

async function resolveBinaryPath(
  binaryName: 'tshark.exe' | 'dumpcap.exe',
  customWiresharkPath: string
): Promise<string | null> {
  const candidates: string[] = [];
  const validCustom = validateWiresharkDir(customWiresharkPath);
  if (validCustom) {
    candidates.push(join(validCustom, binaryName));
  }
  for (const dir of STANDARD_WIRESHARK_DIRS) {
    candidates.push(join(dir, binaryName));
  }
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return findExecutableInPath(binaryName);
}

async function probeTool(
  binaryName: 'tshark.exe' | 'dumpcap.exe',
  customWiresharkPath: string
): Promise<CaptureToolStatus> {
  const resolved = await resolveBinaryPath(binaryName, customWiresharkPath);
  if (!resolved) {
    return {
      found: false,
      path: null,
      version: null,
      error: `${binaryName} was not found in standard Wireshark folders or PATH.`
    };
  }

  try {
    const { stdout } = await execFileAsync(resolved, ['--version'], {
      windowsHide: true,
      timeout: 8000,
      maxBuffer: 512 * 1024
    });
    return {
      found: true,
      path: resolved,
      version: parseTsharkVersion(stdout)
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      found: true,
      path: resolved,
      version: null,
      error: `Failed to query version: ${message}`
    };
  }
}

async function detectNpcap(): Promise<NpcapStatus> {
  const driverDirExists = existsSync(NPCAP_DRIVER_DIR);
  if (process.platform !== 'win32') {
    return {
      installed: false,
      running: false,
      serviceStatus: 'Unsupported OS',
      driverDirExists: false
    };
  }

  try {
    const { stdout } = await execFileAsync('sc.exe', ['query', 'npcap'], {
      windowsHide: true,
      timeout: 4000
    });
    const running = /STATE\s*:\s*4\s+RUNNING/i.test(stdout) || /\bRUNNING\b/i.test(stdout);
    const stopped = /STATE\s*:\s*1\s+STOPPED/i.test(stdout) || /\bSTOPPED\b/i.test(stdout);
    return {
      installed: true,
      running,
      serviceStatus: running ? 'Running' : stopped ? 'Stopped' : 'Installed',
      driverDirExists
    };
  } catch {
    return {
      installed: driverDirExists,
      running: false,
      serviceStatus: driverDirExists ? 'Unknown' : 'Not Installed',
      driverDirExists
    };
  }
}

export async function detectCaptureEnvironment(
  customWiresharkPath = ''
): Promise<CaptureEnvironmentStatus> {
  const safeCustomPath = validateWiresharkDir(customWiresharkPath) ?? '';
  const [npcap, tshark, dumpcap] = await Promise.all([
    detectNpcap(),
    probeTool('tshark.exe', safeCustomPath),
    probeTool('dumpcap.exe', safeCustomPath)
  ]);

  const ready = npcap.installed && tshark.found;
  let summaryError: string | undefined;
  if (!npcap.installed && !tshark.found) {
    summaryError = 'Neither Npcap nor Wireshark (tshark.exe) was detected on this system.';
  } else if (!npcap.installed) {
    summaryError = 'Npcap driver was not detected. Install Npcap to capture live packets.';
  } else if (!tshark.found) {
    summaryError =
      'Wireshark CLI (tshark.exe) was not found. Install Wireshark or set a custom path in Settings.';
  }

  return {
    ready,
    npcap,
    tshark,
    dumpcap,
    customWiresharkPath: safeCustomPath,
    checkedAt: new Date().toISOString(),
    summaryError
  };
}
