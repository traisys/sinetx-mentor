import type { ConsoleRiskAssessment, ConsoleShellType } from './consoleTypes';

export const VALID_CONSOLE_SHELLS: readonly ConsoleShellType[] = ['powershell', 'cmd'];
export const MAX_CONSOLE_COMMAND_LEN = 8000;
export const DEFAULT_CONSOLE_TIMEOUT_SEC = 60;
export const MIN_CONSOLE_TIMEOUT_SEC = 5;
export const MAX_CONSOLE_TIMEOUT_SEC = 300;
export const MAX_CONSOLE_OUTPUT_BYTES = 512 * 1024;

export function sanitizeConsoleShell(value: unknown): ConsoleShellType {
  return value === 'cmd' ? 'cmd' : 'powershell';
}

export function sanitizeConsoleTimeout(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : DEFAULT_CONSOLE_TIMEOUT_SEC;
  return Math.max(MIN_CONSOLE_TIMEOUT_SEC, Math.min(MAX_CONSOLE_TIMEOUT_SEC, n));
}

export function normalizeConsoleCommand(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, MAX_CONSOLE_COMMAND_LEN);
}

interface RiskRule {
  regex: RegExp;
  level: 'caution' | 'high-risk';
  adminHint?: boolean;
  en: string;
  ru: string;
}

const RISK_RULES: readonly RiskRule[] = [
  {
    regex: /\b(format-volume|clear-disk|initialize-disk|diskpart|bcdedit|cipher\s+\/w)\b/i,
    level: 'high-risk',
    adminHint: true,
    en: 'Modifies disk partitions, boot configuration, or storage volumes.',
    ru: 'Изменяет разделы диска, загрузчик или тома хранения.'
  },
  {
    regex: /\b(remove-item|del|erase|rmdir|rd)\b[^\n]*(\s-r|\s-recurse|\s\/s|\s-force|\s\/q)/i,
    level: 'high-risk',
    en: 'Recursive or forced file/directory deletion detected.',
    ru: 'Обнаружено рекурсивное или принудительное удаление файлов/папок.'
  },
  {
    regex: /\b(stop-computer|restart-computer|shutdown\s+\/[rs])\b/i,
    level: 'high-risk',
    adminHint: true,
    en: 'Will power off or reboot the Windows host.',
    ru: 'Выключит или перезагрузит компьютер Windows.'
  },
  {
    regex: /\bnetsh\s+(int|interface)\s+ip\s+reset\b|\bnetsh\s+winsock\s+reset\b/i,
    level: 'high-risk',
    adminHint: true,
    en: 'Resets Windows TCP/IP or Winsock stack; requires Administrator and reboot.',
    ru: 'Сбрасывает стек TCP/IP или Winsock; требуются права администратора и перезагрузка.'
  },
  {
    regex: /\b(reg\s+delete|remove-itemproperty)\b/i,
    level: 'high-risk',
    adminHint: true,
    en: 'Deletes Windows Registry values or keys.',
    ru: 'Удаляет ключи или параметры реестра Windows.'
  },
  {
    regex: /\b(new-netfirewallrule|set-netfirewall|remove-netfirewallrule|netsh\s+advfirewall\s+set)\b/i,
    level: 'caution',
    adminHint: true,
    en: 'Changes Windows Firewall rules or profiles (requires Administrator).',
    ru: 'Изменяет правила или профили брандмауэра Windows (требуются права администратора).'
  },
  {
    regex: /\b(restart-netadapter|disable-netadapter|enable-netadapter|set-dnsclientserveraddress|new-netipaddress|remove-netipaddress|ipconfig\s+\/(release|renew|flushdns)|clear-dnsclientcache)\b/i,
    level: 'caution',
    adminHint: true,
    en: 'Modifies network adapter state, IP/DNS configuration, or DNS cache.',
    ru: 'Изменяет состояние сетевого адаптера, настройки IP/DNS или кэш DNS.'
  },
  {
    regex: /\b(route\s+(add|delete|change)|arp\s+-d|netsh\s+wlan\s+delete)\b/i,
    level: 'caution',
    adminHint: true,
    en: 'Modifies routing table, ARP cache, or saved Wi-Fi profiles (requires Administrator).',
    ru: 'Изменяет таблицу маршрутизации, кэш ARP или профили Wi-Fi (требуются права администратора).'
  },
  {
    regex: /\b(restart-service|stop-service|start-service|set-service|sc\.exe\s+(stop|start|config))\b/i,
    level: 'caution',
    adminHint: true,
    en: 'Starts, stops, or reconfigures a Windows service (usually requires Administrator).',
    ru: 'Запускает, останавливает или меняет службу Windows (обычно требуются права администратора).'
  }
];

/**
 * Pure heuristic safety & privilege classifier for commands entered in the
 * SiNETx PowerShell Console. Used to surface clear warnings and require
 * confirmation before destructive actions.
 */
export function assessCommandRisk(rawCommand: string): ConsoleRiskAssessment {
  const command = normalizeConsoleCommand(rawCommand);
  if (!command) {
    return { level: 'safe', requiresAdminHint: false, reasonsEn: [], reasonsRu: [] };
  }

  let level: 'safe' | 'caution' | 'high-risk' = 'safe';
  let requiresAdminHint = false;
  const reasonsEn: string[] = [];
  const reasonsRu: string[] = [];

  for (const rule of RISK_RULES) {
    if (rule.regex.test(command)) {
      if (rule.level === 'high-risk') {
        level = 'high-risk';
      } else if (level === 'safe') {
        level = 'caution';
      }
      if (rule.adminHint) {
        requiresAdminHint = true;
      }
      reasonsEn.push(rule.en);
      reasonsRu.push(rule.ru);
    }
  }

  return { level, requiresAdminHint, reasonsEn, reasonsRu };
}

/**
 * Encodes a PowerShell script string as UTF-16LE Base64 for `-EncodedCommand`.
 * Works identically in Node.js and sandboxed contexts (pure JS fallback if Buffer absent).
 */
export function encodePowerShellUtf16Base64(script: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(script, 'utf16le').toString('base64');
  }
  const bytes = new Uint8Array(script.length * 2);
  for (let i = 0; i < script.length; i++) {
    const code = script.charCodeAt(i);
    bytes[i * 2] = code & 0xff;
    bytes[i * 2 + 1] = code >>> 8;
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
