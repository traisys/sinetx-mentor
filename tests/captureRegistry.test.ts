import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { CaptureProcessRegistry } from '../src/main/engines/capture/processRegistry';

describe('CaptureProcessRegistry', () => {
  it('tracks a spawned child process and terminates it cleanly with zero orphans', async () => {
    const registry = new CaptureProcessRegistry();
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000);'], {
      shell: false,
      windowsHide: true,
      stdio: 'ignore'
    });

    registry.register(child);
    expect(registry.activeCount).toBe(1);

    await registry.terminateAll();
    expect(registry.activeCount).toBe(0);
  });
});
