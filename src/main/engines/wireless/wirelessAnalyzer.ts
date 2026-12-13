import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { decodeWindowsConsoleOutput } from '../../../shared/networkParsers';
import {
  computeChannelOccupancy,
  detectWlanFailureStatus,
  parseNetshWlanInterfaces,
  parseNetshWlanNetworks
} from '../../../shared/wirelessParsers';
import type { WirelessScanSnapshot, WirelessStatus } from '../../../shared/wirelessTypes';

const execFileAsync = promisify(execFile);

async function runNetshWlan(args: string[]): Promise<{ ok: boolean; output: string }> {
  try {
    const res = await execFileAsync('netsh.exe', ['wlan', ...args], {
      windowsHide: true,
      timeout: 8000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: 'buffer'
    });
    const stdout = decodeWindowsConsoleOutput(res.stdout);
    const stderr = decodeWindowsConsoleOutput(res.stderr);
    return { ok: true, output: `${stdout}\n${stderr}`.trim() };
  } catch (error) {
    const err = error as { stdout?: Buffer; stderr?: Buffer; message?: string };
    const stdout = err.stdout ? decodeWindowsConsoleOutput(err.stdout) : '';
    const stderr = err.stderr ? decodeWindowsConsoleOutput(err.stderr) : '';
    return { ok: false, output: `${stdout}\n${stderr}\n${err.message ?? ''}`.trim() };
  }
}

export class WirelessAnalyzerEngine {
  async scan(): Promise<WirelessScanSnapshot> {
    const collectedAt = new Date().toISOString();
    const [ifRes, netRes] = await Promise.all([
      runNetshWlan(['show', 'interfaces']),
      runNetshWlan(['show', 'networks', 'mode=bssid'])
    ]);

    const combined = `${ifRes.output}\n${netRes.output}`;
    const detectedFailure = detectWlanFailureStatus(combined);

    const interfaces = parseNetshWlanInterfaces(ifRes.output);
    const connectedBssids = new Set(
      interfaces.map((i) => i.bssid.toLowerCase()).filter(Boolean)
    );
    const networks = parseNetshWlanNetworks(netRes.output, connectedBssids);

    let status: WirelessStatus = 'ready';
    let statusMessage = '';

    if (detectedFailure) {
      status = detectedFailure;
      statusMessage =
        ifRes.output.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ?? detectedFailure;
    } else if (interfaces.length === 0 && networks.length === 0) {
      status = ifRes.ok ? 'no_adapter' : 'error';
      statusMessage =
        ifRes.output.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ||
        'No wireless interfaces detected.';
    }

    const { band24, band5 } = computeChannelOccupancy(networks);
    const uniqueSsids = new Set(networks.map((n) => (n.isHidden ? `hidden:${n.bssid}` : n.ssid)));
    const openNetworkCount = networks.filter((n) => n.securityLevel === 'open').length;

    return {
      collectedAt,
      status,
      statusMessage,
      interfaces,
      networks,
      channelOccupancy24: band24,
      channelOccupancy5: band5,
      totalNetworks: uniqueSsids.size,
      totalBssids: networks.length,
      openNetworkCount
    };
  }
}
