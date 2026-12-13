import type {
  WindowsToolCategory,
  WindowsToolDefinition,
  WindowsToolItem,
  WindowsToolLayer
} from './windowsToolsTypes';

export const VALID_WINDOWS_TOOL_CATEGORIES: readonly WindowsToolCategory[] = [
  'network',
  'security',
  'users-services',
  'system-hardware',
  'monitoring',
  'remote-files',
  'registry',
  'custom'
];

export const VALID_WINDOWS_TOOL_LAYERS: readonly WindowsToolLayer[] = [
  'winx',
  'mmc',
  'cpl',
  'settings',
  'system32',
  'registry',
  'custom'
];

export function sanitizeWindowsToolCategory(raw: unknown): WindowsToolCategory {
  if (typeof raw === 'string' && VALID_WINDOWS_TOOL_CATEGORIES.includes(raw as WindowsToolCategory)) {
    return raw as WindowsToolCategory;
  }
  return 'custom';
}

/**
 * Normalizes shorthand registry root aliases (`HKLM\...`, `HKCU\...`, `HKCR\...`,
 * `HKU\...`, `HKCC\...`) into canonical full root names (`HKEY_LOCAL_MACHINE\...`).
 * Returns `null` if the string is not a valid Windows registry key path.
 */
export function normalizeRegistryKeyPath(raw: string): string | null {
  const trimmed = raw.trim().replace(/^Computer\\/i, '').replace(/^Компьютер\\/i, '').replace(/\//g, '\\');
  if (!trimmed || /[\r\n"'`;|&<>]/.test(trimmed)) return null;

  const aliases: Array<[RegExp, string]> = [
    [/^HKLM\\/i, 'HKEY_LOCAL_MACHINE\\'],
    [/^HKCU\\/i, 'HKEY_CURRENT_USER\\'],
    [/^HKCR\\/i, 'HKEY_CLASSES_ROOT\\'],
    [/^HKU\\/i, 'HKEY_USERS\\'],
    [/^HKCC\\/i, 'HKEY_CURRENT_CONFIG\\'],
    [/^HKEY_LOCAL_MACHINE\\/i, 'HKEY_LOCAL_MACHINE\\'],
    [/^HKEY_CURRENT_USER\\/i, 'HKEY_CURRENT_USER\\'],
    [/^HKEY_CLASSES_ROOT\\/i, 'HKEY_CLASSES_ROOT\\'],
    [/^HKEY_USERS\\/i, 'HKEY_USERS\\'],
    [/^HKEY_CURRENT_CONFIG\\/i, 'HKEY_CURRENT_CONFIG\\']
  ];

  for (const [pattern, canonical] of aliases) {
    if (pattern.test(trimmed)) {
      return trimmed.replace(pattern, canonical).replace(/\\+$/, '');
    }
  }
  return null;
}

/**
 * Builds a safe, read-only PowerShell command to inspect a registry key's
 * values and immediate subkeys inside the SiNETx PowerShell Console.
 */
export function buildRegistryInspectCommand(registryKey: string): string {
  const safeKey = registryKey.replace(/'/g, "''");
  return `Get-ItemProperty -Path 'Registry::${safeKey}' -ErrorAction SilentlyContinue; Get-ChildItem -Path 'Registry::${safeKey}' -ErrorAction SilentlyContinue | Select-Object -First 30 PSChildName | Format-Table -AutoSize`;
}

/**
 * Resolves the localized root node name that Windows `regedit.exe` expects as
 * the first segment of `HKCU\...\Applets\Regedit\LastKey` (e.g. `Компьютер`
 * on Russian Windows, `Computer` on English/German Windows).
 */
export function resolveRegeditRootName(uiLangRaw?: string | null, existingLastKey?: string | null): string {
  if (existingLastKey && existingLastKey.trim()) {
    const first = existingLastKey.trim().split('\\')[0] ?? '';
    if (first && !first.toUpperCase().startsWith('HKEY_') && first.toLowerCase() !== 'computer') {
      return first;
    }
  }
  const lang = (uiLangRaw ?? '').trim().toLowerCase();
  if (lang.startsWith('ru') || lang === '0419') return 'Компьютер';
  if (lang.startsWith('uk') || lang === '0422') return "Комп'ютер";
  if (lang.startsWith('pl') || lang === '0415') return 'Komputer';
  if (lang.startsWith('fr') || lang === '040c') return 'Ordinateur';
  if (lang.startsWith('es') || lang === '0c0a' || lang === '040a') return 'Equipo';
  if (lang.startsWith('pt')) return 'Computador';
  if (lang.startsWith('tr') || lang === '041f') return 'Bilgisayar';
  if (lang.startsWith('cs') || lang === '0405') return 'Počítač';
  if (lang.startsWith('zh')) return '计算机';
  if (lang.startsWith('ja') || lang === '0411') return 'コンピューター';
  if (lang.startsWith('ko') || lang === '0412') return '컴퓨터';
  return 'Computer';
}

/**
 * Curated, trimmed allowlist of 47 high-signal Windows 10/11 admin tools (32
 * system applets + 15 direct Registry Quick-Jumps). Zero duplicates, every
 * entry launched safely via Windows ShellExecute / Start-Process.
 */
export const BUILTIN_WINDOWS_TOOLS: readonly WindowsToolDefinition[] = [
  // ===================== 1. NETWORK & ADAPTERS (6) =====================
  {
    id: 'win-ncpa',
    category: 'network',
    layer: 'cpl',
    inWinX: true,
    titleEn: 'Network Connections (Adapters)',
    titleRu: 'Сетевые подключения (Адаптеры)',
    summaryEn: 'Classic view of all Ethernet, Wi-Fi, VPN, and virtual adapters with IPv4/IPv6 properties, DNS, bindings, and enable/disable.',
    summaryRu: 'Классический список всех Ethernet, Wi-Fi, VPN и виртуальных адаптеров: свойства IPv4/IPv6, DNS, привязки и включение/отключение.',
    runCommand: 'ncpa.cpl',
    launchKind: 'cpl',
    target: 'ncpa.cpl',
    checkSystem32File: 'ncpa.cpl',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['network', 'adapter', 'ip', 'dns', 'ethernet', 'wifi', 'сеть', 'адаптер']
  },
  {
    id: 'win-settings-net-status',
    category: 'network',
    layer: 'settings',
    inWinX: true,
    titleEn: 'Network & Internet Status',
    titleRu: 'Состояние сети и Интернета',
    summaryEn: 'Modern Windows Settings hub for Ethernet/Wi-Fi profiles (Private/Public), data usage, and Network Reset.',
    summaryRu: 'Современный центр «Параметров Windows»: профили Ethernet/Wi-Fi (Частная/Общедоступная), трафик и сброс сети.',
    runCommand: 'ms-settings:network-status',
    launchKind: 'uri',
    target: 'ms-settings:network-status',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['network', 'status', 'profile', 'reset', 'ethernet', 'wifi', 'сеть']
  },
  {
    id: 'win-settings-vpn',
    category: 'network',
    layer: 'settings',
    inWinX: false,
    titleEn: 'VPN Connections',
    titleRu: 'Подключения VPN',
    summaryEn: 'Add, edit, or connect Windows built-in IKEv2, L2TP/IPsec, and SSTP VPN profiles.',
    summaryRu: 'Добавление, редактирование и подключение встроенных профилей VPN (IKEv2, L2TP/IPsec, SSTP).',
    runCommand: 'ms-settings:network-vpn',
    launchKind: 'uri',
    target: 'ms-settings:network-vpn',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['vpn', 'tunnel', 'ikev2', 'l2tp', 'туннель']
  },
  {
    id: 'win-settings-proxy',
    category: 'network',
    layer: 'settings',
    inWinX: false,
    titleEn: 'Windows System Proxy',
    titleRu: 'Системный прокси Windows',
    summaryEn: 'Configure automatic PAC scripts or manual HTTP/HTTPS proxy server and bypass lists.',
    summaryRu: 'Настройка PAC-скриптов или ручного HTTP/HTTPS-прокси и списка исключений.',
    runCommand: 'ms-settings:network-proxy',
    launchKind: 'uri',
    target: 'ms-settings:network-proxy',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['proxy', 'pac', 'http', 'прокси']
  },
  {
    id: 'win-inetcpl',
    category: 'network',
    layer: 'cpl',
    inWinX: false,
    titleEn: 'Internet Options (LAN & TLS)',
    titleRu: 'Свойства браузера (Сеть и TLS)',
    summaryEn: 'System WinINET TLS 1.2/1.3 flags, trusted security zones, certificates, and classic LAN proxy dialog.',
    summaryRu: 'Системные параметры WinINET: протоколы TLS 1.2/1.3, зоны безопасности, сертификаты и классический прокси LAN.',
    runCommand: 'inetcpl.cpl',
    launchKind: 'cpl',
    target: 'inetcpl.cpl',
    checkSystem32File: 'inetcpl.cpl',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['tls', 'ssl', 'proxy', 'zones', 'wininet', 'сертификаты']
  },
  {
    id: 'win-sharing-center',
    category: 'network',
    layer: 'cpl',
    inWinX: false,
    titleEn: 'Network & Sharing Center',
    titleRu: 'Центр управления сетями и общим доступом',
    summaryEn: 'Classic hub for network discovery toggles, advanced file/printer sharing, and active network profiles.',
    summaryRu: 'Классический центр настройки сетевого обнаружения, общего доступа к файлам/принтерам и профилей сетей.',
    runCommand: 'control /name Microsoft.NetworkAndSharingCenter',
    launchKind: 'cpl',
    target: '/name',
    args: ['Microsoft.NetworkAndSharingCenter'],
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['sharing', 'discovery', 'smb', 'network', 'общий доступ']
  },

  // ===================== 2. FIREWALL & SECURITY (5) =====================
  {
    id: 'win-wf-msc',
    category: 'security',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Windows Defender Firewall (Advanced)',
    titleRu: 'Брандмауэр Windows (Расширенный)',
    summaryEn: 'Full MMC snap-in for Inbound/Outbound port & program rules, IPsec rules, and active firewall monitoring.',
    summaryRu: 'Полная оснастка MMC: входящие/исходящие правила портов и программ, правила IPsec и мониторинг активных правил.',
    runCommand: 'wf.msc',
    launchKind: 'msc',
    target: 'wf.msc',
    checkSystem32File: 'wf.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['firewall', 'ports', 'rules', 'ipsec', 'брандмауэр', 'порты', 'правила']
  },
  {
    id: 'win-defender-ui',
    category: 'security',
    layer: 'settings',
    inWinX: false,
    titleEn: 'Windows Security Center',
    titleRu: 'Безопасность Windows',
    summaryEn: 'Antivirus exclusions, real-time threat protection, firewall overview, Core Isolation, and device health.',
    summaryRu: 'Антивирус, исключения сканирования, защита в реальном времени, изоляция ядра и состояние безопасности.',
    runCommand: 'windowsdefender:',
    launchKind: 'uri',
    target: 'windowsdefender:',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['defender', 'antivirus', 'security', 'защитник', 'безопасность']
  },
  {
    id: 'win-secpol',
    category: 'security',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Local Security Policy',
    titleRu: 'Локальная политика безопасности',
    summaryEn: 'Password/lockout policies, audit logging, user rights assignment, NTLM/SMB signing, and IPsec policies (Pro/Enterprise).',
    summaryRu: 'Политики паролей и блокировок, аудит событий, права пользователей, подпись NTLM/SMB и IPsec (Pro/Enterprise).',
    runCommand: 'secpol.msc',
    launchKind: 'msc',
    target: 'secpol.msc',
    checkSystem32File: 'secpol.msc',
    proEditionHint: true,
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['security', 'policy', 'audit', 'ntlm', 'smb', 'политика']
  },
  {
    id: 'win-gpedit',
    category: 'security',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Local Group Policy Editor',
    titleRu: 'Редактор локальной групповой политики',
    summaryEn: 'Computer & User Administrative Templates for RDP, WinRM, Defender, Windows Update, and network policies (Pro/Enterprise).',
    summaryRu: 'Административные шаблоны компьютера и пользователя: RDP, WinRM, Defender, обновления и сетевые политики (Pro/Enterprise).',
    runCommand: 'gpedit.msc',
    launchKind: 'msc',
    target: 'gpedit.msc',
    checkSystem32File: 'gpedit.msc',
    proEditionHint: true,
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['gpo', 'group policy', 'templates', 'групповая политика']
  },
  {
    id: 'win-certlm',
    category: 'security',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Certificates (Local Computer)',
    titleRu: 'Сертификаты (Локальный компьютер)',
    summaryEn: 'Inspect and import machine-level Trusted Root CAs, TLS server certificates, VPN certs, and enterprise PKI stores.',
    summaryRu: 'Просмотр и импорт корневых ЦС компьютера, TLS-сертификатов серверов, сертификатов VPN и корпоративного PKI.',
    runCommand: 'certlm.msc',
    launchKind: 'msc',
    target: 'certlm.msc',
    checkSystem32File: 'certlm.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['certificates', 'tls', 'ca', 'pki', 'сертификаты']
  },

  // ===================== 3. USERS, SERVICES & TASKS (5) =====================
  {
    id: 'win-lusrmgr',
    category: 'users-services',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Local Users and Groups',
    titleRu: 'Локальные пользователи и группы',
    summaryEn: 'Create/disable local accounts, reset passwords, and manage Administrators / Remote Desktop Users membership (Pro/Enterprise).',
    summaryRu: 'Создание и отключение локальных учётных записей, сброс паролей и состав групп Администраторы / RDP (Pro/Enterprise).',
    runCommand: 'lusrmgr.msc',
    launchKind: 'msc',
    target: 'lusrmgr.msc',
    checkSystem32File: 'lusrmgr.msc',
    proEditionHint: true,
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['users', 'groups', 'accounts', 'admin', 'пользователи', 'группы']
  },
  {
    id: 'win-netplwiz',
    category: 'users-services',
    layer: 'system32',
    inWinX: false,
    titleEn: 'User Accounts (netplwiz)',
    titleRu: 'Учётные записи пользователей (netplwiz)',
    summaryEn: 'Works on all Windows editions (including Home): view accounts, change group roles, and configure sign-in behavior.',
    summaryRu: 'Работает на всех редакциях Windows (включая Home): список аккаунтов, смена прав и параметры входа.',
    runCommand: 'netplwiz',
    launchKind: 'exe',
    target: 'netplwiz.exe',
    checkSystem32File: 'netplwiz.exe',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['users', 'accounts', 'login', 'пользователи']
  },
  {
    id: 'win-services',
    category: 'users-services',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Windows Services',
    titleRu: 'Службы Windows',
    summaryEn: 'Start, stop, restart, and configure startup type for Npcap, DNS Client, DHCP Client, WLAN AutoConfig, and WinRM.',
    summaryRu: 'Запуск, остановка, перезапуск и тип запуска служб: Npcap, DNS-клиент, DHCP-клиент, WLAN AutoConfig и WinRM.',
    runCommand: 'services.msc',
    launchKind: 'msc',
    target: 'services.msc',
    checkSystem32File: 'services.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['services', 'daemon', 'npcap', 'dns', 'dhcp', 'службы']
  },
  {
    id: 'win-taskschd',
    category: 'users-services',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Task Scheduler',
    titleRu: 'Планировщик заданий',
    summaryEn: 'Inspect, trigger, and audit scheduled tasks, startup scripts, maintenance jobs, and persistence entries.',
    summaryRu: 'Просмотр, ручной запуск и аудит запланированных заданий, скриптов автозапуска и задач обслуживания.',
    runCommand: 'taskschd.msc',
    launchKind: 'msc',
    target: 'taskschd.msc',
    checkSystem32File: 'taskschd.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['tasks', 'scheduler', 'cron', 'startup', 'планировщик', 'задания']
  },
  {
    id: 'win-taskmgr',
    category: 'users-services',
    layer: 'winx',
    inWinX: true,
    titleEn: 'Task Manager',
    titleRu: 'Диспетчер задач',
    summaryEn: 'Live CPU, RAM, Disk, and Ethernet/Wi-Fi graphs, process PID inspection, startup apps, and service status.',
    summaryRu: 'Графики ЦП, памяти, диска и сети в реальном времени, PID процессов, автозагрузка и состояние служб.',
    runCommand: 'taskmgr',
    launchKind: 'exe',
    target: 'taskmgr.exe',
    checkSystem32File: 'taskmgr.exe',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['taskmgr', 'processes', 'pid', 'cpu', 'startup', 'процессы', 'диспетчер']
  },

  // ===================== 4. SYSTEM, DISKS & HARDWARE (Win+X) (7) =====================
  {
    id: 'win-compmgmt',
    category: 'system-hardware',
    layer: 'winx',
    inWinX: true,
    titleEn: 'Computer Management',
    titleRu: 'Управление компьютером',
    summaryEn: 'All-in-one Win+X MMC console combining Event Viewer, Shared Folders, Users, Device Manager, Disks, and Services.',
    summaryRu: 'Единая консоль MMC из Win+X: события, общие папки, пользователи, диспетчер устройств, диски и службы.',
    runCommand: 'compmgmt.msc',
    launchKind: 'msc',
    target: 'compmgmt.msc',
    checkSystem32File: 'compmgmt.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['winx', 'management', 'mmc', 'управление компьютером']
  },
  {
    id: 'win-devmgmt',
    category: 'system-hardware',
    layer: 'winx',
    inWinX: true,
    titleEn: 'Device Manager',
    titleRu: 'Диспетчер устройств',
    summaryEn: 'Inspect NIC drivers, VLAN/Offload/Speed & Duplex advanced properties, USB adapters, and hardware errors.',
    summaryRu: 'Драйверы сетевых карт, расширенные свойства (VLAN, Speed & Duplex, Offload), USB-адаптеры и ошибки оборудования.',
    runCommand: 'devmgmt.msc',
    launchKind: 'msc',
    target: 'devmgmt.msc',
    checkSystem32File: 'devmgmt.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['winx', 'devices', 'drivers', 'nic', 'vlan', 'устройства', 'драйверы']
  },
  {
    id: 'win-diskmgmt',
    category: 'system-hardware',
    layer: 'winx',
    inWinX: true,
    titleEn: 'Disk Management',
    titleRu: 'Управление дисками',
    summaryEn: 'View partitions, drive letters, GPT/MBR layout, NTFS/FAT volumes, and mount/extend storage.',
    summaryRu: 'Разделы, буквы дисков, разметка GPT/MBR, тома NTFS и подключение/расширение хранилищ.',
    runCommand: 'diskmgmt.msc',
    launchKind: 'msc',
    target: 'diskmgmt.msc',
    checkSystem32File: 'diskmgmt.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['winx', 'disks', 'volumes', 'partitions', 'диски']
  },
  {
    id: 'win-sysdm',
    category: 'system-hardware',
    layer: 'cpl',
    inWinX: true,
    titleEn: 'System Properties (Hostname, Domain, PATH)',
    titleRu: 'Свойства системы (Имя ПК, Домен, PATH)',
    summaryEn: 'Change computer name or Workgroup/Domain, edit Environment Variables (PATH), Remote Desktop toggle, and pagefile.',
    summaryRu: 'Смена имени ПК и рабочей группы/домена, переменные среды (PATH), включение RDP и файл подкачки.',
    runCommand: 'sysdm.cpl',
    launchKind: 'cpl',
    target: 'sysdm.cpl',
    checkSystem32File: 'sysdm.cpl',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['winx', 'hostname', 'domain', 'env', 'path', 'rdp', 'система', 'переменные']
  },
  {
    id: 'win-appwiz',
    category: 'system-hardware',
    layer: 'cpl',
    inWinX: true,
    titleEn: 'Programs and Features',
    titleRu: 'Программы и компоненты',
    summaryEn: 'Classic uninstaller plus quick access to installed updates and optional Windows components.',
    summaryRu: 'Классический список установленных программ, обновлений и компонентов Windows.',
    runCommand: 'appwiz.cpl',
    launchKind: 'cpl',
    target: 'appwiz.cpl',
    checkSystem32File: 'appwiz.cpl',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['winx', 'programs', 'features', 'программы', 'компоненты']
  },
  {
    id: 'win-optionalfeatures',
    category: 'system-hardware',
    layer: 'system32',
    inWinX: false,
    titleEn: 'Windows Features (Telnet, Hyper-V, WSL)',
    titleRu: 'Компоненты Windows (Telnet, Hyper-V, WSL)',
    summaryEn: 'Direct dialog to enable or disable Telnet Client, TFTP, SNMP, Hyper-V, OpenSSH, and IIS.',
    summaryRu: 'Прямое окно включения ролей и утилит Windows: клиент Telnet, TFTP, Hyper-V, контейнеры и IIS.',
    runCommand: 'optionalfeatures',
    launchKind: 'exe',
    target: 'OptionalFeatures.exe',
    checkSystem32File: 'OptionalFeatures.exe',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['features', 'telnet', 'hyper-v', 'wsl', 'iis', 'компоненты']
  },
  {
    id: 'win-msinfo32',
    category: 'system-hardware',
    layer: 'system32',
    inWinX: false,
    titleEn: 'System Information (msinfo32)',
    titleRu: 'Сведения о системе (msinfo32)',
    summaryEn: 'Detailed BIOS/UEFI, Secure Boot, hardware IRQ/DMA, signed drivers, and network adapter inventory.',
    summaryRu: 'Подробные данные BIOS/UEFI, Secure Boot, аппаратные ресурсы, драйверы и сетевая конфигурация.',
    runCommand: 'msinfo32',
    launchKind: 'exe',
    target: 'msinfo32.exe',
    checkSystem32File: 'msinfo32.exe',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['bios', 'uefi', 'hardware', 'inventory', 'сведения о системе']
  },

  // ===================== 5. MONITORING & EVENT LOGS (4) =====================
  {
    id: 'win-eventvwr',
    category: 'monitoring',
    layer: 'winx',
    inWinX: true,
    titleEn: 'Event Viewer',
    titleRu: 'Просмотр событий',
    summaryEn: 'Inspect Windows System, Security (Logon/Firewall), Application, DHCP/DNS Client, and WLAN-AutoConfig logs.',
    summaryRu: 'Журналы Система, Безопасность (входы/брандмауэр), Приложения, а также логи DHCP/DNS-клиента и WLAN-AutoConfig.',
    runCommand: 'eventvwr.msc',
    launchKind: 'msc',
    target: 'eventvwr.msc',
    checkSystem32File: 'eventvwr.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['winx', 'logs', 'events', 'audit', 'журнал', 'события']
  },
  {
    id: 'win-resmon',
    category: 'monitoring',
    layer: 'system32',
    inWinX: false,
    titleEn: 'Resource Monitor',
    titleRu: 'Монитор ресурсов',
    summaryEn: 'Real-time per-process TCP connections, listening ports, firewall status, disk I/O, and CPU handles.',
    summaryRu: 'Сетевая активность по процессам, открытые порты, статус брандмауэра, дисковый ввод-вывод и дескрипторы ЦП.',
    runCommand: 'resmon',
    launchKind: 'exe',
    target: 'resmon.exe',
    checkSystem32File: 'resmon.exe',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['monitor', 'network', 'ports', 'cpu', 'disk', 'монитор ресурсов']
  },
  {
    id: 'win-perfmon',
    category: 'monitoring',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Performance Monitor',
    titleRu: 'Системный монитор (PerfMon)',
    summaryEn: 'Live counters and Data Collector Sets for NIC packets/sec, TCP retransmissions, memory pressure, and disk queues.',
    summaryRu: 'Счётчики производительности и наборы сбора данных: пакеты/с, ретрансмиссии TCP, память и очереди диска.',
    runCommand: 'perfmon.msc',
    launchKind: 'msc',
    target: 'perfmon.msc',
    checkSystem32File: 'perfmon.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['perfmon', 'counters', 'performance', 'производительность']
  },
  {
    id: 'win-reliability',
    category: 'monitoring',
    layer: 'system32',
    inWinX: false,
    titleEn: 'Reliability Monitor',
    titleRu: 'Монитор стабильности системы',
    summaryEn: 'Timeline of application crashes, BSODs, driver installs, and Windows Updates for fast root-cause analysis.',
    summaryRu: 'Хронология сбоев приложений, BSOD, установок драйверов и обновлений Windows для быстрого поиска причин.',
    runCommand: 'perfmon /rel',
    launchKind: 'exe',
    target: 'perfmon.exe',
    args: ['/rel'],
    checkSystem32File: 'perfmon.exe',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['reliability', 'crashes', 'bsod', 'стабильность']
  },

  // ===================== 6. REMOTE ACCESS, SMB & SYSTEM (5) =====================
  {
    id: 'win-mstsc',
    category: 'remote-files',
    layer: 'system32',
    inWinX: false,
    titleEn: 'Remote Desktop Connection (RDP)',
    titleRu: 'Подключение к удалённому рабочему столу (RDP)',
    summaryEn: 'Launch Microsoft RDP client (`mstsc.exe`) to administer Windows servers, lab VMs, and jump hosts.',
    summaryRu: 'Клиент удалённого рабочего стола Microsoft (`mstsc.exe`) для подключения к серверам Windows и виртуальным машинам.',
    runCommand: 'mstsc',
    launchKind: 'exe',
    target: 'mstsc.exe',
    checkSystem32File: 'mstsc.exe',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['rdp', 'remote', 'mstsc', 'server', 'удалённый стол']
  },
  {
    id: 'win-fsmgmt',
    category: 'remote-files',
    layer: 'mmc',
    inWinX: false,
    titleEn: 'Shared Folders & SMB Sessions',
    titleRu: 'Общие папки и сеансы SMB',
    summaryEn: 'Audit local SMB shares, active client sessions, and currently open remote files.',
    summaryRu: 'Аудит локальных шар SMB, активных клиентских сеансов и открытых по сети файлов.',
    runCommand: 'fsmgmt.msc',
    launchKind: 'msc',
    target: 'fsmgmt.msc',
    checkSystem32File: 'fsmgmt.msc',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['smb', 'shares', 'sessions', 'files', 'общие папки']
  },
  {
    id: 'win-credman',
    category: 'remote-files',
    layer: 'cpl',
    inWinX: false,
    titleEn: 'Credential Manager',
    titleRu: 'Диспетчер учётных данных',
    summaryEn: 'View and clear cached Windows SMB, RDP, Git, and generic network login credentials.',
    summaryRu: 'Просмотр и очистка сохранённых паролей для сетевых шар SMB, RDP и других ресурсов Windows.',
    runCommand: 'control /name Microsoft.CredentialManager',
    launchKind: 'cpl',
    target: '/name',
    args: ['Microsoft.CredentialManager'],
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['credentials', 'passwords', 'smb', 'rdp', 'пароли', 'учётные данные']
  },
  {
    id: 'win-hosts-folder',
    category: 'remote-files',
    layer: 'system32',
    inWinX: false,
    titleEn: 'Hosts & DNS Etc Folder',
    titleRu: 'Папка файла hosts (drivers\\etc)',
    summaryEn: 'Opens `C:\\Windows\\System32\\drivers\\etc` containing `hosts`, `services`, `networks`, and `protocol` tables.',
    summaryRu: 'Открывает `C:\\Windows\\System32\\drivers\\etc` с файлами `hosts`, `services`, `networks` и `protocol`.',
    runCommand: 'C:\\Windows\\System32\\drivers\\etc',
    launchKind: 'folder',
    target: 'drivers\\etc',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['hosts', 'dns', 'etc', 'файл hosts']
  },
  {
    id: 'win-control-panel',
    category: 'remote-files',
    layer: 'cpl',
    inWinX: false,
    titleEn: 'Classic Control Panel',
    titleRu: 'Классическая Панель управления',
    summaryEn: 'Direct entry to the full classic Control Panel categories (Network, System & Security, Administrative Tools).',
    summaryRu: 'Прямой вход в классическую Панель управления Windows (Сеть, Система и безопасность, Администрирование).',
    runCommand: 'control',
    launchKind: 'cpl',
    target: '',
    supportsAdmin: false,
    recommendedAdmin: false,
    tags: ['control', 'panel', 'classic', 'панель управления']
  },

  // ===================== 7. WINDOWS REGISTRY QUICK-JUMPS (15) =====================
  {
    id: 'reg-root',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry Editor (regedit)',
    titleRu: 'Редактор реестра (regedit)',
    summaryEn: 'Opens Windows Registry Editor directly. Use the targeted bookmarks below to jump straight to network or hardware keys.',
    summaryRu: 'Открывает Редактор реестра Windows. Используйте карточки ниже, чтобы сразу прыгать в нужные сетевые или аппаратные ветки.',
    runCommand: 'regedit',
    launchKind: 'exe',
    target: 'regedit.exe',
    checkSystem32File: 'regedit.exe',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'regedit', 'реестр']
  },
  {
    id: 'reg-tcpip-interfaces',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: TCP/IP Network Interfaces',
    titleRu: 'Реестр: Сетевые интерфейсы TCP/IP',
    summaryEn: 'Per-adapter IP, DHCP, DNS, DefaultGateway, MTU, and lease parameters indexed by Interface GUID.',
    summaryRu: 'Параметры IP, DHCP, DNS, шлюза, MTU и аренды для каждого сетевого адаптера по его GUID.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'tcpip', 'interfaces', 'ip', 'dns', 'dhcp', 'mtu', 'реестр', 'сеть']
  },
  {
    id: 'reg-nic-class',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Network Adapters Drivers (Class)',
    titleRu: 'Реестр: Драйверы сетевых карт (Class)',
    summaryEn: 'Hardware NIC driver settings: custom MAC (`NetworkAddress`), Speed/Duplex, VLAN ID, Offload, and Wake-on-LAN.',
    summaryRu: 'Аппаратные свойства драйверов сетевых карт: MAC-адрес (`NetworkAddress`), Speed/Duplex, VLAN ID, Offload и Wake-on-LAN.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'nic', 'driver', 'mac', 'vlan', 'hardware', 'реестр', 'сетевая карта']
  },
  {
    id: 'reg-tcpip-params',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Global TCP/IP Stack Parameters',
    titleRu: 'Реестр: Глобальные параметры стека TCP/IP',
    summaryEn: 'System-wide TCP/IP tuning: `IPEnableRouter` (IP forwarding), DefaultTTL, KeepAliveTime, and Hostname/Domain.',
    summaryRu: 'Глобальные настройки стека TCP/IP: `IPEnableRouter` (маршрутизация IP), DefaultTTL, KeepAlive и домен.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'tcpip', 'ttl', 'routing', 'реестр']
  },
  {
    id: 'reg-dns-client',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: DNS Client (Dnscache)',
    titleRu: 'Реестр: Параметры DNS-клиента (Dnscache)',
    summaryEn: 'DNS cache TTL limits (`MaxCacheTtl`, `MaxNegativeCacheTtl`), DoH settings, and resolver behavior.',
    summaryRu: 'Лимиты TTL кэша DNS (`MaxCacheTtl`, `MaxNegativeCacheTtl`), настройки DoH и резолвера Windows.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\Parameters',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\Parameters',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\Parameters',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'dns', 'dnscache', 'ttl', 'реестр']
  },
  {
    id: 'reg-network-profiles',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Network Profiles (Private / Public)',
    titleRu: 'Реестр: Профили сетей (Частная / Общедоступная)',
    summaryEn: 'Saved network profiles (`Category`: 0=Public, 1=Private, 2=Domain) and network profile names.',
    summaryRu: 'Сохранённые профили сетей (`Category`: 0=Общедоступная, 1=Частная, 2=Домен) и их названия.',
    runCommand: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\NetworkList\\Profiles',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\NetworkList\\Profiles',
    registryKey: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\NetworkList\\Profiles',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'profiles', 'private', 'public', 'реестр', 'профили']
  },
  {
    id: 'reg-proxy-settings',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: System Proxy (Internet Settings)',
    titleRu: 'Реестр: Системный прокси (Internet Settings)',
    summaryEn: 'Per-user `ProxyEnable`, `ProxyServer`, `ProxyOverride`, and `AutoConfigURL` PAC settings.',
    summaryRu: 'Параметры прокси текущего пользователя: `ProxyEnable`, `ProxyServer`, `ProxyOverride` и PAC (`AutoConfigURL`).',
    runCommand: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
    launchKind: 'regkey',
    target: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
    registryKey: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['registry', 'proxy', 'pac', 'реестр', 'прокси']
  },
  {
    id: 'reg-firewall-policy',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Windows Firewall Policy',
    titleRu: 'Реестр: Политики брандмауэра Windows',
    summaryEn: 'Standard, Domain, and Public profile firewall switches and stored firewall rules.',
    summaryRu: 'Профили брандмауэра (Domain/Standard/Public) и хранимые правила фильтрации.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'firewall', 'брандмауэр', 'реестр']
  },
  {
    id: 'reg-rdp-settings',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: RDP Port & Terminal Server',
    titleRu: 'Реестр: Порт RDP и Terminal Server',
    summaryEn: 'Inspect or change RDP listening port (`PortNumber`, default 3389) and encryption/NLA security level.',
    summaryRu: 'Просмотр и смена порта RDP (`PortNumber`, по умолчанию 3389), NLA и параметров шифрования.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'rdp', 'port', '3389', 'реестр']
  },
  {
    id: 'reg-hw-pci',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: PCI Hardware & NICs (Enum\\PCI)',
    titleRu: 'Реестр: Оборудование PCI и сетевые карты',
    summaryEn: 'All PCIe devices by VEN/DEV IDs (network cards, GPUs, NVMe, chipsets) and their bound drivers.',
    summaryRu: 'Все PCIe-устройства по кодам VEN/DEV (сетевые карты, видеокарты, NVMe, чипсет) и привязанные драйверы.',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Enum\\PCI',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\PCI',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\PCI',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'hardware', 'pci', 'ven', 'dev', 'железо', 'реестр']
  },
  {
    id: 'reg-hw-usb',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: USB Devices & Adapters (Enum\\USB)',
    titleRu: 'Реестр: USB-устройства и адаптеры (Enum\\USB)',
    summaryEn: 'All connected and previously seen USB devices (USB Ethernet/Wi-Fi dongles, serial adapters, hubs).',
    summaryRu: 'Подключённые и ранее подключённые USB-устройства (USB-сетевые адаптеры, COM/Serial, хабы).',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Enum\\USB',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\USB',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Enum\\USB',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'hardware', 'usb', 'dongle', 'железо', 'реестр']
  },
  {
    id: 'reg-hw-bios',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: BIOS, CPU & Motherboard',
    titleRu: 'Реестр: BIOS, процессор и материнская плата',
    summaryEn: 'Live volatile hardware tree populated at boot: BIOS version, board manufacturer, and CPU identifiers.',
    summaryRu: 'Аппаратная ветка, формируемая при загрузке: версия BIOS, производитель платы и данные процессора.',
    runCommand: 'HKLM\\HARDWARE\\DESCRIPTION\\System',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\HARDWARE\\DESCRIPTION\\System',
    registryKey: 'HKEY_LOCAL_MACHINE\\HARDWARE\\DESCRIPTION\\System',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['registry', 'hardware', 'bios', 'cpu', 'motherboard', 'железо', 'реестр']
  },
  {
    id: 'reg-services',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Windows Services & Kernel Drivers',
    titleRu: 'Реестр: Службы и драйверы ядра (Services)',
    summaryEn: 'Underlying registry definitions for every Windows service and driver (`Start` mode, `ImagePath`, Npcap, Tcpip).',
    summaryRu: 'Низкоуровневые записи всех служб и драйверов Windows (`Start`, `ImagePath`, Npcap, Tcpip).',
    runCommand: 'HKLM\\SYSTEM\\CurrentControlSet\\Services',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services',
    registryKey: 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'services', 'drivers', 'npcap', 'службы', 'реестр']
  },
  {
    id: 'reg-startup-hklm',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Startup Apps (All Users — HKLM\\Run)',
    titleRu: 'Реестр: Автозагрузка (Все пользователи — HKLM\\Run)',
    summaryEn: 'Audit programs configured to auto-start for every user on the Windows host.',
    summaryRu: 'Аудит программ, запускаемых автоматически для всех пользователей компьютера.',
    runCommand: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
    launchKind: 'regkey',
    target: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
    registryKey: 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
    supportsAdmin: true,
    recommendedAdmin: true,
    tags: ['registry', 'startup', 'autorun', 'security', 'автозагрузка', 'реестр']
  },
  {
    id: 'reg-startup-hkcu',
    category: 'registry',
    layer: 'registry',
    inWinX: false,
    titleEn: 'Registry: Startup Apps (Current User — HKCU\\Run)',
    titleRu: 'Реестр: Автозагрузка (Текущий пользователь — HKCU\\Run)',
    summaryEn: 'Audit and clean up auto-start entries belonging to the current Windows user profile.',
    summaryRu: 'Аудит и очистка элементов автозагрузки текущего профиля пользователя Windows.',
    runCommand: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    launchKind: 'regkey',
    target: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    registryKey: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    supportsAdmin: true,
    recommendedAdmin: false,
    tags: ['registry', 'startup', 'autorun', 'user', 'автозагрузка', 'реестр']
  }
];

export interface WindowsToolsFilter {
  query?: string;
  category?: 'ALL' | WindowsToolCategory;
  layer?: 'ALL' | WindowsToolLayer;
  onlyWinX?: boolean;
  onlyFavorites?: boolean;
  onlyAdmin?: boolean;
}

export function filterWindowsTools(
  items: readonly WindowsToolItem[],
  filter: WindowsToolsFilter
): WindowsToolItem[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  return items.filter((item) => {
    if (filter.category && filter.category !== 'ALL' && item.category !== filter.category) {
      return false;
    }
    if (filter.layer && filter.layer !== 'ALL') {
      if (filter.layer === 'winx') {
        if (!item.inWinX && item.layer !== 'winx') return false;
      } else if (item.layer !== filter.layer) {
        return false;
      }
    }
    if (filter.onlyWinX && !item.inWinX) return false;
    if (filter.onlyFavorites && !item.isFavorite) return false;
    if (filter.onlyAdmin && !item.recommendedAdmin) return false;
    if (!q) return true;

    const hay = [
      item.titleEn,
      item.titleRu,
      item.summaryEn,
      item.summaryRu,
      item.runCommand,
      item.registryKey ?? '',
      item.layer,
      item.category,
      ...item.tags
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Splits a simple CLI argument string (supporting double-quoted segments) into
 * an argv array for `Start-Process` / `spawn(..., { shell: false })`.
 */
export function splitArgsSafely(rawArgs: string): string[] {
  const trimmed = rawArgs.trim();
  if (!trimmed) return [];
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && /\s/.test(ch)) {
      if (current.length > 0) {
        result.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (current.length > 0) result.push(current);
  return result;
}
