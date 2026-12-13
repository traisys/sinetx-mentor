import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppDatabase } from '../src/main/database';
import { APP_CONFIG } from '../src/shared/appConfig';

const tempDirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'sinetx-db-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('AppDatabase', () => {
  it('writes and reads a dedicated diagnostic record', async () => {
    const dir = tempDir();
    const database = await AppDatabase.open(dir);
    const result = database.runDiagnostic();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);
    database.close();
  });

  it('increments the launch counter and stores theme, language, and capture settings', async () => {
    const dir = tempDir();
    const database = await AppDatabase.open(dir);
    const first = database.recordLaunch();
    expect(first.launchCount).toBe(1);
    expect(database.setTheme('light').theme).toBe('light');
    expect(database.setLanguage('ru').language).toBe('ru');
    expect(database.setWiresharkPath('C:\\Tools\\Wireshark').wiresharkPath).toBe(
      'C:\\Tools\\Wireshark'
    );
    expect(database.setMaxPacketBuffer(50000).maxPacketBuffer).toBe(50000);
    database.close();
  });

  it('persists all settings across close and reopen', async () => {
    const dir = tempDir();
    const first = await AppDatabase.open(dir);
    first.recordLaunch();
    first.recordLaunch();
    first.setTheme('dark');
    first.setLanguage('ru');
    first.setWiresharkPath('D:\\Wireshark');
    first.setMaxPacketBuffer(100000);
    first.close();

    const second = await AppDatabase.open(dir);
    const state = second.getState();
    expect(state.launchCount).toBe(2);
    expect(state.theme).toBe('dark');
    expect(state.language).toBe('ru');
    expect(state.wiresharkPath).toBe('D:\\Wireshark');
    expect(state.maxPacketBuffer).toBe(100000);
    second.close();
  });

  it('clamps packet buffer limit to safe bounds and rejects invalid paths', async () => {
    const dir = tempDir();
    const database = await AppDatabase.open(dir);
    expect(database.setMaxPacketBuffer(50).maxPacketBuffer).toBe(APP_CONFIG.capture.minMaxBuffer);
    expect(database.setMaxPacketBuffer(9999999).maxPacketBuffer).toBe(
      APP_CONFIG.capture.maxMaxBuffer
    );
    expect(() => database.setWiresharkPath('C:\\bad|path\n')).toThrow();
    database.close();
  });

  it('writes atomically and leaves no temporary file behind', async () => {
    const dir = tempDir();
    const database = await AppDatabase.open(dir);
    database.recordLaunch();
    database.setTheme('dark');
    database.setLanguage('ru');
    database.close();

    const leftovers = readdirSync(dir).filter((name) => name.endsWith('.tmp'));
    expect(leftovers).toEqual([]);
  });

  it('recovers from a corrupt database file without deleting it', async () => {
    const dir = tempDir();
    const dbPath = join(dir, APP_CONFIG.databaseFileName);
    writeFileSync(dbPath, 'this is not a sqlite database');

    const database = await AppDatabase.open(dir);
    const state = database.getState();
    expect(state.launchCount).toBe(0);
    expect(state.language).toBe('en');
    database.close();

    const backups = readdirSync(dir).filter((name) => name.includes('.corrupt-'));
    expect(backups).toHaveLength(1);
  });

  it('persists system theme preference and window bounds across reopen', async () => {
    const dir = tempDir();
    const first = await AppDatabase.open(dir);
    first.setTheme('system');
    first.setWindowBounds({ x: 140, y: 90, width: 1240, height: 820, isMaximized: true });
    first.close();

    const second = await AppDatabase.open(dir);
    expect(second.getState().theme).toBe('system');
    expect(second.getWindowBounds()).toEqual({
      x: 140,
      y: 90,
      width: 1240,
      height: 820,
      isMaximized: true
    });
    second.close();
  });
});
