import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { WindowsToolsEngine } from '../src/main/engines/windowsTools';
import {
  BUILTIN_WINDOWS_TOOLS,
  VALID_WINDOWS_TOOL_CATEGORIES,
  buildRegistryInspectCommand,
  filterWindowsTools,
  normalizeRegistryKeyPath,
  resolveRegeditRootName,
  splitArgsSafely
} from '../src/shared/windowsToolsCatalog';

describe('Windows Admin & Network Tools Hub + Registry Jumps (v1.4.0)', () => {
  it('provides 47 curated bilingual EN/RU Windows tools & registry jumps covering all 7 built-in categories', () => {
    expect(BUILTIN_WINDOWS_TOOLS).toHaveLength(47);
    const ids = new Set(BUILTIN_WINDOWS_TOOLS.map((t) => t.id));
    expect(ids.size).toBe(47);

    const coveredCats = new Set(BUILTIN_WINDOWS_TOOLS.map((t) => t.category));
    for (const cat of VALID_WINDOWS_TOOL_CATEGORIES.filter((c) => c !== 'custom')) {
      expect(coveredCats.has(cat)).toBe(true);
    }

    const winXTools = BUILTIN_WINDOWS_TOOLS.filter((t) => t.inWinX);
    expect(winXTools.length).toBeGreaterThanOrEqual(8);

    const regJumps = BUILTIN_WINDOWS_TOOLS.filter((t) => t.launchKind === 'regkey');
    expect(regJumps.length).toBeGreaterThanOrEqual(14);

    for (const tool of BUILTIN_WINDOWS_TOOLS) {
      expect(tool.titleEn.trim().length).toBeGreaterThan(2);
      expect(tool.titleRu.trim().length).toBeGreaterThan(2);
      expect(tool.summaryEn.trim().length).toBeGreaterThan(5);
      expect(tool.summaryRu.trim().length).toBeGreaterThan(5);
      expect(tool.runCommand.trim().length).toBeGreaterThan(2);
    }

    expect(splitArgsSafely('-ssh "192.168.0.1" -P 22')).toEqual(['-ssh', '192.168.0.1', '-P', '22']);
    expect(normalizeRegistryKeyPath('HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip')).toBe(
      'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip'
    );
    expect(normalizeRegistryKeyPath('Компьютер\\HKCU\\Software\\Microsoft')).toBe(
      'HKEY_CURRENT_USER\\Software\\Microsoft'
    );
    expect(normalizeRegistryKeyPath('HKLM\\Bad;Key')).toBeNull();
    expect(buildRegistryInspectCommand('HKEY_LOCAL_MACHINE\\SYSTEM')).toContain(
      "Registry::HKEY_LOCAL_MACHINE\\SYSTEM"
    );
    expect(resolveRegeditRootName('ru-RU', null)).toBe('Компьютер');
    expect(resolveRegeditRootName('0419', null)).toBe('Компьютер');
    expect(resolveRegeditRootName('en-US', 'Компьютер\\HKEY_LOCAL_MACHINE')).toBe('Компьютер');
    expect(resolveRegeditRootName('en-US', null)).toBe('Computer');
    expect(resolveRegeditRootName('uk-UA', null)).toBe("Комп'ютер");
  });

  it('probes real System32 availability and discovers live host NIC registry GUIDs on Windows', async () => {
    const engine = new WindowsToolsEngine({
      openExternalUri: async () => undefined,
      openPath: async () => ''
    });
    const catalog = await engine.buildMergedCatalogAsync([], new Set(['win-ncpa']), new Map());
    expect(catalog.length).toBeGreaterThanOrEqual(48); // 47 built-in + >=1 real host NIC

    const liveNics = catalog.filter((t) => t.isDynamicAdapter);
    expect(liveNics.length).toBeGreaterThanOrEqual(1);
    expect(liveNics[0].registryKey).toContain('Tcpip\\Parameters\\Interfaces\\{');

    const ncpa = catalog.find((t) => t.id === 'win-ncpa');
    expect(ncpa?.available).toBe(true);
    expect(ncpa?.isFavorite).toBe(true);

    const rel = catalog.find((t) => t.id === 'win-reliability');
    expect(rel?.available).toBe(true);

    const regOnly = filterWindowsTools(catalog, { layer: 'registry' });
    expect(regOnly.length).toBeGreaterThanOrEqual(16);

    const ruSearch = filterWindowsTools(catalog, { query: 'реестр' });
    expect(ruSearch.length).toBeGreaterThanOrEqual(10);
  });

  it('rejects unknown built-in tool IDs and malformed dynamic adapter GUIDs safely', async () => {
    const engine = new WindowsToolsEngine({
      openExternalUri: async () => undefined,
      openPath: async () => ''
    });
    const res1 = await engine.launchBuiltIn('not-in-allowlist', false);
    expect(res1.ok).toBe(false);
    expect(res1.message).toContain('Unknown Windows tool ID');

    const res2 = await engine.launchBuiltIn('reg-nic-live-{INVALID;INJECT}', false);
    expect(res2.ok).toBe(false);
    expect(res2.message).toContain('Invalid adapter GUID');
  });

  it('persists custom shortcuts (including custom registry keys), favorites, and usage in SQLite', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-wintools-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    expect(db1.toggleWindowsToolFavorite('win-wf-msc')).toBe(true);
    db1.recordWindowsToolLaunch('win-wf-msc');
    db1.recordWindowsToolLaunch('win-wf-msc');

    const custom = db1.upsertCustomWindowsTool({
      titleEn: 'Custom DNS Registry Bookmark',
      titleRu: 'Моя ветка DNS в реестре',
      category: 'registry',
      targetPath: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Dnscache',
      args: '',
      summaryEn: 'Quick jump to custom DNS key',
      recommendedAdmin: true,
      tags: ['dns', 'registry'],
      isFavorite: true
    });
    expect(custom.id.startsWith('custom-tool-')).toBe(true);
    expect(db1.deleteCustomWindowsTool('win-wf-msc')).toBe(false);
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const favs = db2.getFavoriteWindowsToolIds();
    expect(favs.has('win-wf-msc')).toBe(true);
    expect(favs.has(custom.id)).toBe(true);
    expect(db2.getWindowsToolUsageMap().get('win-wf-msc')?.launchCount).toBe(2);

    const customs = db2.listCustomWindowsTools();
    expect(customs).toHaveLength(1);
    expect(customs[0].targetPath).toContain('Dnscache');

    const engine = new WindowsToolsEngine({
      openExternalUri: async () => undefined,
      openPath: async () => ''
    });
    const merged = engine.buildMergedCatalog(customs, favs, db2.getWindowsToolUsageMap());
    const customItem = merged.find((x) => x.id === custom.id);
    expect(customItem?.available).toBe(true);
    expect(customItem?.layer).toBe('registry');
    expect(customItem?.registryKey).toBe('HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Dnscache');

    expect(db2.deleteCustomWindowsTool(custom.id)).toBe(true);
    expect(db2.listCustomWindowsTools()).toHaveLength(0);
    db2.close();
  });
});
