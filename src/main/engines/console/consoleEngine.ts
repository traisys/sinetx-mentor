import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import os from 'node:os';
import { promisify } from 'node:util';
import { CaptureProcessRegistry } from '../capture/processRegistry';
import type {
  ConsoleEnvironmentStatus,
  ConsoleRunRequest,
  ConsoleRunResult,
  ConsoleRunStatus,
  ConsoleStreamEvent
} from '../../../shared/consoleTypes';
import {
  MAX_CONSOLE_OUTPUT_BYTES,
  encodePowerShellUtf16Base64,
  normalizeConsoleCommand,
  sanitizeConsoleShell,
  sanitizeConsoleTimeout
} from '../../../shared/consoleUtils';

const execFileAsync = promisify(execFile);

interface ProbeCache {
  isElevated: boolean;
  shellExe: string;
  powershellVersion: string;
}

export interface ConsoleEngineOptions {
  getExtraPathDirs?: () => string[];
}

function resolveSafeCwd(requested?: string): string {
  const fallback = os.homedir();
  if (typeof requested !== 'string') return fallback;
  const trimmed = requested.trim();
  if (!trimmed) return fallback;
  try {
    if (existsSync(trimmed) && statSync(trimmed).isDirectory()) {
      return trimmed;
    }
  } catch {
    // Fall back to user home directory
  }
  return fallback;
}

function buildChildEnv(extraDirs: string[]): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  const validExtra = extraDirs.filter((d) => typeof d === 'string' && d.trim().length > 0 && existsSync(d));
  if (validExtra.length === 0) return env;
  const currentPath = env.PATH ?? env.Path ?? '';
  const merged = [...validExtra, currentPath].filter(Boolean).join(';');
  env.PATH = merged;
  env.Path = merged;
  return env;
}

function escapePsSingleQuoted(value: string): string {
  return value.replace(/'/g, "''");
}

/**
 * Managed Windows PowerShell & CMD execution engine for SiNETx v1.3.0.
 *
 * Security invariants:
 * - Always uses `shell: false` and `windowsHide: true` for in-app runs.
 * - Uses `-NoProfile -NonInteractive -EncodedCommand` (never `-ExecutionPolicy Bypass`).
 * - Tracks every spawned process in a process registry and kills the full Windows
 *   process tree on Stop, timeout, window close, and app exit (`ORPHAN_COUNT=0`).
 * - Never elevates privileges automatically; `runElevatedExternal()` is invoked
 *   strictly on explicit user click and goes through the native Windows UAC prompt.
 */
export class PowerShellConsoleEngine {
  private readonly registry = new CaptureProcessRegistry();
  private readonly getExtraPathDirs: () => string[];
  private probeCache: ProbeCache | null = null;
  private activeChild: ChildProcess | null = null;
  private activeRunId: string | null = null;
  private cancelRequested = false;

  constructor(options: ConsoleEngineOptions = {}) {
    this.getExtraPathDirs = options.getExtraPathDirs ?? (() => []);
  }

  private async probeHost(): Promise<ProbeCache> {
    if (this.probeCache) return this.probeCache;
    const fallback: ProbeCache = {
      isElevated: false,
      shellExe: 'powershell.exe',
      powershellVersion: '5.1'
    };
    if (process.platform !== 'win32') {
      this.probeCache = fallback;
      return fallback;
    }
    const script = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)',
      '$ver = $PSVersionTable.PSVersion.ToString()',
      'Write-Output "$isAdmin|$ver"'
    ].join('; ');
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShellUtf16Base64(script)],
        { windowsHide: true, timeout: 5000, maxBuffer: 64 * 1024 }
      );
      const line = stdout.trim().split(/\r?\n/).pop() ?? '';
      const [adminRaw, verRaw] = line.split('|');
      this.probeCache = {
        isElevated: adminRaw?.trim().toLowerCase() === 'true',
        shellExe: 'powershell.exe',
        powershellVersion: verRaw?.trim() || '5.1'
      };
      return this.probeCache;
    } catch {
      this.probeCache = fallback;
      return fallback;
    }
  }

  async getStatus(): Promise<ConsoleEnvironmentStatus> {
    const host = await this.probeHost();
    return {
      isElevated: host.isElevated,
      shellExe: host.shellExe,
      powershellVersion: host.powershellVersion,
      defaultCwd: os.homedir(),
      running: this.activeChild !== null,
      activeRunId: this.activeRunId
    };
  }

  async run(
    request: ConsoleRunRequest,
    onEvent: (event: ConsoleStreamEvent) => void
  ): Promise<ConsoleRunResult & { cwd: string; outputSnippet: string }> {
    const command = normalizeConsoleCommand(request.command);
    const shell = sanitizeConsoleShell(request.shell);
    const timeoutSec = sanitizeConsoleTimeout(request.timeoutSec);
    const cwd = resolveSafeCwd(request.cwd);
    const host = await this.probeHost();
    const runId = `ps-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (!command) {
      return {
        runId,
        ok: false,
        status: 'error',
        exitCode: null,
        durationMs: 0,
        elevated: host.isElevated,
        truncated: false,
        errorMessage: 'Command is empty.',
        cwd,
        outputSnippet: ''
      };
    }

    if (this.activeChild) {
      return {
        runId,
        ok: false,
        status: 'error',
        exitCode: null,
        durationMs: 0,
        elevated: host.isElevated,
        truncated: false,
        errorMessage: 'Another console command is already running. Stop it first.',
        cwd,
        outputSnippet: ''
      };
    }

    const startedAt = Date.now();
    this.activeRunId = runId;
    this.cancelRequested = false;

    const env = buildChildEnv(this.getExtraPathDirs());

    let executable: string;
    let args: string[];
    if (shell === 'cmd') {
      executable = process.env.ComSpec && existsSync(process.env.ComSpec) ? process.env.ComSpec : 'cmd.exe';
      args = ['/d', '/s', '/c', `chcp 65001 >nul & ${command}`];
    } else {
      executable = host.shellExe;
      const wrappedScript = [
        '[Console]::InputEncoding = [System.Text.Encoding]::UTF8',
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
        '$OutputEncoding = [System.Text.Encoding]::UTF8',
        command
      ].join('\n');
      args = ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShellUtf16Base64(wrappedScript)];
    }

    onEvent({
      runId,
      kind: 'meta',
      text: `${shell === 'cmd' ? 'CMD' : 'PS'} ${cwd}> ${command}`,
      elevated: host.isElevated,
      timestamp: new Date().toISOString()
    });

    let child: ChildProcess;
    try {
      child = spawn(executable, args, {
        cwd,
        env,
        shell: false,
        windowsHide: true
      });
    } catch (error) {
      this.activeRunId = null;
      const message = error instanceof Error ? error.message : String(error);
      onEvent({
        runId,
        kind: 'stderr',
        text: message,
        timestamp: new Date().toISOString()
      });
      onEvent({
        runId,
        kind: 'exit',
        exitCode: null,
        durationMs: Date.now() - startedAt,
        status: 'error',
        elevated: host.isElevated,
        timestamp: new Date().toISOString()
      });
      return {
        runId,
        ok: false,
        status: 'error',
        exitCode: null,
        durationMs: Date.now() - startedAt,
        elevated: host.isElevated,
        truncated: false,
        errorMessage: message,
        cwd,
        outputSnippet: message.slice(0, 1500)
      };
    }

    this.activeChild = child;
    this.registry.register(child);

    let totalBytes = 0;
    let truncated = false;
    let timedOut = false;
    let snippet = '';

    const pushChunk = (kind: 'stdout' | 'stderr', buf: Buffer) => {
      const text = buf.toString('utf8');
      if (!text) return;
      if (snippet.length < 1500) {
        snippet += text.slice(0, 1500 - snippet.length);
      }
      if (truncated) return;
      if (totalBytes + buf.byteLength > MAX_CONSOLE_OUTPUT_BYTES) {
        const remaining = Math.max(0, MAX_CONSOLE_OUTPUT_BYTES - totalBytes);
        if (remaining > 0) {
          onEvent({
            runId,
            kind,
            text: buf.subarray(0, remaining).toString('utf8'),
            timestamp: new Date().toISOString()
          });
        }
        truncated = true;
        onEvent({
          runId,
          kind: 'meta',
          text: '\n[Output truncated at 512 KB limit]\n',
          timestamp: new Date().toISOString()
        });
        return;
      }
      totalBytes += buf.byteLength;
      onEvent({
        runId,
        kind,
        text,
        timestamp: new Date().toISOString()
      });
    };

    child.stdout?.on('data', (chunk: Buffer) => pushChunk('stdout', chunk));
    child.stderr?.on('data', (chunk: Buffer) => pushChunk('stderr', chunk));

    return await new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        timedOut = true;
        void this.registry.terminateProcess(child, 500);
      }, timeoutSec * 1000);

      const finish = (exitCode: number | null, spawnErr?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (this.activeChild === child) {
          this.activeChild = null;
          this.activeRunId = null;
        }
        const durationMs = Date.now() - startedAt;
        let status: ConsoleRunStatus;
        let errorMessage: string | undefined;

        if (spawnErr) {
          status = 'error';
          errorMessage = spawnErr.message;
        } else if (timedOut) {
          status = 'timeout';
          errorMessage = `Command timed out after ${timeoutSec}s.`;
        } else if (this.cancelRequested) {
          status = 'cancelled';
        } else if (exitCode === 0) {
          status = 'completed';
        } else {
          status = 'error';
          errorMessage = `Exited with code ${exitCode ?? 'unknown'}.`;
        }

        if (spawnErr) {
          onEvent({
            runId,
            kind: 'stderr',
            text: `${spawnErr.message}\n`,
            timestamp: new Date().toISOString()
          });
        } else if (timedOut) {
          onEvent({
            runId,
            kind: 'meta',
            text: `\n[Timed out after ${timeoutSec}s — process terminated]\n`,
            timestamp: new Date().toISOString()
          });
        } else if (this.cancelRequested) {
          onEvent({
            runId,
            kind: 'meta',
            text: '\n[Stopped by user]\n',
            timestamp: new Date().toISOString()
          });
        }

        onEvent({
          runId,
          kind: 'exit',
          exitCode,
          durationMs,
          status,
          elevated: host.isElevated,
          timestamp: new Date().toISOString()
        });

        resolve({
          runId,
          ok: status === 'completed',
          status,
          exitCode,
          durationMs,
          elevated: host.isElevated,
          truncated,
          errorMessage,
          cwd,
          outputSnippet: snippet.trim()
        });
      };

      child.once('error', (err) => finish(null, err));
      child.once('close', (code) => finish(code));
    });
  }

  async stop(): Promise<{ ok: boolean; stoppedRunId: string | null }> {
    const child = this.activeChild;
    const runId = this.activeRunId;
    if (!child) {
      return { ok: true, stoppedRunId: null };
    }
    this.cancelRequested = true;
    await this.registry.terminateProcess(child, 500);
    return { ok: true, stoppedRunId: runId };
  }

  /**
   * Explicitly opens an elevated Windows PowerShell window via native UAC
   * (`Start-Process -Verb RunAs`) ONLY when requested by user action.
   * Keeps the elevated window open (`-NoExit`) so the user can review results.
   */
  async runElevatedExternal(
    request: ConsoleRunRequest
  ): Promise<ConsoleRunResult & { cwd: string; outputSnippet: string }> {
    const command = normalizeConsoleCommand(request.command);
    const shell = sanitizeConsoleShell(request.shell);
    const cwd = resolveSafeCwd(request.cwd);
    const runId = `ps-admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const startedAt = Date.now();

    if (!command) {
      return {
        runId,
        ok: false,
        status: 'error',
        exitCode: null,
        durationMs: 0,
        elevated: true,
        truncated: false,
        errorMessage: 'Command is empty.',
        cwd,
        outputSnippet: ''
      };
    }

    if (process.platform !== 'win32') {
      return {
        runId,
        ok: false,
        status: 'error',
        exitCode: null,
        durationMs: 0,
        elevated: true,
        truncated: false,
        errorMessage: 'UAC elevation is available on Windows only.',
        cwd,
        outputSnippet: ''
      };
    }

    const extraDirs = this.getExtraPathDirs().filter((d) => existsSync(d));
    const pathSetup =
      extraDirs.length > 0
        ? `$env:Path = '${escapePsSingleQuoted(extraDirs.join(';'))};' + $env:Path`
        : '';

    const execBlock =
      shell === 'cmd'
        ? `cmd.exe /d /s /c '${escapePsSingleQuoted(command)}'`
        : command;

    const innerScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '$OutputEncoding = [System.Text.Encoding]::UTF8',
      `$Host.UI.RawUI.WindowTitle = 'Mentorium Administrator PowerShell'`,
      pathSetup,
      `Set-Location -LiteralPath '${escapePsSingleQuoted(cwd)}'`,
      `Write-Host '=== Mentorium Administrator PowerShell ===' -ForegroundColor Cyan`,
      `Write-Host '${escapePsSingleQuoted(command)}' -ForegroundColor Yellow`,
      `Write-Host ''`,
      execBlock
    ]
      .filter(Boolean)
      .join('\n');

    const innerEncoded = encodePowerShellUtf16Base64(innerScript);
    const launcherScript = `Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList @('-NoExit', '-NoProfile', '-EncodedCommand', '${innerEncoded}')`;
    const launcherEncoded = encodePowerShellUtf16Base64(launcherScript);

    try {
      await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', launcherEncoded],
        { windowsHide: true, timeout: 30000 }
      );
      const durationMs = Date.now() - startedAt;
      return {
        runId,
        ok: true,
        status: 'elevated-external',
        exitCode: 0,
        durationMs,
        elevated: true,
        truncated: false,
        cwd,
        outputSnippet: 'Launched in elevated Windows PowerShell window (UAC approved).'
      };
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const rawMsg = error instanceof Error ? error.message : String(error);
      const cancelledByUac = /canceled by the user|отменена пользователем/i.test(rawMsg);
      return {
        runId,
        ok: false,
        status: cancelledByUac ? 'cancelled' : 'error',
        exitCode: 1,
        durationMs,
        elevated: true,
        truncated: false,
        errorMessage: cancelledByUac
          ? 'Administrator UAC prompt was cancelled by the user.'
          : rawMsg,
        cwd,
        outputSnippet: ''
      };
    }
  }

  async shutdown(): Promise<void> {
    this.cancelRequested = true;
    await this.registry.terminateAll();
    this.activeChild = null;
    this.activeRunId = null;
  }

  shutdownSync(): void {
    this.cancelRequested = true;
    this.registry.terminateAllSync();
    this.activeChild = null;
    this.activeRunId = null;
  }
}
