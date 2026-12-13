import { execFile, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Tracks all external capture subprocesses launched by SiNETx so none can
 * survive Stop, Restart, window close, or application shutdown.
 */
export class CaptureProcessRegistry {
  private readonly tracked = new Set<ChildProcess>();

  register(child: ChildProcess): void {
    this.tracked.add(child);
    const cleanup = () => {
      this.tracked.delete(child);
    };
    child.once('exit', cleanup);
    child.once('close', cleanup);
    child.once('error', cleanup);
  }

  get activeCount(): number {
    return this.tracked.size;
  }

  /**
   * Terminates a single tracked process (and its Windows child process tree,
   * e.g., dumpcap.exe spawned internally by tshark.exe). Never touches
   * untracked host processes.
   */
  async terminateProcess(child: ChildProcess, graceMs = 700): Promise<void> {
    if (!this.tracked.has(child) && child.exitCode !== null) {
      return;
    }

    const pid = child.pid;
    const waitForExit = new Promise<boolean>((resolve) => {
      if (child.exitCode !== null || child.killed) {
        resolve(true);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      }, graceMs);

      child.once('exit', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(true);
        }
      });
    });

    try {
      child.kill();
    } catch {
      // Ignore if process already exited.
    }

    const exitedCleanly = await waitForExit;

    // On Windows, tshark spawns dumpcap as a child process; terminating the
    // tracked PID's tree guarantees no orphan dumpcap remains behind.
    if (process.platform === 'win32' && typeof pid === 'number' && pid > 0) {
      if (!exitedCleanly || this.tracked.has(child)) {
        try {
          await execFileAsync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], {
            windowsHide: true,
            timeout: 3000
          });
        } catch {
          // Non-zero exit is normal if the process exited right before taskkill.
        }
      }
    } else if (!exitedCleanly) {
      try {
        child.kill('SIGKILL');
      } catch {
        // Ignore if already exited.
      }
    }

    this.tracked.delete(child);
  }

  /** Terminates all tracked capture subprocesses cleanly. */
  async terminateAll(): Promise<void> {
    const processes = Array.from(this.tracked);
    await Promise.all(processes.map((proc) => this.terminateProcess(proc)));
  }

  /**
   * Synchronous best-effort cleanup for `before-quit` when async awaiting is
   * not guaranteed to complete.
   */
  terminateAllSync(): void {
    for (const child of Array.from(this.tracked)) {
      const pid = child.pid;
      try {
        child.kill();
      } catch {
        // Ignore
      }
      if (process.platform === 'win32' && typeof pid === 'number' && pid > 0) {
        try {
          execFile('taskkill.exe', ['/PID', String(pid), '/T', '/F'], {
            windowsHide: true,
            timeout: 2000
          });
        } catch {
          // Ignore
        }
      }
      this.tracked.delete(child);
    }
  }
}
