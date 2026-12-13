import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import {
  detectCaptureEnvironment,
  evaluateDisplayFilterOnPcap,
  exportPcapFile,
  inspectFrameFromPcap,
  listCaptureAdapters,
  readPacketsFromPcapFile
} from '../src/main/engines/capture';

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('PCAP/PCAPNG integration with real Wireshark/TShark', () => {
  it('captures a real PCAPNG, dissects Frame #1, evaluates -Y display filters, and exports .pcap', async () => {
    const env = await detectCaptureEnvironment();
    if (!env.ready || !env.tshark.path || !env.dumpcap.path) {
      return;
    }

    const adapters = await listCaptureAdapters();
    const active = adapters.find((a) => a.status === 'Up') ?? adapters[0];
    expect(active).toBeDefined();

    const dir = mkdtempSync(join(tmpdir(), 'sinetx-pcap-int-'));
    tempDirs.push(dir);
    const pcapngPath = join(dir, 'sample.pcapng');
    const exportedPcapPath = join(dir, 'exported.pcap');

    // Capture a short real sample (up to 4 packets or 4 seconds).
    await execFileAsync(
      env.dumpcap.path,
      ['-i', active.id, '-a', 'duration:4', '-c', '4', '-q', '-w', pcapngPath],
      { windowsHide: true, timeout: 10000 }
    );
    expect(existsSync(pcapngPath)).toBe(true);

    const loaded = await readPacketsFromPcapFile(env.tshark.path, pcapngPath, 1000);
    expect(loaded.totalPackets).toBeGreaterThan(0);
    expect(loaded.packets.length).toBe(loaded.totalPackets);

    // Dissect Frame #1 and compare raw byte length with packet length from Wireshark.
    const dissected = await inspectFrameFromPcap(env.tshark.path, pcapngPath, 1);
    expect(dissected.ok).toBe(true);
    expect(dissected.layers.length).toBeGreaterThanOrEqual(2);
    expect(dissected.byteLength).toBe(loaded.packets[0].length);

    // Evaluate valid display filter and invalid syntax filter.
    const validFilter = await evaluateDisplayFilterOnPcap(
      env.tshark.path,
      pcapngPath,
      'frame.number == 1'
    );
    expect(validFilter.ok).toBe(true);
    expect(validFilter.matchedFrames).toEqual([1]);

    const invalidFilter = await evaluateDisplayFilterOnPcap(
      env.tshark.path,
      pcapngPath,
      '(((not_a_valid_wireshark_filter'
    );
    expect(invalidFilter.ok).toBe(false);
    expect(invalidFilter.error).toBeTruthy();

    // Export legacy .pcap and confirm packet count matches.
    await exportPcapFile(env.tshark.path, pcapngPath, exportedPcapPath);
    expect(existsSync(exportedPcapPath)).toBe(true);
    const reloaded = await readPacketsFromPcapFile(env.tshark.path, exportedPcapPath, 1000);
    expect(reloaded.totalPackets).toBe(loaded.totalPackets);
  }, 25000);
});
