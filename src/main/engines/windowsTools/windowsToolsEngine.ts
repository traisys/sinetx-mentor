import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { encodePowerShellUtf16Base64 } from '../../../shared/consoleUtils';
import {
  BUILTIN_WINDOWS_TOOLS,
  normalizeRegistryKeyPath,
  splitArgsSafely
} from '../../../shared/windowsToolsCatalog';
import type {
  CustomWindowsToolRecord,
  WindowsToolDefinition,
  WindowsToolItem,
  WindowsToolLaunchResult
} from '../../../shared/windowsToolsTypes';

const execFileAsync = promisify(execFile);

export interface WindowsToolsLaunchHooks {
  openExternalUri: (uri: string) => Promise<void>;
  openPath: (targetPath: string) => Promise<string>;
}

interface HostNicRegistryInfo {
  name: string;
  description: string;
  guid: string;
  status: string;
  mac: string;
}

const STRICT_GUID_RE = /^\{[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\}$/;
const NIC_CACHE_TTL_MS = 60_000;

function getSystemRoot(): string {
  return process.env.SystemRoot || process.env.WINDIR || 'C:\\Windows';
}

function getSystem32Dir(): string {
  return path.join(getSystemRoot(), 'System32');
}

function escapePsSingle(value: string): string {
  return value.replace(/'/g, "''");
}

function isAllowedSettingsUri(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return lower.startsWith('ms-settings:') || lower.startsWith('windowsdefender:');
}

function resolveSystemExecutable(fileName: string): string {
  const sys32Candidate = path.join(getSystem32Dir(), fileName);
  if (existsSync(sys32Candidate)) return sys32Candidate;
  const winCandidate = path.join(getSystemRoot(), fileName);
  if (existsSync(winCandidate)) return winCandidate;
  return sys32Candidate;
}

/**
 * Manages Windows Admin & Network Tools availability probing, live NIC registry
 * discovery, direct Regedit key jumping, and safe ShellExecute launching.
 *
 * Security invariants:
 * - Built-in tools are resolved strictly from `BUILTIN_WINDOWS_TOOLS` or
 *   strictly GUID-validated `reg-nic-live-{GUID}` entries.
 * - Uses Windows `ShellExecuteExW` via PowerShell `Start-Process` (never raw
 *   `CreateProcess`/`spawn` that fails with `EACCES` on UAC-manifested EXEs,
 *   never `shell: true`, never `-ExecutionPolicy Bypass`).
 * - Every error (including user-cancelled UAC prompts) is caught cleanly and
 *   returned as a structured result — never an uncaught Main-process exception.
 */
export class WindowsToolsEngine {
  private readonly hooks: WindowsToolsLaunchHooks;
  private nicCache: { fetchedAt: number; items: HostNicRegistryInfo[] } | null = null;

  constructor(hooks: WindowsToolsLaunchHooks) {
    this.hooks = hooks;
  }

  checkBuiltInAvailability(def: WindowsToolDefinition): { available: boolean; note?: string } {
    if (process.platform !== 'win32') {
      return { available: false, note: 'Windows only' };
    }
    if (def.launchKind === 'uri') {
      return { available: true };
    }
    if (def.launchKind === 'regkey') {
      const regedit = resolveSystemExecutable('regedit.exe');
      return existsSync(regedit)
        ? { available: true }
        : { available: false, note: 'regedit.exe not found' };
    }
    if (def.launchKind === 'folder') {
      const folderPath = path.join(getSystem32Dir(), def.target);
      return existsSync(folderPath)
        ? { available: true }
        : { available: false, note: 'Folder not found' };
    }
    if (!def.checkSystem32File) {
      return { available: true };
    }
    const resolved = resolveSystemExecutable(def.checkSystem32File);
    if (existsSync(resolved)) {
      return { available: true };
    }
    return {
      available: false,
      note: def.proEditionHint ? 'Windows Pro / Enterprise' : 'Not installed'
    };
  }

  checkCustomAvailability(rec: CustomWindowsToolRecord): { available: boolean; note?: string } {
    const target = rec.targetPath.trim();
    if (!target) return { available: false, note: 'Empty path' };
    if (isAllowedSettingsUri(target)) return { available: true };
    if (normalizeRegistryKeyPath(target)) return { available: true };
    return existsSync(target)
      ? { available: true }
      : { available: false, note: 'Path not found' };
  }

  async discoverHostNicRegistryEntries(): Promise<HostNicRegistryInfo[]> {
    if (process.platform !== 'win32') return [];
    if (this.nicCache && Date.now() - this.nicCache.fetchedAt < NIC_CACHE_TTL_MS) {
      return this.nicCache.items;
    }

    const script = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '$items = @(Get-NetAdapter -ErrorAction SilentlyContinue | Select-Object Name, InterfaceDescription, InterfaceGuid, Status, MacAddress)',
      'ConvertTo-Json -InputObject $items -Compress'
    ].join('; ');

    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShellUtf16Base64(script)],
        { windowsHide: true, timeout: 6000, maxBuffer: 256 * 1024 }
      );
      const raw = stdout.trim();
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const items: HostNicRegistryInfo[] = [];
      for (const entry of arr) {
        if (!entry || typeof entry !== 'object') continue;
        const row = entry as Record<string, unknown>;
        const guid = String(row.InterfaceGuid ?? '').trim();
        if (!STRICT_GUID_RE.test(guid)) continue;
        items.push({
          name: String(row.Name ?? 'Adapter').trim(),
          description: String(row.InterfaceDescription ?? '').trim(),
          guid,
          status: String(row.Status ?? '').trim(),
          mac: String(row.MacAddress ?? '').trim()
        });
      }
      this.nicCache = { fetchedAt: Date.now(), items };
      return items;
    } catch {
      return [];
    }
  }

  buildMergedCatalog(
    customTools: CustomWindowsToolRecord[],
    favoriteIds: Set<string>,
    usageMap: Map<string, { launchCount: number; lastLaunchedAt: string | null }>,
    hostNics: HostNicRegistryInfo[] = []
  ): WindowsToolItem[] {
    const builtIns: WindowsToolItem[] = BUILTIN_WINDOWS_TOOLS.map((def) => {
      const avail = this.checkBuiltInAvailability(def);
      const usage = usageMap.get(def.id);
      return {
        id: def.id,
        category: def.category,
        layer: def.layer,
        inWinX: def.inWinX,
        titleEn: def.titleEn,
        titleRu: def.titleRu,
        summaryEn: def.summaryEn,
        summaryRu: def.summaryRu,
        runCommand: def.runCommand,
        registryKey: def.registryKey,
        supportsAdmin: def.supportsAdmin,
        recommendedAdmin: def.recommendedAdmin,
        tags: [...def.tags],
        isBuiltIn: true,
        isFavorite: favoriteIds.has(def.id),
        available: avail.available,
        availabilityNote: avail.note,
        launchCount: usage?.launchCount ?? 0,
        lastLaunchedAt: usage?.lastLaunchedAt ?? null
      };
    });

    const dynamicNicItems: WindowsToolItem[] = hostNics.map((nic) => {
      const id = `reg-nic-live-${nic.guid}`;
      const fullKey = `HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\${nic.guid}`;
      const usage = usageMap.get(id);
      const macPart = nic.mac ? ` · MAC ${nic.mac}` : '';
      return {
        id,
        category: 'registry',
        layer: 'registry',
        inWinX: false,
        titleEn: `NIC Registry: ${nic.name}`,
        titleRu: `Реестр адаптера: ${nic.name}`,
        summaryEn: `${nic.description || nic.name} (${nic.status || 'Unknown'}${macPart}) — direct TCP/IP interface parameters in Registry.`,
        summaryRu: `${nic.description || nic.name} (${nic.status || 'Неизвестно'}${macPart}) — прямой переход к TCP/IP параметрам этой сетевой карты в реестре.`,
        runCommand: `HKLM\\...\\Interfaces\\${nic.guid}`,
        registryKey: fullKey,
        isDynamicAdapter: true,
        supportsAdmin: true,
        recommendedAdmin: true,
        tags: [
          'registry',
          'nic',
          'adapter',
          'hardware',
          'tcpip',
          nic.name.toLowerCase(),
          nic.description.toLowerCase(),
          'реестр',
          'адаптер',
          'сетевая карта'
        ].filter(Boolean),
        isBuiltIn: true,
        isFavorite: favoriteIds.has(id),
        available: true,
        launchCount: usage?.launchCount ?? 0,
        lastLaunchedAt: usage?.lastLaunchedAt ?? null
      };
    });

    const customs: WindowsToolItem[] = customTools.map((rec) => {
      const avail = this.checkCustomAvailability(rec);
      const usage = usageMap.get(rec.id);
      const isUri = isAllowedSettingsUri(rec.targetPath);
      const regKey = normalizeRegistryKeyPath(rec.targetPath) ?? undefined;
      const isDir = !isUri && !regKey && existsSync(rec.targetPath) && statSync(rec.targetPath).isDirectory();
      const displayCmd = rec.args ? `${rec.targetPath} ${rec.args}` : rec.targetPath;
      return {
        id: rec.id,
        category: rec.category,
        layer: regKey ? 'registry' : 'custom',
        inWinX: false,
        titleEn: rec.titleEn,
        titleRu: rec.titleRu,
        summaryEn: rec.summaryEn,
        summaryRu: rec.summaryRu,
        runCommand: displayCmd,
        targetPath: rec.targetPath,
        args: rec.args,
        registryKey: regKey,
        supportsAdmin: !isUri && !isDir,
        recommendedAdmin: rec.recommendedAdmin,
        tags: [...rec.tags],
        isBuiltIn: false,
        isFavorite: favoriteIds.has(rec.id),
        available: avail.available,
        availabilityNote: avail.note,
        launchCount: usage?.launchCount ?? 0,
        lastLaunchedAt: usage?.lastLaunchedAt ?? null
      };
    });

    return [...builtIns, ...dynamicNicItems, ...customs];
  }

  async buildMergedCatalogAsync(
    customTools: CustomWindowsToolRecord[],
    favoriteIds: Set<string>,
    usageMap: Map<string, { launchCount: number; lastLaunchedAt: string | null }>
  ): Promise<WindowsToolItem[]> {
    const nics = await this.discoverHostNicRegistryEntries();
    return this.buildMergedCatalog(customTools, favoriteIds, usageMap, nics);
  }

  /**
   * Launches an executable via Windows `ShellExecuteExW` (`Start-Process`),
   * which properly honors Windows UAC manifests (preventing `EACCES` on
   * `perfmon.exe`, `regedit.exe`, `resmon.exe`, `taskmgr.exe`, `mmc.exe`, etc.).
   */
  private async launchViaShellExecute(
    executable: string,
    args: string[],
    asAdmin: boolean
  ): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
    const escapedExe = escapePsSingle(executable);
    const argBlock =
      args.length > 0
        ? `-ArgumentList @(${args.map((a) => `'${escapePsSingle(a)}'`).join(', ')})`
        : '';
    const verbBlock = asAdmin ? '-Verb RunAs' : '';
    const script = `Start-Process -FilePath '${escapedExe}' ${argBlock} ${verbBlock}`.trim();

    try {
      await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShellUtf16Base64(script)],
        { windowsHide: true, timeout: 30000 }
      );
      return { ok: true };
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      const cancelled = /canceled by the user|отменена пользователем/i.test(raw);
      return {
        ok: false,
        cancelled,
        error: cancelled ? 'Administrator UAC prompt was cancelled by the user.' : raw
      };
    }
  }

  /**
   * Jumps directly to a specific Windows Registry key in `regedit.exe` by
   * resolving the localized Windows Regedit root name (`Компьютер` on RU
   * Windows, `Computer` on EN Windows, etc.) AND the exact on-disk registry
   * key casing, writing `LastKey` in user-owned HKCU, and launching a fresh
   * Regedit instance (`regedit.exe -m`).
   */
  async launchRegistryKey(
    id: string,
    rawKey: string,
    title: string
  ): Promise<WindowsToolLaunchResult> {
    const canonical = normalizeRegistryKeyPath(rawKey);
    if (!canonical) {
      return {
        ok: false,
        id,
        elevated: true,
        message: `Invalid registry key path: ${rawKey}`
      };
    }

    const regeditExe = resolveSystemExecutable('regedit.exe');
    const escapedKey = escapePsSingle(canonical);
    const script = [
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "$regPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Applets\\Regedit'",
      "if (-not (Test-Path $regPath)) { New-Item -Path $regPath -Force | Out-Null }",
      "$uiLang = ((Get-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name PreferredUILanguages -ErrorAction SilentlyContinue).PreferredUILanguages | Select-Object -First 1)",
      "if (-not $uiLang) { $uiLang = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Nls\\Language' -Name InstallLanguage -ErrorAction SilentlyContinue).InstallLanguage }",
      "$rootName = 'Computer'",
      "if ($uiLang -like 'ru*' -or $uiLang -eq '0419') { $rootName = 'Компьютер' }",
      "elseif ($uiLang -like 'uk*' -or $uiLang -eq '0422') { $rootName = \"Комп'ютер\" }",
      "elseif ($uiLang -like 'pl*' -or $uiLang -eq '0415') { $rootName = 'Komputer' }",
      "elseif ($uiLang -like 'fr*' -or $uiLang -eq '040c') { $rootName = 'Ordinateur' }",
      "elseif ($uiLang -like 'es*') { $rootName = 'Equipo' }",
      "elseif ($uiLang -like 'pt*') { $rootName = 'Computador' }",
      "elseif ($uiLang -like 'tr*' -or $uiLang -eq '041f') { $rootName = 'Bilgisayar' }",
      "elseif ($uiLang -like 'cs*' -or $uiLang -eq '0405') { $rootName = 'Počítač' }",
      "elseif ($uiLang -like 'zh*') { $rootName = '计算机' }",
      "elseif ($uiLang -like 'ja*' -or $uiLang -eq '0411') { $rootName = 'コンピューター' }",
      "elseif ($uiLang -like 'ko*' -or $uiLang -eq '0412') { $rootName = '컴퓨터' }",
      "$existing = (Get-ItemProperty -Path $regPath -Name 'LastKey' -ErrorAction SilentlyContinue).LastKey",
      "if ($existing) { $first = $existing.Split('\\')[0]; if ($first -and $first -notlike 'HKEY_*' -and $first -ne 'Computer') { $rootName = $first } }",
      `$targetKey = '${escapedKey}'`,
      "$realKey = $targetKey",
      "if (Test-Path -LiteralPath ('Registry::' + $targetKey)) { $resolved = (Get-Item -LiteralPath ('Registry::' + $targetKey) -ErrorAction SilentlyContinue).Name; if ($resolved) { $realKey = $resolved } }",
      "$lastKeyValue = $rootName + '\\' + $realKey",
      "Set-ItemProperty -Path $regPath -Name 'LastKey' -Value $lastKeyValue -Type String",
      `Start-Process -FilePath '${escapePsSingle(regeditExe)}' -ArgumentList @('-m')`
    ].join('; ');

    try {
      await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShellUtf16Base64(script)],
        { windowsHide: true, timeout: 30000 }
      );
      return {
        ok: true,
        id,
        elevated: true,
        message: `Opened Regedit at ${canonical} (${title}).`
      };
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      const cancelled = /canceled by the user|отменена пользователем/i.test(raw);
      return {
        ok: false,
        id,
        elevated: true,
        cancelled,
        message: cancelled ? 'Administrator UAC prompt was cancelled by the user.' : raw
      };
    }
  }

  async launchBuiltIn(id: string, asAdmin: boolean): Promise<WindowsToolLaunchResult> {
    // Handle live host NIC registry bookmark (`reg-nic-live-{GUID}`)
    if (id.startsWith('reg-nic-live-')) {
      const guid = id.slice('reg-nic-live-'.length);
      if (!STRICT_GUID_RE.test(guid)) {
        return { ok: false, id, elevated: true, message: `Invalid adapter GUID: ${guid}` };
      }
      const key = `HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\${guid}`;
      return this.launchRegistryKey(id, key, `NIC ${guid}`);
    }

    const def = BUILTIN_WINDOWS_TOOLS.find((t) => t.id === id);
    if (!def) {
      return { ok: false, id, elevated: asAdmin, message: `Unknown Windows tool ID: ${id}` };
    }
    const avail = this.checkBuiltInAvailability(def);
    if (!avail.available) {
      return {
        ok: false,
        id,
        elevated: asAdmin,
        message: `${def.titleEn} is unavailable on this host (${avail.note ?? 'not found'}).`
      };
    }

    try {
      if (def.launchKind === 'regkey') {
        return this.launchRegistryKey(id, def.registryKey || def.target, def.titleEn);
      }

      if (def.launchKind === 'uri') {
        if (!isAllowedSettingsUri(def.target)) {
          return { ok: false, id, elevated: false, message: 'Blocked non-allowlisted URI.' };
        }
        await this.hooks.openExternalUri(def.target);
        return { ok: true, id, elevated: false, message: `Opened ${def.titleEn}.` };
      }

      if (def.launchKind === 'folder') {
        const folderPath = path.join(getSystem32Dir(), def.target);
        const err = await this.hooks.openPath(folderPath);
        if (err) {
          return { ok: false, id, elevated: false, message: err };
        }
        return { ok: true, id, elevated: false, message: `Opened folder ${folderPath}.` };
      }

      let executable: string;
      let args: string[];

      if (def.launchKind === 'msc') {
        executable = resolveSystemExecutable('mmc.exe');
        args = [resolveSystemExecutable(def.target)];
      } else if (def.launchKind === 'cpl') {
        executable = resolveSystemExecutable('control.exe');
        args = [def.target, ...(def.args ?? [])].filter((a) => a.length > 0);
      } else {
        executable = resolveSystemExecutable(def.target);
        args = [...(def.args ?? [])];
      }

      const elevate = Boolean(asAdmin && def.supportsAdmin);
      const launch = await this.launchViaShellExecute(executable, args, elevate);
      if (!launch.ok) {
        return {
          ok: false,
          id,
          elevated: elevate,
          cancelled: launch.cancelled,
          message: launch.error ?? 'Launch failed.'
        };
      }
      return {
        ok: true,
        id,
        elevated: elevate,
        message: elevate ? `Launched ${def.titleEn} as Administrator.` : `Launched ${def.titleEn}.`
      };
    } catch (error) {
      return {
        ok: false,
        id,
        elevated: asAdmin,
        message: error instanceof Error ? error.message : String(error)
      };
    }
  }

  async launchCustom(rec: CustomWindowsToolRecord, asAdmin: boolean): Promise<WindowsToolLaunchResult> {
    const target = rec.targetPath.trim();
    if (!target) {
      return { ok: false, id: rec.id, elevated: asAdmin, message: 'Custom shortcut path is empty.' };
    }

    try {
      if (isAllowedSettingsUri(target)) {
        await this.hooks.openExternalUri(target);
        return { ok: true, id: rec.id, elevated: false, message: `Opened ${rec.titleEn}.` };
      }

      const regKey = normalizeRegistryKeyPath(target);
      if (regKey) {
        return this.launchRegistryKey(rec.id, regKey, rec.titleEn);
      }

      if (!existsSync(target)) {
        return {
          ok: false,
          id: rec.id,
          elevated: asAdmin,
          message: `Target not found: ${target}`
        };
      }

      const stats = statSync(target);
      if (stats.isDirectory()) {
        const err = await this.hooks.openPath(target);
        return err
          ? { ok: false, id: rec.id, elevated: false, message: err }
          : { ok: true, id: rec.id, elevated: false, message: `Opened folder ${target}.` };
      }

      const ext = path.extname(target).toLowerCase();
      const extraArgs = splitArgsSafely(rec.args);

      if (ext === '.lnk' && !asAdmin) {
        const err = await this.hooks.openPath(target);
        return err
          ? { ok: false, id: rec.id, elevated: false, message: err }
          : { ok: true, id: rec.id, elevated: false, message: `Launched ${rec.titleEn}.` };
      }

      let executable = target;
      let args = extraArgs;

      if (ext === '.msc') {
        executable = resolveSystemExecutable('mmc.exe');
        args = [target, ...extraArgs];
      } else if (ext === '.cpl') {
        executable = resolveSystemExecutable('control.exe');
        args = [target, ...extraArgs];
      }

      const launch = await this.launchViaShellExecute(executable, args, asAdmin);
      if (!launch.ok) {
        return {
          ok: false,
          id: rec.id,
          elevated: asAdmin,
          cancelled: launch.cancelled,
          message: launch.error ?? 'Launch failed.'
        };
      }
      return {
        ok: true,
        id: rec.id,
        elevated: asAdmin,
        message: asAdmin ? `Launched ${rec.titleEn} as Administrator.` : `Launched ${rec.titleEn}.`
      };
    } catch (error) {
      return {
        ok: false,
        id: rec.id,
        elevated: asAdmin,
        message: error instanceof Error ? error.message : String(error)
      };
    }
  }
}
