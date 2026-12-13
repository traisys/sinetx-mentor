import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { PowerShellConsoleEngine } from '../src/main/engines/console';
import type { ConsoleStreamEvent } from '../src/shared/consoleTypes';
import {
  assessCommandRisk,
  encodePowerShellUtf16Base64,
  normalizeConsoleCommand,
  sanitizeConsoleShell,
  sanitizeConsoleTimeout
} from '../src/shared/consoleUtils';

describe('Integrated PowerShell Console engine, risk guards & SQLite history (v1.3.0)', () => {
  it('classifies safe, caution, and high-risk commands with EN/RU reasons and admin hints', () => {
    const safe = assessCommandRisk('Get-NetAdapter | Format-Table -AutoSize');
    expect(safe.level).toBe('safe');
    expect(safe.requiresAdminHint).toBe(false);
    expect(safe.reasonsEn).toHaveLength(0);

    const caution = assessCommandRisk('Restart-NetAdapter -Name "Ethernet"');
    expect(caution.level).toBe('caution');
    expect(caution.requiresAdminHint).toBe(true);
    expect(caution.reasonsEn.length).toBeGreaterThan(0);
    expect(caution.reasonsRu.length).toBe(caution.reasonsEn.length);

    const highNet = assessCommandRisk('netsh winsock reset');
    expect(highNet.level).toBe('high-risk');
    expect(highNet.requiresAdminHint).toBe(true);

    const highDel = assessCommandRisk('Remove-Item C:\\temp\\foo -Recurse -Force');
    expect(highDel.level).toBe('high-risk');

    expect(sanitizeConsoleShell('cmd')).toBe('cmd');
    expect(sanitizeConsoleShell('other')).toBe('powershell');
    expect(sanitizeConsoleTimeout(2)).toBe(5);
    expect(sanitizeConsoleTimeout(999)).toBe(300);
    expect(normalizeConsoleCommand('  Get-Date \r\n')).toBe('Get-Date');
    expect(encodePowerShellUtf16Base64('OK')).toBe(Buffer.from('OK', 'utf16le').toString('base64'));
  });

  it('executes real UTF-8 PowerShell & CMD commands and cancels long-running commands cleanly', async () => {
    const engine = new PowerShellConsoleEngine();
    const status = await engine.getStatus();
    expect(status.shellExe).toContain('powershell');
    expect(status.powershellVersion.length).toBeGreaterThan(0);
    expect(status.running).toBe(false);

    const events: ConsoleStreamEvent[] = [];
    const psRes = await engine.run(
      {
        command: 'Write-Output "SiNETx-UTF8-Привет-130"',
        shell: 'powershell',
        timeoutSec: 20
      },
      (ev) => events.push(ev)
    );
    expect(psRes.ok).toBe(true);
    expect(psRes.status).toBe('completed');
    expect(psRes.exitCode).toBe(0);
    const stdoutText = events
      .filter((e) => e.kind === 'stdout')
      .map((e) => e.text ?? '')
      .join('');
    expect(stdoutText).toContain('SiNETx-UTF8-Привет-130');

    const cmdEvents: ConsoleStreamEvent[] = [];
    const cmdRes = await engine.run(
      {
        command: 'echo SiNETx-CMD-OK',
        shell: 'cmd',
        timeoutSec: 15
      },
      (ev) => cmdEvents.push(ev)
    );
    expect(cmdRes.ok).toBe(true);
    expect(
      cmdEvents
        .filter((e) => e.kind === 'stdout')
        .map((e) => e.text ?? '')
        .join('')
    ).toContain('SiNETx-CMD-OK');

    // Start a long sleep and cancel it cleanly via stop().
    const stopPromise = engine.run(
      {
        command: 'Start-Sleep -Seconds 30',
        shell: 'powershell',
        timeoutSec: 40
      },
      () => undefined
    );
    await new Promise((r) => setTimeout(r, 700));
    const stopAck = await engine.stop();
    expect(stopAck.ok).toBe(true);
    const cancelledRes = await stopPromise;
    expect(cancelledRes.status).toBe('cancelled');
    await engine.shutdown();
  }, 25000);

  it('persists console_history in SQLite across reopen and supports clear', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-console-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    const saved = db1.recordConsoleRun({
      id: 'ps-test-1',
      command: 'Get-NetAdapter',
      shell: 'powershell',
      cwd: dir,
      elevated: false,
      exitCode: 0,
      durationMs: 420,
      status: 'completed',
      sourceTitle: 'List Network Adapters',
      knowledgeId: 'kb-net-adapter',
      outputSnippet: 'Ethernet Up 1 Gbps'
    });
    expect(saved.id).toBe('ps-test-1');
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const list = db2.listConsoleHistory();
    expect(list).toHaveLength(1);
    expect(list[0].command).toBe('Get-NetAdapter');
    expect(list[0].sourceTitle).toBe('List Network Adapters');
    expect(list[0].outputSnippet).toContain('Ethernet');

    db2.clearConsoleHistory();
    expect(db2.listConsoleHistory()).toHaveLength(0);
    db2.close();
  });
});
