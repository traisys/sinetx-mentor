import type {
  ArchitectureLayerMeta,
  WindowsArchNode,
  WindowsExplorerViewMode
} from './windowsArchitectureTypes';

export const ARCHITECTURE_LAYERS: ArchitectureLayerMeta[] = [
  {
    id: 'user-mode',
    title: { en: 'User Mode (Ring 3)', ru: 'Пользовательский режим (User Mode / Ring 3)' },
    subtitle: {
      en: 'Isolated virtual address spaces — applications, Shell, Win32 APIs, system processes, and services',
      ru: 'Изолированные адресные пространства — приложения, оболочка, Win32 API, системные процессы и службы'
    },
    accent: 'primary'
  },
  {
    id: 'syscall-boundary',
    title: { en: 'System Call Boundary', ru: 'Граница системных вызовов (System Call Boundary)' },
    subtitle: {
      en: 'Controlled CPU privilege transition (Ring 3 ↔ Ring 0) via ntdll.dll and syscall/SYSENTER',
      ru: 'Контролируемый переход привилегий CPU (Ring 3 ↔ Ring 0) через ntdll.dll и инструкцию syscall'
    },
    accent: 'secondary'
  },
  {
    id: 'kernel-mode',
    title: { en: 'Kernel Mode (Ring 0)', ru: 'Режим ядра (Kernel Mode / Ring 0)' },
    subtitle: {
      en: 'Shared privileged memory — NT Executive, Kernel, Security, Networking Stack, Drivers & HAL',
      ru: 'Общая привилегированная память — NT Executive, ядро, безопасность, сетевой стек, драйверы и HAL'
    },
    accent: 'info'
  },
  {
    id: 'hardware',
    title: { en: 'Hardware Platform', ru: 'Аппаратная платформа (Hardware)' },
    subtitle: {
      en: 'Physical compute, memory, storage controllers, network adapters, and firmware',
      ru: 'Физический процессор, память, контроллеры накопителей, сетевые адаптеры и прошивка'
    },
    accent: 'warning'
  }
];

export const WINDOWS_ARCH_NODES: WindowsArchNode[] = [
  // =========================================================================
  // ARCHITECTURE VIEW — LEVEL 1 (WINDOWS NT OVERVIEW)
  // =========================================================================
  {
    id: 'user-apps',
    view: 'architecture',
    layer: 'user-mode',
    badge: 'Ring 3',
    title: { en: 'User Applications & Shell', ru: 'Приложения и оболочка (Shell)' },
    shortSubtitle: {
      en: 'Browsers, business apps, explorer.exe, desktop session',
      ru: 'Браузеры, рабочие программы, explorer.exe, сессия пользователя'
    },
    purpose: {
      en: 'Provides the interactive desktop environment and runs user-space software without direct hardware access.',
      ru: 'Обеспечивает графическую рабочую среду и выполнение пользовательских программ без прямого доступа к оборудованию.'
    },
    architecturalPosition: {
      en: 'Top of User Mode (Ring 3). Every file, socket, or device request must pass through Windows APIs down to the kernel.',
      ru: 'Верхний уровень User Mode (Ring 3). Любой запрос к файлу, сети или устройству проходит через системные API вниз к ядру.'
    },
    components: ['explorer.exe', 'dwm.exe', 'Application executables (.exe)', 'Session 1+ user processes'],
    fileLocations: ['C:\\Windows\\explorer.exe', 'C:\\Program Files', 'C:\\Users\\<User>\\AppData'],
    relatedNodeIds: ['win-api', 'system-processes', 'fs-users'],
    networkLinks: [
      {
        technology: 'HTTP / Sockets',
        label: { en: 'Inspect live process connections', ru: 'Посмотреть соединения процессов' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'apps-top-procs',
        title: { en: 'Top processes by memory', ru: 'Топ процессов по памяти' },
        command: 'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 12 Name, Id, @{N="MB";E={[math]::Round($_.WorkingSet64/1MB,1)}}',
        shell: 'powershell',
        explanation: {
          en: 'Lists the heaviest running user and system processes by Working Set RAM usage.',
          ru: 'Показывает наиболее ресурсоёмкие процессы по объёму физической памяти (Working Set).'
        }
      }
    ],
    troubleshooting: {
      en: 'App crashes stay isolated to their process; desktop freezes usually involve explorer.exe, DWM, or blocked I/O.',
      ru: 'Сбой обычного приложения изолирован в его процессе; зависания рабочего стола обычно связаны с explorer.exe, DWM или блокировкой ввода-вывода.'
    },
    enterpriseContext: {
      en: 'Application Support engineers trace hung user apps back to network sockets, permissions, DLL mismatches, or backend latency.',
      ru: 'В Application Support диагностика проблемных приложений часто сводится к проверке сокетов, прав доступа, версий DLL и задержек бэкенда.'
    }
  },
  {
    id: 'win-api',
    view: 'architecture',
    layer: 'user-mode',
    badge: 'Win32 / DLL',
    title: { en: 'Windows API & System Libraries', ru: 'Windows API и системные библиотеки' },
    shortSubtitle: {
      en: 'kernel32.dll, user32.dll, ws2_32.dll, ntdll.dll',
      ru: 'kernel32.dll, user32.dll, ws2_32.dll, ntdll.dll'
    },
    purpose: {
      en: 'Exposes documented programming interfaces (Win32, Winsock, CryptoAPI) so apps do not depend on internal kernel structures.',
      ru: 'Предоставляет документированные интерфейсы (Win32, Winsock, CryptoAPI), изолируя приложения от внутренних структур ядра.'
    },
    architecturalPosition: {
      en: 'User-mode DLL layer loaded into every process; translates high-level API calls into Native API stubs in ntdll.dll.',
      ru: 'Слой библиотек User Mode, загружаемых в каждый процесс; преобразует вызовы Win32 в нативные вызовы ntdll.dll.'
    },
    components: ['kernel32.dll', 'kernelbase.dll', 'user32.dll', 'advapi32.dll', 'ws2_32.dll', 'ntdll.dll'],
    fileLocations: ['C:\\Windows\\System32\\*.dll', 'C:\\Windows\\SysWOW64\\*.dll'],
    relatedNodeIds: ['user-apps', 'syscall-boundary', 'net-winsock', 'fs-system32'],
    networkLinks: [
      {
        technology: 'Winsock / HTTP',
        label: { en: 'Open HTTP & API Lab', ru: 'Открыть лабораторию HTTP и API' },
        target: 'traffic-lab:http'
      }
    ],
    practiceCommands: [
      {
        id: 'api-loaded-dlls',
        title: { en: 'Inspect loaded DLLs of PowerShell', ru: 'Загруженные DLL текущего процесса' },
        command: '(Get-Process -Id $PID).Modules | Select-Object -First 15 ModuleName, FileName',
        shell: 'powershell',
        explanation: {
          en: 'Shows core user-mode DLLs (like ntdll.dll and kernel32.dll) mapped into the process.',
          ru: 'Показывает базовые системные библиотеки (ntdll.dll, kernel32.dll и др.), загруженные в процесс.'
        }
      }
    ],
    troubleshooting: {
      en: 'Missing VC++ runtimes, 32-bit vs 64-bit DLL mismatches (System32 vs SysWOW64), or corrupted WinSxS assemblies cause startup errors.',
      ru: 'Ошибки запуска часто вызваны отсутствием библиотек, путаницей 32/64-бит (System32 vs SysWOW64) или повреждением компонентов WinSxS.'
    },
    enterpriseContext: {
      en: 'Critical for diagnosing legacy LOB apps, .NET/Win32 integrations, and TLS/Winsock client failures.',
      ru: 'Критично для разбора сбоев корпоративных приложений, проблем с TLS/Winsock и совместимости 32-битного ПО.'
    }
  },
  {
    id: 'system-processes',
    view: 'architecture',
    layer: 'user-mode',
    badge: 'Session 0',
    title: { en: 'Core System Processes', ru: 'Базовые системные процессы' },
    shortSubtitle: {
      en: 'smss.exe, csrss.exe, wininit.exe, lsass.exe',
      ru: 'smss.exe, csrss.exe, wininit.exe, lsass.exe'
    },
    purpose: {
      en: 'Bootstraps user-mode sessions, manages Windows subsystems, enforces local security policy, and starts the Service Control Manager.',
      ru: 'Инициализирует пользовательские сессии, управляет подсистемами Windows, обеспечивает аутентификацию и запускает диспетчер служб.'
    },
    architecturalPosition: {
      en: 'Privileged User-Mode processes running in Session 0; tightly coupled with the kernel and security subsystem.',
      ru: 'Привилегированные процессы User Mode в Session 0, тесно взаимодействующие с ядром и подсистемой безопасности.'
    },
    components: ['smss.exe (Session Manager)', 'csrss.exe', 'wininit.exe', 'winlogon.exe', 'lsass.exe'],
    fileLocations: ['C:\\Windows\\System32\\smss.exe', 'C:\\Windows\\System32\\lsass.exe'],
    relatedNodeIds: ['system-services', 'security-srm', 'syscall-boundary'],
    practiceCommands: [
      {
        id: 'sysproc-list',
        title: { en: 'Inspect core Session 0 processes', ru: 'Проверка базовых процессов Session 0' },
        command: 'Get-Process smss,csrss,wininit,services,lsass -ErrorAction SilentlyContinue | Select-Object Name, Id, SessionId, Handles',
        shell: 'powershell',
        explanation: {
          en: 'Verifies the core Windows user-mode infrastructure processes and their SessionId.',
          ru: 'Проверяет работу ключевых системных процессов Windows и их номер сессии (SessionId).'
        }
      }
    ],
    troubleshooting: {
      en: 'Termination of critical processes (csrss.exe, wininit.exe, lsass.exe) triggers an immediate bugcheck (BSOD) or forced reboot.',
      ru: 'Аварийное завершение критических процессов (csrss.exe, wininit.exe, lsass.exe) приводит к BSOD или принудительной перезагрузке.'
    },
    enterpriseContext: {
      en: 'Security teams closely monitor LSASS for credential access and verify process parent-child trees (e.g. wininit → services → svchost).',
      ru: 'Инженеры ИБ и системные администраторы контролируют дерево процессов (wininit → services → svchost) и защиту LSASS.'
    }
  },
  {
    id: 'system-services',
    view: 'architecture',
    layer: 'user-mode',
    hasDrilldown: true,
    badge: 'SCM · Drill-down',
    title: { en: 'System Services (SCM)', ru: 'Системные службы (SCM)' },
    shortSubtitle: {
      en: 'services.exe, svchost.exe, background daemons & dependencies',
      ru: 'services.exe, svchost.exe, фоновые службы и зависимости'
    },
    purpose: {
      en: 'Runs long-lived background capabilities (Networking, Firewall, DNS Client, Windows Update, Event Log) independently of user logons.',
      ru: 'Обеспечивает фоновую работу служб ОС (сеть, Firewall, DNS Client, Windows Update, Event Log) независимо от входа пользователя.'
    },
    architecturalPosition: {
      en: 'Managed by services.exe (Service Control Manager) in User Mode; many DLL-based services share or isolate inside svchost.exe.',
      ru: 'Управляется диспетчером services.exe в User Mode; многие службы на базе DLL выполняются внутри хост-процессов svchost.exe.'
    },
    components: ['services.exe (SCM)', 'svchost.exe', 'MpsSvc', 'BFE', 'Dnscache', 'Dhcp', 'EventLog'],
    fileLocations: ['C:\\Windows\\System32\\services.exe', 'C:\\Windows\\System32\\svchost.exe', 'HKLM\\SYSTEM\\CurrentControlSet\\Services'],
    relatedNodeIds: ['system-processes', 'security-srm', 'networking-stack', 'fs-config'],
    networkLinks: [
      {
        technology: 'Services & Tools',
        label: { en: 'Open Windows Tools Hub', ru: 'Открыть инструменты Windows' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'svc-core-net',
        title: { en: 'Check key network & security services', ru: 'Статус ключевых сетевых и защитных служб' },
        command: 'Get-Service Dnscache,Dhcp,BFE,MpsSvc,EventLog | Format-Table Name, Status, StartType, DisplayName -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Displays live status and startup type of essential Windows networking and security services.',
          ru: 'Показывает текущее состояние и тип запуска ключевых сетевых и защитных служб Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Broken service dependencies (e.g. MpsSvc failing because BFE is stopped) or wrong logon accounts are top root causes of subsystem outages.',
      ru: 'Нарушенные зависимости служб (например, MpsSvc не стартует без BFE) и ошибки учётных записей запуска — частая причина сбоев.'
    },
    enterpriseContext: {
      en: 'Daily bread of Windows admins: managing service dependencies, recovery actions, and inspecting Event IDs 7000–7045 in System Log.',
      ru: 'Ежедневная задача системного администратора: контроль зависимостей служб и анализ событий 7000–7045 в журнале System.'
    }
  },
  {
    id: 'syscall-boundary',
    view: 'architecture',
    layer: 'syscall-boundary',
    badge: 'Ring 3 ↔ Ring 0',
    title: { en: 'System Call Boundary', ru: 'Граница системных вызовов (Syscall Boundary)' },
    shortSubtitle: {
      en: 'ntdll.dll → CPU syscall instruction → KiSystemCall64 → Kernel Executive',
      ru: 'ntdll.dll → инструкция CPU syscall → KiSystemCall64 → ядро Windows'
    },
    purpose: {
      en: 'Enforces hardware-backed privilege separation so user applications can request OS services safely without corrupting kernel memory.',
      ru: 'Обеспечивает аппаратное разделение привилегий: приложения запрашивают услуги ОС безопасно, не имея прямого доступа к памяти ядра.'
    },
    architecturalPosition: {
      en: 'The strict boundary between User Mode (Ring 3) and Kernel Mode (Ring 0). Simplified conceptual layer representing CPU mode switching.',
      ru: 'Жёсткая граница между User Mode (Ring 3) и Kernel Mode (Ring 0). Упрощённый концептуальный слой переключения режима CPU.'
    },
    components: ['ntdll.dll (Nt*/Zw* stubs)', 'CPU syscall / sysret', 'KiSystemCall64', 'System Service Dispatch Table (SSDT)'],
    fileLocations: ['C:\\Windows\\System32\\ntdll.dll', 'C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['win-api', 'nt-executive', 'security-srm'],
    practiceCommands: [
      {
        id: 'syscall-ntdll-info',
        title: { en: 'Check ntdll.dll & ntoskrnl.exe versions', ru: 'Версии ntdll.dll и ntoskrnl.exe' },
        command: 'Get-Item C:\\Windows\\System32\\ntdll.dll, C:\\Windows\\System32\\ntoskrnl.exe | Select-Object Name, @{N="Version";E={$_.VersionInfo.FileVersion}}, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Compares the build versions of the user-mode syscall gateway (ntdll.dll) and kernel image (ntoskrnl.exe).',
          ru: 'Сравнивает версии пользовательского шлюза системных вызовов (ntdll.dll) и образа ядра (ntoskrnl.exe).'
        }
      }
    ],
    troubleshooting: {
      en: 'Excessive context switches or high Privileged Time (% Kernel Time) indicate chatty I/O, antivirus filter overhead, or driver bottlenecks.',
      ru: 'Высокий процент Kernel Time и частые переключения контекста указывают на избыточный ввод-вывод, нагрузку от фильтр-драйверов или проблемы драйверов.'
    },
    enterpriseContext: {
      en: 'Understanding the Ring 3/0 boundary explains why EDR/antivirus hooks, ProcMon traces, and kernel crash dumps behave the way they do.',
      ru: 'Понимание границы Ring 3/0 объясняет работу EDR/антивирусов, трассировок Process Monitor и дампов ядра (BSOD).'
    }
  },
  {
    id: 'nt-executive',
    view: 'architecture',
    layer: 'kernel-mode',
    hasDrilldown: true,
    badge: 'Ring 0 · Drill-down',
    title: { en: 'Windows NT Executive & Kernel', ru: 'Windows NT Executive и ядро' },
    shortSubtitle: {
      en: 'Process, Memory, I/O, Object, Config & Cache Managers (ntoskrnl.exe)',
      ru: 'Диспетчеры процессов, памяти, I/O, объектов, конфигурации и кэша (ntoskrnl.exe)'
    },
    purpose: {
      en: 'Coordinates all core OS resources: CPU scheduling, virtual memory, handles/objects, file I/O packets (IRPs), and registry hives.',
      ru: 'Управляет всеми базовыми ресурсами ОС: планированием потоков, виртуальной памятью, дескрипторами, пакетами I/O (IRP) и реестром.'
    },
    architecturalPosition: {
      en: 'Central core of Kernel Mode (Ring 0) inside ntoskrnl.exe. Click "Explore Subsystem" to open its internal managers.',
      ru: 'Центральное ядро Kernel Mode (Ring 0) внутри ntoskrnl.exe. Откройте подсистему (Level 2), чтобы изучить её внутренние менеджеры.'
    },
    components: ['ntoskrnl.exe', 'Process & Thread Manager', 'Memory Manager', 'I/O Manager', 'Object Manager', 'Configuration Manager', 'Cache Manager'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['syscall-boundary', 'security-srm', 'networking-stack', 'drivers-hal'],
    practiceCommands: [
      {
        id: 'exec-os-mem',
        title: { en: 'Inspect OS build & memory commit', ru: 'Сборка ОС и состояние памяти' },
        command: 'Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, @{N="FreeRAM_GB";E={[math]::Round($_.FreePhysicalMemory/1MB,2)}}, @{N="TotalRAM_GB";E={[math]::Round($_.TotalVisibleMemorySize/1MB,2)}}',
        shell: 'powershell',
        explanation: {
          en: 'Queries WMI/CIM for the active Windows NT kernel build and physical memory utilization.',
          ru: 'Получает через CIM текущую сборку ядра Windows NT и объём доступной/общей физической памяти.'
        }
      }
    ],
    troubleshooting: {
      en: 'Kernel pool leaks, high handle counts, or memory commit exhaustion manifest as sluggishness or bugchecks.',
      ru: 'Утечки пула ядра, рост числа дескрипторов или исчерпание Commit Charge вызывают замедление системы и сбои ядра.'
    },
    enterpriseContext: {
      en: 'Foundation for capacity planning, server performance tuning, and analyzing Memory/Handle leaks on Windows Server.',
      ru: 'База для планирования ресурсов, анализа утечек памяти/дескрипторов и диагностики производительности Windows Server.'
    }
  },
  {
    id: 'security-srm',
    view: 'architecture',
    layer: 'kernel-mode',
    hasDrilldown: true,
    badge: 'Security · Drill-down',
    title: { en: 'Security Architecture & Firewall', ru: 'Безопасность и Windows Firewall' },
    shortSubtitle: {
      en: 'SRM, LSASS, Access Tokens, ACL, MpsSvc → BFE → WFP',
      ru: 'SRM, LSASS, токены доступа, ACL, MpsSvc → BFE → WFP'
    },
    purpose: {
      en: 'Enforces authentication, object access control (ACL/Tokens), and network traffic filtering across User and Kernel Mode.',
      ru: 'Обеспечивает аутентификацию, проверку прав доступа (ACL/токены) и фильтрацию сетевого трафика на уровнях User и Kernel Mode.'
    },
    architecturalPosition: {
      en: 'Spans both Kernel Mode (Security Reference Monitor, WFP) and User Mode (LSASS, MpsSvc, BFE). Open Level 2 to explore its blocks.',
      ru: 'Охватывает Kernel Mode (SRM, WFP) и User Mode (LSASS, MpsSvc, BFE). Откройте Level 2, чтобы перейти к компонентам, включая Windows Firewall.'
    },
    components: ['Security Reference Monitor (SRM)', 'lsass.exe', 'MpsSvc (Windows Defender Firewall)', 'BFE (Base Filtering Engine)', 'WFP (Windows Filtering Platform)'],
    fileLocations: ['C:\\Windows\\System32\\lsass.exe', 'C:\\Windows\\System32\\mpssvc.dll', 'C:\\Windows\\System32\\drivers\\fwpkclnt.sys'],
    relatedNodeIds: ['system-processes', 'system-services', 'networking-stack', 'nt-executive'],
    networkLinks: [
      {
        technology: 'Firewall / Security Audit',
        label: { en: 'Open LAN & Security Hub', ru: 'Открыть LAN и безопасность' },
        target: 'lan-security:security'
      },
      {
        technology: 'Live Connections',
        label: { en: 'Inspect active TCP/UDP sockets', ru: 'Проверить активные порты' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'sec-fw-status',
        title: { en: 'Check Firewall services & profiles', ru: 'Проверить службы и профили Firewall' },
        command: 'Get-Service MpsSvc,BFE | Format-Table Name,Status,StartType; Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction',
        shell: 'powershell',
        explanation: {
          en: 'Read-only check of Windows Defender Firewall service, Base Filtering Engine, and active firewall profiles.',
          ru: 'Безопасная проверка состояния служб MpsSvc и BFE, а также активных профилей брандмауэра Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Blocked application traffic often stems from mismatched Network Profile (Public vs Private), missing inbound rules, or stopped BFE.',
      ru: 'Блокировка трафика приложений часто вызвана неверным сетевым профилем (Public вместо Private), правилами Firewall или остановкой BFE.'
    },
    enterpriseContext: {
      en: 'Directly maps to Active Directory Kerberos/NTLM auth, GPO Firewall policies, and Zero-Trust endpoint hardening.',
      ru: 'Прямая связь с Active Directory (Kerberos/NTLM), групповыми политиками брандмауэра и корпоративной защитой рабочих станций.'
    }
  },
  {
    id: 'networking-stack',
    view: 'architecture',
    layer: 'kernel-mode',
    hasDrilldown: true,
    badge: 'Network · Drill-down',
    title: { en: 'Windows Networking Stack', ru: 'Сетевой стек Windows' },
    shortSubtitle: {
      en: 'Winsock → AFD.sys → tcpip.sys → WFP → NDIS → NIC',
      ru: 'Winsock → AFD.sys → tcpip.sys → WFP → NDIS → сетевой адаптер'
    },
    purpose: {
      en: 'Implements TCP/IP, UDP, routing, DNS/DHCP resolution, and packet handoff between user sockets and physical network adapters.',
      ru: 'Реализует TCP/IP, UDP, маршрутизацию, разрешение DNS/DHCP и передачу пакетов между сокетами приложений и сетевыми адаптерами.'
    },
    architecturalPosition: {
      en: 'Bridges User-Mode Winsock APIs down through kernel protocol drivers (AFD.sys, tcpip.sys, NDIS) to hardware NIC drivers.',
      ru: 'Соединяет пользовательский API Winsock через драйверы ядра (AFD.sys, tcpip.sys, NDIS) с драйверами сетевых карт.'
    },
    components: ['ws2_32.dll', 'afd.sys', 'tcpip.sys', 'ndis.sys', 'Dnscache', 'Dhcp'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\tcpip.sys', 'C:\\Windows\\System32\\drivers\\afd.sys', 'C:\\Windows\\System32\\drivers\\ndis.sys'],
    relatedNodeIds: ['win-api', 'security-srm', 'drivers-hal', 'hardware-layer'],
    networkLinks: [
      {
        technology: 'TCP/IP & Interfaces',
        label: { en: 'Open Network Live', ru: 'Открыть Сеть Live' },
        target: 'network-live:overview'
      },
      {
        technology: 'Packet Capture',
        label: { en: 'Open Packet Analyzer', ru: 'Открыть анализатор пакетов' },
        target: 'traffic-lab:packets'
      }
    ],
    practiceCommands: [
      {
        id: 'net-adapters-routes',
        title: { en: 'Inspect active adapters & IP config', ru: 'Сетевые адаптеры и IP-адреса' },
        command: 'Get-NetAdapter | Select-Object Name, Status, LinkSpeed, InterfaceDescription; Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.IPAddress -ne "127.0.0.1"} | Select-Object InterfaceAlias, IPAddress, PrefixLength',
        shell: 'powershell',
        explanation: {
          en: 'Lists network adapters, link speeds, and assigned IPv4 addresses on this computer.',
          ru: 'Показывает сетевые адаптеры, скорость линка и назначенные IPv4-адреса на этом ПК.'
        }
      }
    ],
    troubleshooting: {
      en: 'Isolate layer by layer: NIC link (L1/L2) → IP/Gateway/ARP (L3) → Port/Firewall (L4) → DNS/TLS/App (L7).',
      ru: 'Локализуйте сбои послойно: линк адаптера (L1/L2) → IP/шлюз/ARP (L3) → порт/Firewall (L4) → DNS/TLS/приложение (L7).'
    },
    enterpriseContext: {
      en: 'Core bridge between Windows administration and network engineering — essential for diagnosing VPN, VLAN, DNS, and firewall issues.',
      ru: 'Главный мост между администрированием Windows и сетями: основа диагностики VPN, VLAN, DNS и межсетевых экранов.'
    }
  },
  {
    id: 'drivers-hal',
    view: 'architecture',
    layer: 'kernel-mode',
    badge: 'Drivers / HAL',
    title: { en: 'Device Drivers, PnP & HAL', ru: 'Драйверы устройств, PnP и HAL' },
    shortSubtitle: {
      en: 'Kernel drivers (.sys), Plug and Play, Hardware Abstraction Layer (hal.dll)',
      ru: 'Драйверы ядра (.sys), Plug and Play, слой абстракции оборудования (hal.dll)'
    },
    purpose: {
      en: 'Translates generic kernel I/O requests into vendor-specific hardware commands and abstracts motherboard/CPU platform differences.',
      ru: 'Преобразует универсальные запросы ввода-вывода ядра в команды конкретного оборудования и скрывает различия материнских плат.'
    },
    architecturalPosition: {
      en: 'Lowest tier of Kernel Mode (Ring 0), sitting directly above physical controllers and devices.',
      ru: 'Нижний уровень Kernel Mode (Ring 0), взаимодействующий напрямую с физическими контроллерами и устройствами.'
    },
    components: ['Kernel-Mode Drivers (.sys)', 'WDF / WDM', 'PnP Manager', 'Power Manager', 'hal.dll'],
    fileLocations: ['C:\\Windows\\System32\\drivers', 'C:\\Windows\\System32\\DriverStore\\FileRepository'],
    relatedNodeIds: ['nt-executive', 'networking-stack', 'hardware-layer', 'fs-drivers'],
    networkLinks: [
      {
        technology: 'Device Manager',
        label: { en: 'Open Windows Tools Hub', ru: 'Открыть инструменты Windows' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'drv-running',
        title: { en: 'List running kernel drivers (sample)', ru: 'Загруженные драйверы ядра (пример)' },
        command: 'Get-CimInstance Win32_SystemDriver | Where-Object {$_.State -eq "Running"} | Select-Object -First 15 Name, DisplayName, StartMode',
        shell: 'powershell',
        explanation: {
          en: 'Queries running Windows kernel drivers using modern PowerShell CIM.',
          ru: 'Показывает работающие драйверы ядра через современный Get-CimInstance.'
        }
      }
    ],
    troubleshooting: {
      en: 'Buggy third-party kernel drivers are the #1 cause of Blue Screens (BSOD), sleep/wake failures, and NIC packet drops.',
      ru: 'Ошибки сторонних драйверов ядра — главная причина BSOD, сбоев сна/пробуждения и потерь пакетов на сетевых картах.'
    },
    enterpriseContext: {
      en: 'Managing signed driver baselines, NIC offloading bugs, and storage controller firmware across corporate fleets and servers.',
      ru: 'Контроль подписанных драйверов, проблем с NIC offloading и прошивок контроллеров на парке рабочих станций и серверах.'
    }
  },
  {
    id: 'hardware-layer',
    view: 'architecture',
    layer: 'hardware',
    badge: 'Physical',
    title: { en: 'Hardware: CPU, RAM, Storage & NIC', ru: 'Оборудование: CPU, RAM, диски и NIC' },
    shortSubtitle: {
      en: 'Motherboard, UEFI/BIOS, CPU rings, RAM, NVMe/SATA, Network Adapters',
      ru: 'Материнская плата, UEFI/BIOS, кольца CPU, RAM, NVMe/SATA, сетевые карты'
    },
    purpose: {
      en: 'Provides physical execution cores, memory cells, persistent storage, and electrical/optical network transmission.',
      ru: 'Обеспечивает физические вычисления, оперативную память, долговременное хранение данных и передачу сигналов по сети.'
    },
    architecturalPosition: {
      en: 'Foundation beneath HAL and drivers. Switch to "Physical & Storage" view above to inspect the disk/partition/volume chain.',
      ru: 'Фундамент под HAL и драйверами. Переключитесь на вид «Физика и диски» сверху, чтобы изучить цепочку диск → раздел → том.'
    },
    components: ['UEFI / BIOS', 'CPU (Privilege Rings + MMU)', 'RAM (DDR)', 'NVMe / AHCI Storage', 'PCIe Network Adapter (NIC)'],
    fileLocations: ['Firmware (UEFI NVRAM)', 'PCIe / ACPI Bus'],
    relatedNodeIds: ['drivers-hal', 'networking-stack', 'phys-disk'],
    practiceCommands: [
      {
        id: 'hw-cpu-board',
        title: { en: 'Inspect CPU & Motherboard via CIM', ru: 'Процессор и материнская плата (CIM)' },
        command: 'Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors; Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer, Product',
        shell: 'powershell',
        explanation: {
          en: 'Reads real CPU core count and motherboard model directly from Windows CIM.',
          ru: 'Считывает модель процессора, количество ядер и модель материнской платы через CIM.'
        }
      }
    ],
    troubleshooting: {
      en: 'Hardware faults appear as WHEA-Logger events, SMART disk warnings, ECC/memory errors, or physical link flaps.',
      ru: 'Аппаратные сбои проявляются в событиях WHEA-Logger, предупреждениях SMART, ошибках памяти или пропадании линка NIC.'
    },
    enterpriseContext: {
      en: 'Essential when managing physical workstations and servers (like Dell PowerEdge R420): BIOS/UEFI, RAID/HBA, and NIC teaming.',
      ru: 'Ключевая база для обслуживания рабочих станций и серверов (включая Dell PowerEdge): UEFI, RAID/HBA и сетевые адаптеры.'
    }
  },

  // =========================================================================
  // LEVEL 2 DRILL-DOWN: SECURITY ARCHITECTURE (`parentId: 'security-srm'`)
  // =========================================================================
  {
    id: 'sec-firewall',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'security-srm',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'Windows Firewall (MpsSvc → BFE → WFP)', ru: 'Windows Firewall (MpsSvc → BFE → WFP)' },
    shortSubtitle: {
      en: 'Management UI → MpsSvc → Base Filtering Engine → WFP → TCP/IP Stack → NIC',
      ru: 'Управление → MpsSvc → Base Filtering Engine → WFP → стек TCP/IP → NIC'
    },
    purpose: {
      en: 'Filters inbound and outbound network traffic by rules, applications, ports, and network profiles (Domain / Private / Public).',
      ru: 'Фильтрует входящий и исходящий сетевой трафик по правилам, приложениям, портам и сетевым профилям (Domain / Private / Public).'
    },
    architecturalPosition: {
      en: 'Spans User Mode (Firewall UI, MpsSvc, BFE) and Kernel Mode (Windows Filtering Platform hooks inside tcpip.sys). Click Level 3 to inspect the full 6-block functional chain & live host check.',
      ru: 'Соединяет User Mode (интерфейс управления, MpsSvc, BFE) и Kernel Mode (фильтры WFP внутри стека TCP/IP). Откройте Уровень 3 для схемы из 6 блоков и живой проверки на вашем ПК.'
    },
    components: ['wf.msc (Management)', 'MpsSvc (Windows Defender Firewall)', 'BFE (Base Filtering Engine)', 'WFP (fwpkclnt.sys / tcpip.sys)'],
    fileLocations: ['C:\\Windows\\System32\\mpssvc.dll', 'C:\\Windows\\System32\\bfe.dll', 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy'],
    relatedNodeIds: ['sec-lsass', 'sec-event-audit', 'networking-stack'],
    networkLinks: [
      {
        technology: 'Firewall / Security',
        label: { en: 'Open LAN & Security Hub', ru: 'Открыть LAN и безопасность' },
        target: 'lan-security:security'
      },
      {
        technology: 'TCP Connections',
        label: { en: 'Inspect live TCP connections', ru: 'Живые TCP-соединения' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'fw-l2-services',
        title: { en: 'Inspect MpsSvc & BFE + Profiles', ru: 'Проверить MpsSvc, BFE и профили' },
        command: 'Get-Service MpsSvc,BFE | Format-Table Name,Status,StartType; Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction',
        shell: 'powershell',
        explanation: {
          en: 'Checks whether both core Firewall services are running and shows default inbound/outbound actions per profile.',
          ru: 'Проверяет работу обеих базовых служб брандмауэра и политику по умолчанию для каждого сетевого профиля.'
        }
      },
      {
        id: 'fw-l2-rules',
        title: { en: 'List enabled inbound allow rules (top 15)', ru: 'Активные входящие разрешающие правила (топ 15)' },
        command: 'Get-NetFirewallRule -Direction Inbound -Enabled True -Action Allow | Select-Object -First 15 DisplayName, Profile',
        shell: 'powershell',
        explanation: {
          en: 'Lists active inbound allow rules currently enforced by Windows Defender Firewall.',
          ru: 'Выводит активные входящие правила, разрешающие подключения в брандмауэре Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Always verify: (1) MpsSvc & BFE running, (2) active network category (Public blocks most inbound services), (3) conflicting GPO/block rules.',
      ru: 'Проверяйте по порядку: (1) работают ли MpsSvc и BFE, (2) какой сетевой профиль активен (Public блокирует входящие), (3) нет ли запрещающих правил или GPO.'
    },
    enterpriseContext: {
      en: 'Separating Management UI from MpsSvc/BFE/WFP is crucial when third-party firewalls or EDR agents register their own WFP callouts.',
      ru: 'Понимание разницы между интерфейсом, MpsSvc, BFE и WFP критично при конфликтах со сторонними антивирусами/EDR, которые тоже используют WFP.'
    }
  },
  {
    id: 'sec-lsass',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'security-srm',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'LSASS, SID & Access Tokens', ru: 'LSASS, SID и токены доступа' },
    shortSubtitle: {
      en: 'Local Security Authority, Kerberos/NTLM authentication, logon sessions',
      ru: 'Подсистема аутентификации, Kerberos/NTLM, сессии входа'
    },
    purpose: {
      en: 'Authenticates users (local SAM or Active Directory Kerberos/NTLM) and issues Access Tokens containing SIDs and privileges.',
      ru: 'Выполняет аутентификацию пользователей (локальный SAM или Active Directory Kerberos/NTLM) и выдаёт Access Token с SID и привилегиями.'
    },
    architecturalPosition: {
      en: 'User-mode protected process (lsass.exe) communicating with Kernel Security Reference Monitor (SRM) via ALPC.',
      ru: 'Защищённый процесс User Mode (lsass.exe), взаимодействующий с ядерным SRM по каналу ALPC.'
    },
    components: ['lsass.exe', 'SAM / Kerberos / NTLM providers', 'SID (Security Identifier)', 'Access Token'],
    fileLocations: ['C:\\Windows\\System32\\lsass.exe', 'C:\\Windows\\System32\\config\\SAM'],
    relatedNodeIds: ['sec-uac-acl', 'sec-event-audit', 'system-processes'],
    practiceCommands: [
      {
        id: 'sec-whoami',
        title: { en: 'Inspect current user SID, groups & privileges', ru: 'Текущий SID, группы и привилегии' },
        command: 'whoami /user; whoami /groups | Select-Object -First 15',
        shell: 'powershell',
        explanation: {
          en: 'Displays the Security Identifier (SID) and group memberships inside your current Access Token.',
          ru: 'Показывает ваш SID и список групп безопасности внутри текущего Access Token.'
        }
      }
    ],
    troubleshooting: {
      en: 'Domain logon failures usually involve DNS/SRVC records, time skew (Kerberos > 5 min), or broken machine trust channels.',
      ru: 'Сбои входа в домен чаще всего связаны с DNS, рассинхронизацией времени (Kerberos > 5 мин) или нарушением доверия рабочей станции.'
    },
    enterpriseContext: {
      en: 'Core mechanism behind Active Directory SSO, service accounts, and least-privilege administration.',
      ru: 'Фундамент Active Directory, единого входа (SSO), сервисных учётных записей и модели минимальных привилегий.'
    }
  },
  {
    id: 'sec-uac-acl',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'security-srm',
    badge: 'SRM / ACL',
    title: { en: 'SRM, ACLs & UAC Split-Token', ru: 'SRM, списки ACL и UAC' },
    shortSubtitle: {
      en: 'Object permission checks, DACL, Mandatory Integrity Control, elevation',
      ru: 'Проверка прав на объекты, DACL, уровни целостности и повышение прав'
    },
    purpose: {
      en: 'Decides whether a process token is allowed to read, write, or execute a file, registry key, service, or kernel object.',
      ru: 'Решает, имеет ли процесс право читать, изменять или запускать файл, ветку реестра, службу или объект ядра.'
    },
    architecturalPosition: {
      en: 'Enforced in Kernel Mode by the Security Reference Monitor (SRM) on every object open request.',
      ru: 'Выполняется в Kernel Mode модулем Security Reference Monitor (SRM) при каждом открытии объекта.'
    },
    components: ['Security Reference Monitor', 'Security Descriptor (DACL/SACL)', 'UAC Split Token (Medium vs High Integrity)'],
    fileLocations: ['ntoskrnl.exe (SRM)', 'NTFS ACL metadata', 'Registry key ACLs'],
    relatedNodeIds: ['sec-lsass', 'sec-firewall', 'nt-executive'],
    practiceCommands: [
      {
        id: 'sec-acl-sample',
        title: { en: 'Inspect ACL of C:\\Windows\\System32', ru: 'Проверить ACL папки System32' },
        command: '(Get-Acl C:\\Windows\\System32).Access | Select-Object -First 10 IdentityReference, FileSystemRights, AccessControlType',
        shell: 'powershell',
        explanation: {
          en: 'Shows real Access Control Entries (ACEs) protecting the Windows System32 directory.',
          ru: 'Показывает реальные записи контроля доступа (ACE), защищающие каталог System32.'
        }
      }
    ],
    troubleshooting: {
      en: '"Access Denied" errors stem from missing DACL permission, Medium Integrity token (not elevated), or TrustedInstaller ownership.',
      ru: 'Ошибки «Отказано в доступе» вызваны отсутствием прав в DACL, невысоким уровнем целостности (без UAC) или владельцем TrustedInstaller.'
    },
    enterpriseContext: {
      en: 'Critical for NTFS file server permissions, service hardening, and diagnosing why a script works interactively but fails as a service.',
      ru: 'Критично для настройки прав NTFS на файловых серверах и разбора ситуаций, когда скрипт работает вручную, но падает в службе.'
    }
  },
  {
    id: 'sec-event-audit',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'security-srm',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'Security Event Log & Auditing', ru: 'Журнал безопасности и аудит' },
    shortSubtitle: {
      en: 'EventLog service, ETW, Security & Firewall Audit Event IDs',
      ru: 'Служба EventLog, ETW, события входа и фильтрации пакетов'
    },
    purpose: {
      en: 'Records security-relevant system events (logons, privilege use, service installs, firewall drops) for investigation and compliance.',
      ru: 'Фиксирует события безопасности (входы, повышение прав, установку служб, блокировки Firewall) для расследования и аудита.'
    },
    architecturalPosition: {
      en: 'User-mode EventLog service receiving structured traces from Kernel ETW providers and LSASS/SRM.',
      ru: 'Служба EventLog в User Mode, принимающая события от провайдеров ядра ETW, LSASS и SRM.'
    },
    components: ['EventLog (wevtsvc.dll)', 'ETW (Event Tracing for Windows)', 'Security.evtx', 'System.evtx'],
    fileLocations: ['C:\\Windows\\System32\\winevt\\Logs'],
    relatedNodeIds: ['sec-firewall', 'sec-lsass', 'system-services'],
    practiceCommands: [
      {
        id: 'sec-recent-sys-events',
        title: { en: 'Recent System Warning/Error events', ru: 'Последние предупреждения/ошибки System' },
        command: 'Get-WinEvent -FilterHashtable @{LogName="System"; Level=1,2,3} -MaxEvents 10 | Select-Object TimeCreated, Id, ProviderName, @{N="Msg";E={$_.Message.Split("`n")[0]}}',
        shell: 'powershell',
        explanation: {
          en: 'Reads the 10 most recent Critical/Error/Warning events from the System event log (read-only).',
          ru: 'Считывает 10 последних критических ошибок и предупреждений из журнала System.'
        }
      }
    ],
    troubleshooting: {
      en: 'Always correlate timestamps across System, Application, and Firewall logs rather than guessing root causes.',
      ru: 'Всегда сопоставляйте временные метки в журналах System, Application и Firewall вместо догадок.'
    },
    enterpriseContext: {
      en: 'Event Logs & ETW feed SIEM systems (Splunk, Sentinel, Wazuh) across corporate networks.',
      ru: 'Журналы событий и ETW — основной источник телеметрии для корпоративных SIEM-систем.'
    }
  },

  // =========================================================================
  // LEVEL 3 PILOT VERTICAL SLICE: WINDOWS FIREWALL (`parentId: 'sec-firewall'`)
  // Section 9 functional dependency chain:
  // Management -> MpsSvc -> BFE -> WFP -> TCP/IP Stack -> Network Adapter
  // =========================================================================
  {
    id: 'fw-mgmt',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-firewall',
    badge: '1 · Management UI',
    title: { en: 'Windows Security / Firewall Management', ru: 'Управление Firewall (wf.msc / NetSecurity)' },
    shortSubtitle: {
      en: 'Control interface only — configures profiles & rules, does NOT filter packets itself',
      ru: 'Только интерфейс управления — задаёт профили и правила, но сам пакеты не фильтрует'
    },
    purpose: {
      en: 'Provides administrative interfaces (`wf.msc`, Windows Security app, `NetSecurity` PowerShell cmdlets, Group Policy) to author and inspect firewall policy.',
      ru: 'Предоставляет интерфейсы управления (`wf.msc`, Безопасность Windows, командлеты PowerShell `NetSecurity`, GPO) для создания и просмотра правил.'
    },
    architecturalPosition: {
      en: 'Top User-Mode management tier. Sends rule/profile changes via RPC/COM to `MpsSvc` — closing `wf.msc` has zero effect on active packet filtering.',
      ru: 'Верхний уровень управления в User Mode. Передаёт изменения правил и профилей в службу `MpsSvc` — закрытие `wf.msc` никак не влияет на работу фильтрации.'
    },
    components: ['wf.msc (Windows Defender Firewall with Advanced Security)', 'NetSecurity PowerShell module', 'netsh advfirewall', 'Group Policy (GPO)'],
    fileLocations: [
      'C:\\Windows\\System32\\wf.msc',
      'HKLM\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy',
      'HKLM\\SOFTWARE\\Policies\\Microsoft\\WindowsFirewall'
    ],
    relatedNodeIds: ['fw-mpssvc', 'exec-cfg'],
    networkLinks: [
      {
        technology: 'wf.msc & Tools',
        label: { en: 'Launch wf.msc via Windows Tools', ru: 'Запустить wf.msc через Windows Tools' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'fw-mgmt-profiles',
        title: { en: 'Inspect Firewall profiles (Domain/Private/Public)', ru: 'Профили Firewall (Domain/Private/Public)' },
        command: 'Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction, LogBlocked',
        shell: 'powershell',
        explanation: {
          en: 'Reads the configured state and default inbound/outbound actions for all three Windows Firewall profiles.',
          ru: 'Показывает статус и действия по умолчанию (входящие/исходящие) для всех трёх профилей брандмауэра.'
        }
      },
      {
        id: 'fw-mgmt-netcat',
        title: { en: 'Check active Network Profile category per interface', ru: 'Какой сетевой профиль активен на интерфейсах' },
        command: 'Get-NetConnectionProfile | Select-Object InterfaceAlias, Name, NetworkCategory, IPv4Connectivity',
        shell: 'powershell',
        explanation: {
          en: 'Shows whether each active adapter is currently classified as Public, Private, or DomainAuthenticated.',
          ru: 'Показывает, к какому профилю (Public, Private или Domain) сейчас отнесён каждый активный сетевой интерфейс.'
        }
      }
    ],
    troubleshooting: {
      en: 'If rules appear greyed out in `wf.msc`, they are enforced by Group Policy (`HKLM\\SOFTWARE\\Policies\\Microsoft\\WindowsFirewall`) or MDM.',
      ru: 'Если настройки в `wf.msc` недоступны для редактирования, значит ими управляют групповые политики (GPO) или MDM.'
    },
    enterpriseContext: {
      en: 'Sysadmins standardize firewall rules via AD GPO / Intune rather than clicking manually on individual workstations.',
      ru: 'Системные администраторы централизованно раскатывают правила через GPO/Intune, а не настраивают каждую станцию вручную.'
    }
  },
  {
    id: 'fw-mpssvc',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-firewall',
    badge: '2 · Firewall Service',
    title: { en: 'Windows Defender Firewall Service (MpsSvc)', ru: 'Служба брандмауэра Windows (MpsSvc)' },
    shortSubtitle: {
      en: 'User-mode service (mpssvc.dll in svchost.exe) translating rules into BFE filters',
      ru: 'Служба User Mode (mpssvc.dll в svchost.exe), переводящая правила в фильтры BFE'
    },
    purpose: {
      en: 'Reads Firewall policy from Registry/GPO, reacts to network profile changes (NLA), and registers the corresponding filters with Base Filtering Engine (`BFE`).',
      ru: 'Читает политики брандмауэра из реестра/GPO, отслеживает смену сетевого профиля и регистрирует соответствующие фильтры в `BFE`.'
    },
    architecturalPosition: {
      en: 'User-Mode service hosted in `svchost.exe` (`LocalServiceNoNetworkFirewall`). Strictly depends on `BFE` — if `BFE` is stopped, `MpsSvc` cannot start.',
      ru: 'Служба User Mode внутри `svchost.exe`. Жёстко зависит от `BFE`: если `BFE` остановлена, `MpsSvc` не сможет запуститься.'
    },
    components: ['MpsSvc service', 'mpssvc.dll', 'svchost.exe', 'NLA (Network Location Awareness) integration'],
    fileLocations: [
      'C:\\Windows\\System32\\mpssvc.dll',
      'HKLM\\SYSTEM\\CurrentControlSet\\Services\\mpssvc'
    ],
    relatedNodeIds: ['fw-mgmt', 'fw-bfe', 'system-services'],
    practiceCommands: [
      {
        id: 'fw-mpssvc-deps',
        title: { en: 'Check MpsSvc status & service dependencies', ru: 'Статус и зависимости службы MpsSvc' },
        command: 'Get-Service MpsSvc | Select-Object Name, Status, StartType, @{N="DependsOn";E={$_.ServicesDependedOn.Name -join ", "}}',
        shell: 'powershell',
        explanation: {
          en: 'Verifies that MpsSvc is running and shows its explicit dependency on BFE.',
          ru: 'Проверяет статус MpsSvc и наглядно показывает её зависимость от службы BFE.'
        }
      },
      {
        id: 'fw-mpssvc-rules',
        title: { en: 'List enabled inbound rules (sample)', ru: 'Активные входящие правила (пример)' },
        command: 'Get-NetFirewallRule -Direction Inbound -Enabled True | Select-Object -First 15 DisplayName, Action, Profile',
        shell: 'powershell',
        explanation: {
          en: 'Lists the active inbound rules currently managed by MpsSvc.',
          ru: 'Показывает активные входящие правила, которыми управляет служба MpsSvc.'
        }
      }
    ],
    troubleshooting: {
      en: 'Disabling `MpsSvc` directly breaks modern UWP/Store networking and IPsec policies; to pause filtering temporarily, disable the profile via Management instead.',
      ru: 'Отключение самой службы `MpsSvc` ломает работу сетевых компонентов и IPsec; для временного отключения фильтрации отключают профиль, а не службу.'
    },
    enterpriseContext: {
      en: 'Event Log `Microsoft-Windows-Windows Firewall With Advanced Security/Firewall` records every rule addition/modification (Event IDs 2004, 2005, 2006).',
      ru: 'Журнал `Windows Firewall With Advanced Security` фиксирует все изменения правил (Event ID 2004, 2005, 2006) — полезно при аудите.'
    }
  },
  {
    id: 'fw-bfe',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-firewall',
    badge: '3 · Filter Broker',
    title: { en: 'Base Filtering Engine (BFE)', ru: 'Служба базовой фильтрации (BFE)' },
    shortSubtitle: {
      en: 'Central policy broker (bfe.dll) coordinating MpsSvc, IPsec, VPN & third-party EDR/AV',
      ru: 'Центральный брокер фильтров (bfe.dll) для MpsSvc, IPsec, VPN и сторонних EDR/антивирусов'
    },
    purpose: {
      en: 'Manages the unified WFP filter policy store in User Mode and arbitrates filter priorities between Windows Firewall, IPsec, and third-party security products.',
      ru: 'Управляет единым хранилищем политик WFP в User Mode и согласует приоритеты фильтров между Windows Firewall, IPsec и сторонними EDR/антивирусами.'
    },
    architecturalPosition: {
      en: 'User-Mode service (`bfe.dll` in `svchost.exe`) sitting between `MpsSvc` / third-party agents and the Kernel-Mode WFP engine.',
      ru: 'Служба User Mode (`bfe.dll` в `svchost.exe`), связывающая `MpsSvc` и сторонние защитные агенты с ядерным движком WFP.'
    },
    components: ['BFE service', 'bfe.dll', 'WFP Policy Store', 'Arbitration / Sublayers'],
    fileLocations: [
      'C:\\Windows\\System32\\bfe.dll',
      'HKLM\\SYSTEM\\CurrentControlSet\\Services\\BFE'
    ],
    relatedNodeIds: ['fw-mpssvc', 'fw-wfp', 'system-services'],
    practiceCommands: [
      {
        id: 'fw-bfe-dependents',
        title: { en: 'Check BFE & services depending on it', ru: 'Статус BFE и зависимые от неё службы' },
        command: 'Get-Service BFE | Select-Object Name, Status, StartType, @{N="DependentServices";E={$_.DependentServices.Name -join ", "}}',
        shell: 'powershell',
        explanation: {
          en: 'Shows live BFE status and every Windows service (such as MpsSvc, IKEEXT, PolicyAgent) that relies on BFE.',
          ru: 'Показывает статус BFE и все системные службы (MpsSvc, IKEEXT и др.), которые зависят от неё.'
        }
      }
    ],
    troubleshooting: {
      en: 'If `BFE` fails to start (often after malware tampering or broken AV uninstall), Windows Firewall, IPsec, and many VPN clients fail simultaneously.',
      ru: 'Если `BFE` не запускается (часто после некорректного удаления антивируса), одновременно перестают работать Firewall, IPsec и часть VPN-клиентов.'
    },
    enterpriseContext: {
      en: 'Understanding `BFE` explains why a third-party EDR/firewall can still block packets even when Windows Defender Firewall looks "Off" in the GUI.',
      ru: 'Понимание `BFE` объясняет, почему сторонний антивирус/EDR может блокировать трафик, даже когда сам Windows Firewall в интерфейсе выключен.'
    }
  },
  {
    id: 'fw-wfp',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-firewall',
    badge: '4 · Kernel Engine',
    title: { en: 'Windows Filtering Platform (WFP)', ru: 'Платформа фильтрации Windows (WFP)' },
    shortSubtitle: {
      en: 'Kernel-mode packet inspection & allow/block enforcement engine (ALE, Transport, Network)',
      ru: 'Ядерный движок инспекции и разрешения/блокировки трафика (уровни ALE, Transport, Network)'
    },
    purpose: {
      en: 'Evaluates compiled filter rules at kernel speed across multiple layers (Application Layer Enforcement / ALE, Transport, Network) to permit, block, or redirect traffic.',
      ru: 'Выполняет реальную проверку правил в ядре на разных уровнях (ALE, транспортный, сетевой) и принимает решение: пропустить или заблокировать пакет.'
    },
    architecturalPosition: {
      en: 'Kernel-Mode enforcement framework integrated directly into `tcpip.sys` and `fwpkclnt.sys` — this is where filtering actually happens.',
      ru: 'Ядерная платформа фильтрации, встроенная в `tcpip.sys` и `fwpkclnt.sys` — именно здесь реально происходит блокировка или пропуск трафика.'
    },
    components: ['WFP Filter Engine', 'ALE (Application Layer Enforcement)', 'fwpkclnt.sys', 'WFP Callout Drivers'],
    fileLocations: [
      'C:\\Windows\\System32\\drivers\\fwpkclnt.sys',
      'C:\\Windows\\System32\\drivers\\wfplwfs.sys',
      'C:\\Windows\\System32\\drivers\\tcpip.sys'
    ],
    relatedNodeIds: ['fw-bfe', 'fw-tcpip', 'sec-event-audit'],
    networkLinks: [
      {
        technology: 'Active Connections',
        label: { en: 'Inspect live TCP/UDP sockets', ru: 'Посмотреть активные соединения' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'fw-wfp-drivers',
        title: { en: 'Verify WFP kernel drivers status', ru: 'Проверить драйверы ядра WFP' },
        command: 'Get-CimInstance Win32_SystemDriver | Where-Object {$_.Name -match "wfplwfs|tcpip|mpsdrv"} | Select-Object Name, State, StartMode, PathName | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Checks the running state of core kernel drivers backing WFP and Windows Firewall.',
          ru: 'Проверяет статус ядерных драйверов, обеспечивающих работу WFP и брандмауэра.'
        }
      }
    ],
    troubleshooting: {
      en: 'When Security Auditing for Filtering Platform Packet Drop is enabled, WFP logs Event ID `5157` (Blocked) and `5156` (Allowed) with exact Process ID, IP, and Port.',
      ru: 'При включённом аудите WFP в журнале Security появляются события `5157` (заблокировано) и `5156` (разрешено) с точным PID, IP и портом.'
    },
    enterpriseContext: {
      en: 'Because WFP operates at ALE (process-aware) AND Network layers, Windows can filter by exact `.exe` path and Service SID, not just IP/port.',
      ru: 'Благодаря уровню ALE, WFP умеет фильтровать трафик не только по IP и портам, но и по конкретному пути `.exe` и SID службы.'
    }
  },
  {
    id: 'fw-tcpip',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-firewall',
    badge: '5 · TCP/IP & NDIS',
    title: { en: 'TCP/IP Stack & Network Drivers', ru: 'Стек TCP/IP и сетевые драйверы' },
    shortSubtitle: {
      en: 'tcpip.sys & ndis.sys — hosts WFP hooks, routes packets & hands frames to NIC',
      ru: 'tcpip.sys и ndis.sys — содержат точки WFP, маршрутизируют пакеты и передают их NIC'
    },
    purpose: {
      en: 'Processes IPv4/IPv6 headers, TCP/UDP state, and routing tables while invoking WFP callout hooks before handing frames down through NDIS.',
      ru: 'Обрабатывает заголовки IPv4/IPv6, состояния TCP/UDP и маршрутизацию, вызывая фильтры WFP перед передачей кадров через NDIS.'
    },
    architecturalPosition: {
      en: 'Kernel-Mode networking stack (`tcpip.sys` → `ndis.sys`). Also where Npcap taps packets for Mentorium Packet Analyzer.',
      ru: 'Ядерный сетевой стек (`tcpip.sys` → `ndis.sys`). На уровне NDIS также подключается фильтр Npcap для анализатора пакетов Mentorium.'
    },
    components: ['tcpip.sys', 'ndis.sys', 'Npcap LWF (npcap.sys)', 'TCP/UDP Socket Table'],
    fileLocations: [
      'C:\\Windows\\System32\\drivers\\tcpip.sys',
      'C:\\Windows\\System32\\drivers\\ndis.sys'
    ],
    relatedNodeIds: ['fw-wfp', 'fw-nic', 'net-tcpip'],
    networkLinks: [
      {
        technology: 'Packet Capture',
        label: { en: 'Open Packet Analyzer', ru: 'Открыть анализатор пакетов' },
        target: 'traffic-lab:packets'
      },
      {
        technology: 'TCP Sockets',
        label: { en: 'Open Connections Monitor', ru: 'Открыть монитор соединений' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'fw-tcpip-conns',
        title: { en: 'Inspect active TCP connections (Established/Listen)', ru: 'Активные TCP-соединения (Established/Listen)' },
        command: 'Get-NetTCPConnection | Where-Object {$_.State -in "Established","Listen"} | Select-Object -First 15 State, LocalAddress, LocalPort, RemoteAddress, RemotePort, OwningProcess | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Correlates live TCP sockets in tcpip.sys with owning process IDs.',
          ru: 'Показывает живые TCP-соединения в tcpip.sys с привязкой к PID процесса.'
        }
      }
    ],
    troubleshooting: {
      en: 'If a packet appears in Npcap/Wireshark (NDIS level) on inbound, yet the app never receives it, check WFP/Firewall drops between NDIS and socket delivery.',
      ru: 'Если входящий пакет виден в Packet Analyzer (уровень NDIS), но не доходит до приложения — вероятно, его отбросил WFP/Firewall.'
    },
    enterpriseContext: {
      en: 'Comparing Wireshark captures (NDIS) against `Get-NetTCPConnection` and Firewall logs cleanly isolates OS firewall drops from upstream network drops.',
      ru: 'Сравнение захвата пакетов (NDIS) с `Get-NetTCPConnection` и логами Firewall позволяет точно отличить блокировку на ПК от блокировки в сети.'
    }
  },
  {
    id: 'fw-nic',
    view: 'architecture',
    layer: 'hardware',
    parentId: 'sec-firewall',
    badge: '6 · Hardware NIC',
    title: { en: 'Network Adapter (NIC)', ru: 'Сетевой адаптер (NIC)' },
    shortSubtitle: {
      en: 'Physical Ethernet / Wi-Fi interface transmitting & receiving L2 frames on the wire',
      ru: 'Физический Ethernet/Wi-Fi интерфейс, передающий и принимающий L2-кадры в сеть'
    },
    purpose: {
      en: 'Converts digital Ethernet/Wi-Fi frames from NDIS miniport drivers into electrical/optical/radio signals on the physical LAN.',
      ru: 'Преобразует кадры Ethernet/Wi-Fi от минипорт-драйвера NDIS в физические сигналы в кабеле или радиоэфире.'
    },
    architecturalPosition: {
      en: 'Hardware boundary at the bottom of the stack; each interface can have its own Network Profile (Public / Private / Domain) applied by Windows.',
      ru: 'Аппаратная граница внизу стека; каждому активному интерфейсу Windows назначает собственный сетевой профиль (Public / Private / Domain).'
    },
    components: ['Ethernet / Wi-Fi NIC', 'NIC Miniport Driver (.sys)', 'MAC Address & Link Speed'],
    fileLocations: ['PCIe / USB Network Controller', 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces'],
    relatedNodeIds: ['fw-tcpip', 'hardware-layer', 'net-ndis'],
    networkLinks: [
      {
        technology: 'Live Interfaces',
        label: { en: 'Open Network Live Overview', ru: 'Открыть обзор интерфейсов' },
        target: 'network-live:overview'
      }
    ],
    practiceCommands: [
      {
        id: 'fw-nic-adapters',
        title: { en: 'Inspect active Network Adapters', ru: 'Активные сетевые адаптеры' },
        command: 'Get-NetAdapter | Select-Object Name, InterfaceDescription, Status, MacAddress, LinkSpeed | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Lists physical and virtual network adapters, MAC addresses, and link speeds.',
          ru: 'Показывает физические и виртуальные сетевые адаптеры, MAC-адреса и скорость линка.'
        }
      }
    ],
    troubleshooting: {
      en: 'Multi-NIC hosts (e.g. Ethernet + Wi-Fi + VPN) may apply different Firewall profiles per adapter — always check which interface carries the route.',
      ru: 'На ПК с несколькими интерфейсами (Ethernet + Wi-Fi + VPN) у разных адаптеров могут быть разные профили Firewall.'
    },
    enterpriseContext: {
      en: 'On servers and corporate laptops, VPN virtual NICs often switch traffic into a Domain or Private profile with separate firewall rules.',
      ru: 'На корпоративных ноутбуках и серверах виртуальный адаптер VPN часто получает отдельный профиль и набор правил Firewall.'
    }
  },

  // =========================================================================
  // LEVEL 2/3 DEEP-DIVE: SYSTEM SERVICES & SVCHOST (`parentId: 'system-services'`)
  // =========================================================================
  {
    id: 'svc-wininit',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'system-services',
    badge: '1 · Bootstrap',
    title: { en: 'wininit.exe (Session 0 Bootstrap)', ru: 'wininit.exe (Запуск Session 0)' },
    shortSubtitle: {
      en: 'Starts services.exe (SCM), lsass.exe & lsm.exe in isolated Session 0 at boot',
      ru: 'Запускает services.exe (SCM), lsass.exe и lsm.exe в изолированной Session 0 при старте'
    },
    purpose: {
      en: 'Initializes the non-interactive Session 0 environment where all Windows services and security authorities run safely separated from user desktops.',
      ru: 'Инициализирует неинтерактивную Session 0, в которой все службы Windows и подсистема безопасности изолированы от рабочего стола.'
    },
    architecturalPosition: {
      en: 'Step 1 of the Service startup chain: launched by `smss.exe` early during Windows boot.',
      ru: 'Шаг 1 цепочки запуска служб: стартует от `smss.exe` на раннем этапе загрузки Windows.'
    },
    components: ['wininit.exe', 'Session 0 Isolation'],
    fileLocations: ['C:\\Windows\\System32\\wininit.exe'],
    relatedNodeIds: ['svc-scm', 'system-processes'],
    practiceCommands: [
      {
        id: 'svc-wininit-proc',
        title: { en: 'Verify wininit.exe & services.exe in Session 0', ru: 'Проверить wininit.exe и services.exe в Session 0' },
        command: 'Get-Process wininit,services,lsass -ErrorAction SilentlyContinue | Select-Object Name, Id, SessionId, StartTime',
        shell: 'powershell',
        explanation: {
          en: 'Confirms core Session 0 infrastructure processes and their boot start times.',
          ru: 'Подтверждает работу базовых процессов Session 0 и время их запуска.'
        }
      }
    ],
    troubleshooting: {
      en: 'Session 0 Isolation prevents services from displaying interactive GUI popups on the user desktop.',
      ru: 'Из-за изоляции Session 0 службы не могут показывать обычные окна на рабочем столе пользователя.'
    },
    enterpriseContext: {
      en: 'Verifying that `services.exe` has `wininit.exe` as its parent is a standard threat-hunting check.',
      ru: 'Проверка, что родителем `services.exe` является `wininit.exe` — базовое правило контроля целостности системы.'
    }
  },
  {
    id: 'svc-scm',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'system-services',
    badge: '2 · Manager',
    title: { en: 'Service Control Manager (services.exe)', ru: 'Диспетчер служб (SCM / services.exe)' },
    shortSubtitle: {
      en: 'Reads service definitions, resolves dependency order, starts/stops & monitors services',
      ru: 'Читает конфиг служб, выстраивает порядок зависимостей, запускает и контролирует службы'
    },
    purpose: {
      en: 'Maintains the live service database, enforces startup types (Auto / Delayed / Manual / Disabled), and executes failure recovery actions.',
      ru: 'Ведёт базу состояния служб, соблюдает типы запуска (Auto / Delayed / Manual / Disabled) и применяет действия восстановления при сбоях.'
    },
    architecturalPosition: {
      en: 'Step 2 of the Service chain: central RPC broker behind `services.msc`, `sc.exe`, and PowerShell `Get-Service`.',
      ru: 'Шаг 2 цепочки служб: центральный диспетчер, к которому обращаются `services.msc`, `sc.exe` и `Get-Service`.'
    },
    components: ['services.exe', 'SCM Database', 'services.msc', 'sc.exe'],
    fileLocations: ['C:\\Windows\\System32\\services.exe', 'C:\\Windows\\System32\\services.msc'],
    relatedNodeIds: ['svc-wininit', 'svc-registry', 'svc-svchost'],
    networkLinks: [
      {
        technology: 'services.msc',
        label: { en: 'Launch Services in Windows Tools', ru: 'Открыть Службы в Windows Tools' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'svc-auto-stopped',
        title: { en: 'Find Automatic services currently Stopped', ru: 'Авто-службы, которые сейчас остановлены' },
        command: 'Get-CimInstance Win32_Service | Where-Object {$_.StartMode -eq "Auto" -and $_.State -ne "Running"} | Select-Object Name, DisplayName, State, StartMode | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Highlights Automatic services that are not running (some Delayed/Trigger-Start services stop normally when idle).',
          ru: 'Показывает службы с типом Auto, которые сейчас не запущены (часть Trigger-служб останавливается штатно).'
        }
      }
    ],
    troubleshooting: {
      en: 'A service that takes >30 seconds to report RUNNING to SCM is terminated with Error 1053 (Event ID 7009).',
      ru: 'Если служба не отвечает SCM за 30 секунд при старте, она принудительно завершается с ошибкой 1053 (Event ID 7009).'
    },
    enterpriseContext: {
      en: 'Every Windows Server role (IIS, SQL, DNS, DHCP, AD DS) is orchestrated through SCM.',
      ru: 'Все серверные роли Windows Server (IIS, SQL, DNS, DHCP, AD DS) управляются через SCM.'
    }
  },
  {
    id: 'svc-registry',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'system-services',
    badge: '3 · Config Store',
    title: { en: 'Services Registry Tree', ru: 'Реестр служб (CurrentControlSet\\Services)' },
    shortSubtitle: {
      en: 'Stores ImagePath, ServiceDll, Start type, Account (ObjectName) & DependOnService',
      ru: 'Хранит ImagePath, ServiceDll, тип запуска, учётную запись и список зависимостей'
    },
    purpose: {
      en: 'Persists the exact configuration of every Windows service and kernel driver across reboots.',
      ru: 'Хранит точную конфигурацию каждой службы и драйвера ядра Windows между перезагрузками.'
    },
    architecturalPosition: {
      en: 'Step 3 of the Service chain: lives in `HKLM\\SYSTEM\\CurrentControlSet\\Services` backed by `System32\\config\\SYSTEM`.',
      ru: 'Шаг 3 цепочки служб: хранится в `HKLM\\SYSTEM\\CurrentControlSet\\Services` (файл `System32\\config\\SYSTEM`).'
    },
    components: ['ImagePath', 'Parameters\\ServiceDll', 'Start (0=Boot, 2=Auto, 3=Manual, 4=Disabled)', 'DependOnService'],
    fileLocations: ['HKLM\\SYSTEM\\CurrentControlSet\\Services', 'C:\\Windows\\System32\\config\\SYSTEM'],
    relatedNodeIds: ['svc-scm', 'svc-svchost', 'exec-cfg', 'fs-config'],
    practiceCommands: [
      {
        id: 'svc-reg-inspect',
        title: { en: 'Inspect Dnscache service key in Registry', ru: 'Прочитать ветку службы Dnscache в реестре' },
        command: 'Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Dnscache" | Select-Object DisplayName, ImagePath, Start, ObjectName, DependOnService',
        shell: 'powershell',
        explanation: {
          en: 'Shows how a svchost-hosted service defines its ImagePath, startup value, account, and dependencies in the Registry.',
          ru: 'Показывает, как служба внутри svchost задаёт ImagePath, тип запуска, учётную запись и зависимости в реестре.'
        }
      }
    ],
    troubleshooting: {
      en: 'Corrupted `DependOnService` or wrong `Start` values are directly visible here (and inspectable via Regedit quick-jumps).',
      ru: 'Неверные значения `Start` или сломанные зависимости `DependOnService` сразу видны в этой ветке реестра.'
    },
    enterpriseContext: {
      en: 'Security audits scan `Services` keys for unquoted ImagePath entries or unauthorized persistence.',
      ru: 'Аудит безопасности проверяет эту ветку на предмет скрытого автозапуска и незащищённых путей ImagePath.'
    }
  },
  {
    id: 'svc-svchost',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'system-services',
    badge: '4 · Host Process',
    title: { en: 'svchost.exe (Shared & Split Service Hosts)', ru: 'svchost.exe (Хост-процессы служб)' },
    shortSubtitle: {
      en: 'Generic host container running DLL-based services; Windows 10/11 splits them on >3.5 GB RAM',
      ru: 'Контейнер для DLL-служб; в Windows 10/11 при RAM > 3.5 ГБ большинство служб изолированы'
    },
    purpose: {
      en: 'Hosts DLL-implemented Windows services cleanly; modern Windows isolates individual services into separate `svchost.exe` processes so one crash does not take down neighbors.',
      ru: 'Запускает службы, реализованные как DLL; современная Windows разделяет их по отдельным `svchost.exe`, чтобы сбой одной службы не ронял соседние.'
    },
    architecturalPosition: {
      en: 'Step 4 of the Service chain: child processes of `services.exe` loaded with `-k <ServiceGroup>`.',
      ru: 'Шаг 4 цепочки служб: дочерние процессы `services.exe`, запускаемые с параметром `-k <ГруппаСлужб>`.'
    },
    components: ['svchost.exe', 'ServiceDll', 'LocalService / NetworkService / LocalSystem accounts'],
    fileLocations: ['C:\\Windows\\System32\\svchost.exe'],
    relatedNodeIds: ['svc-scm', 'svc-registry', 'svc-events'],
    practiceCommands: [
      {
        id: 'svc-svchost-map',
        title: { en: 'Map top svchost.exe PIDs to hosted services', ru: 'Какие службы работают внутри svchost.exe' },
        command: 'Get-CimInstance Win32_Service | Where-Object {$_.State -eq "Running" -and $_.PathName -like "*svchost*"} | Select-Object -First 15 ProcessId, Name, DisplayName | Sort-Object ProcessId | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Reveals which exact Windows service(s) run inside each `svchost.exe` PID.',
          ru: 'Показывает, какие именно службы Windows выполняются внутри каждого PID `svchost.exe`.'
        }
      }
    ],
    troubleshooting: {
      en: 'Never blindly kill `svchost.exe` — always map its PID to the specific service name first (e.g. `wuauserv`, `SysMain`, `EventLog`).',
      ru: 'Никогда не завершайте `svchost.exe` вслепую — сначала узнайте по PID, какая именно служба внутри него нагружает CPU/RAM.'
    },
    enterpriseContext: {
      en: 'Mapping a noisy `svchost.exe` to its exact service is a classic helpdesk/sysadmin diagnostic reflex.',
      ru: 'Мгновенное определение службы за нагруженным `svchost.exe` — базовый навык системного администратора.'
    }
  },
  {
    id: 'svc-events',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'system-services',
    badge: '5 · Diagnostics',
    title: { en: 'Dependencies, Recovery & Event Log', ru: 'Зависимости, восстановление и Event Log' },
    shortSubtitle: {
      en: 'System Event Log IDs 7000, 7001, 7009, 7031, 7034, 7045 track every service failure',
      ru: 'События System Log (7000, 7001, 7009, 7031, 7034, 7045) фиксируют каждый сбой служб'
    },
    purpose: {
      en: 'Provides the authoritative audit trail whenever a service fails to start, crashes unexpectedly, or is newly installed.',
      ru: 'Даёт точный журнал расследования при отказе запуска, неожиданном падении или установке новой службы.'
    },
    architecturalPosition: {
      en: 'Step 5 of the Service chain: `Service Control Manager` provider writing into `System.evtx`.',
      ru: 'Шаг 5 цепочки служб: источник `Service Control Manager` в системном журнале `System.evtx`.'
    },
    components: ['Event ID 7000/7001 (Start/Dependency error)', 'Event ID 7031/7034 (Unexpected crash)', 'Event ID 7045 (New service installed)'],
    fileLocations: ['C:\\Windows\\System32\\winevt\\Logs\\System.evtx'],
    relatedNodeIds: ['svc-svchost', 'sec-event-audit'],
    practiceCommands: [
      {
        id: 'svc-scm-events',
        title: { en: 'Recent Service Control Manager errors/warnings', ru: 'Последние события Service Control Manager' },
        command: 'Get-WinEvent -FilterHashtable @{LogName="System"; ProviderName="Service Control Manager"; Level=1,2,3} -MaxEvents 10 -ErrorAction SilentlyContinue | Select-Object TimeCreated, Id, @{N="Msg";E={$_.Message.Split("`n")[0]}}',
        shell: 'powershell',
        explanation: {
          en: 'Reads the latest 10 Service Control Manager error or warning events from the System log.',
          ru: 'Считывает 10 последних ошибок и предупреждений от Service Control Manager из журнала System.'
        }
      }
    ],
    troubleshooting: {
      en: 'Check Event ID 7001 (dependency failed) before blaming the top-level service — e.g. MpsSvc failing because BFE did not start.',
      ru: 'Всегда проверяйте Event ID 7001 (сбой зависимости) до того, как чинить верхнюю службу.'
    },
    enterpriseContext: {
      en: 'Event ID 7045 (new service installed) is one of the highest-priority alerts in corporate SOC monitoring.',
      ru: 'Событие 7045 (установка новой службы) — один из ключевых алертов в корпоративном мониторинге ИБ.'
    }
  },

  // =========================================================================
  // LEVEL 2/3 DEEP-DIVE: BOOT & RECOVERY (`parentId: 'phys-firmware'`)
  // =========================================================================
  {
    id: 'boot-uefi',
    view: 'physical',
    layer: 'hardware',
    parentId: 'phys-firmware',
    badge: '1 · Power-On',
    title: { en: '1. UEFI / BIOS & POST', ru: '1. UEFI / BIOS и POST' },
    shortSubtitle: {
      en: 'Hardware self-test, Secure Boot key check, reads UEFI NVRAM boot entry',
      ru: 'Самопроверка железа POST, проверка Secure Boot, чтение загрузочной записи NVRAM'
    },
    purpose: {
      en: 'Brings CPU, RAM, and storage controllers online, validates Secure Boot signatures, and locates the EFI System Partition.',
      ru: 'Инициализирует CPU, RAM и контроллеры дисков, проверяет подписи Secure Boot и находит раздел EFI.'
    },
    architecturalPosition: {
      en: 'Step 1 of the Windows Boot Chain (Pre-OS firmware stage).',
      ru: 'Шаг 1 цепочки загрузки Windows (этап прошивки до старта ОС).'
    },
    components: ['UEFI Firmware', 'POST', 'Secure Boot (PK/KEK/DB)', 'UEFI Boot Order NVRAM'],
    fileLocations: ['Motherboard UEFI Flash / NVRAM'],
    relatedNodeIds: ['boot-esp', 'phys-firmware'],
    practiceCommands: [
      {
        id: 'boot-uefi-check',
        title: { en: 'Check BIOS/UEFI info & Firmware type', ru: 'Проверить прошивку и режим UEFI' },
        command: 'Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion; Confirm-SecureBootUEFI -ErrorAction SilentlyContinue',
        shell: 'powershell',
        explanation: {
          en: 'Displays firmware version and tests whether UEFI Secure Boot is enabled.',
          ru: 'Показывает версию прошивки и проверяет, включён ли UEFI Secure Boot.'
        }
      }
    ],
    troubleshooting: {
      en: 'If firmware says "No Bootable Device", check NVMe/AHCI detection in UEFI and verify the Windows Boot Manager NVRAM entry.',
      ru: 'При ошибке «No Bootable Device» проверьте видимость диска в UEFI и наличие записи Windows Boot Manager.'
    },
    enterpriseContext: {
      en: 'Corporate fleets lock UEFI with admin passwords and enforce Secure Boot + TPM 2.0 for BitLocker.',
      ru: 'В корпоративных сетях UEFI защищают паролем и включают Secure Boot + TPM 2.0 для BitLocker.'
    }
  },
  {
    id: 'boot-esp',
    view: 'physical',
    layer: 'storage-chain',
    parentId: 'phys-firmware',
    badge: '2 · GPT / ESP',
    title: { en: '2. GPT & EFI System Partition (ESP)', ru: '2. Таблица GPT и раздел EFI (ESP)' },
    shortSubtitle: {
      en: 'Hidden 100–260 MB FAT32 partition storing bootmgfw.efi & BCD store',
      ru: 'Скрытый FAT32-раздел (100–260 МБ), хранящий загрузчик bootmgfw.efi и базу BCD'
    },
    purpose: {
      en: 'Provides a standardized FAT32 filesystem that UEFI firmware can read directly before NTFS drivers exist.',
      ru: 'Даёт стандартную файловую систему FAT32, которую прошивка UEFI умеет читать ещё до загрузки драйвера NTFS.'
    },
    architecturalPosition: {
      en: 'Step 2 of the Windows Boot Chain: bridges motherboard firmware to the Windows Boot Manager.',
      ru: 'Шаг 2 цепочки загрузки: связывает прошивку материнской платы с загрузчиком Windows Boot Manager.'
    },
    components: ['GPT Partition Table', 'EFI System Partition (FAT32)', 'EFI\\Microsoft\\Boot\\bootmgfw.efi'],
    fileLocations: ['EFI\\Microsoft\\Boot\\bootmgfw.efi', 'EFI\\Microsoft\\Boot\\BCD'],
    relatedNodeIds: ['boot-uefi', 'boot-bootmgr', 'phys-partitions'],
    practiceCommands: [
      {
        id: 'boot-esp-part',
        title: { en: 'Locate System (EFI) & Recovery partitions', ru: 'Найти системный (EFI) и Recovery разделы' },
        command: 'Get-Partition | Where-Object {$_.Type -in "System","Recovery","Reserved"} | Select-Object DiskNumber, PartitionNumber, Type, @{N="SizeMB";E={[math]::Round($_.Size/1MB,0)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Lists hidden System (EFI), Reserved (MSR), and Recovery partitions across attached disks.',
          ru: 'Показывает скрытые разделы System (EFI), Reserved (MSR) и Recovery на дисках.'
        }
      }
    ],
    troubleshooting: {
      en: 'Deleting or corrupting the small FAT32 EFI partition stops boot immediately even though `C:\\Windows` is untouched.',
      ru: 'Повреждение небольшого FAT32-раздела EFI блокирует загрузку даже при полностью целом диске `C:\\`.'
    },
    enterpriseContext: {
      en: 'Explains why cloning only `C:\\` without the EFI partition produces an unbootable disk until `bcdboot` rebuilds it.',
      ru: 'Объясняет, почему клонирование только `C:\\` без раздела EFI не загружается без восстановления через `bcdboot`.'
    }
  },
  {
    id: 'boot-bootmgr',
    view: 'physical',
    layer: 'storage-chain',
    parentId: 'phys-firmware',
    badge: '3 · Boot Manager',
    title: { en: '3. Windows Boot Manager & BCD', ru: '3. Windows Boot Manager и BCD' },
    shortSubtitle: {
      en: 'bootmgfw.efi reads Boot Configuration Data (BCD) to pick OS volume & boot options',
      ru: 'bootmgfw.efi читает базу BCD, выбирает том с ОС и параметры загрузки'
    },
    purpose: {
      en: 'Displays multi-boot menus if present, checks hibernation resume (`winresume.efi`), or launches `winload.efi` on the target Windows volume.',
      ru: 'Показывает меню выбора ОС, проверяет выход из гибернации/Fast Startup или запускает `winload.efi` на системном томе.'
    },
    architecturalPosition: {
      en: 'Step 3 of the Windows Boot Chain: reads the binary registry-format BCD store.',
      ru: 'Шаг 3 цепочки загрузки: читает конфигурационную базу BCD (по формату это куст реестра).'
    },
    components: ['bootmgfw.efi', 'BCD (Boot Configuration Data)', 'winresume.efi (Fast Startup / Hibernate)'],
    fileLocations: ['EFI\\Microsoft\\Boot\\bootmgfw.efi', 'EFI\\Microsoft\\Boot\\BCD'],
    relatedNodeIds: ['boot-esp', 'boot-winload', 'boot-winre'],
    practiceCommands: [
      {
        id: 'boot-lastboot',
        title: { en: 'Check Last Boot Time & Uptime', ru: 'Время последней полной загрузки и Uptime' },
        command: '$os = Get-CimInstance Win32_OperatingSystem; [PSCustomObject]@{ LastBoot = $os.LastBootUpTime; UptimeHours = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours, 1) }',
        shell: 'powershell',
        explanation: {
          en: 'Shows when the Windows kernel actually booted — high uptime after "Shut down" reveals Fast Startup (hiberfil.sys).',
          ru: 'Показывает реальное время старта ядра — большой Uptime после «Выключения» выдаёт активный Fast Startup.'
        }
      }
    ],
    troubleshooting: {
      en: 'Corrupt BCD errors (`0xc000000f` / `0xc0000098`) are repaired from WinRE using `bcdboot C:\\Windows`.',
      ru: 'Ошибки BCD (`0xc000000f` / `0xc0000098`) восстанавливаются из WinRE командой `bcdboot C:\\Windows`.'
    },
    enterpriseContext: {
      en: 'Dual-boot labs, PXE network boot (WDS/MDT), and BitLocker PIN prompts all happen at the Boot Manager stage.',
      ru: 'Сетевая загрузка PXE и ввод PIN-кода BitLocker происходят именно на этапе Windows Boot Manager.'
    }
  },
  {
    id: 'boot-winload',
    view: 'physical',
    layer: 'storage-chain',
    parentId: 'phys-firmware',
    badge: '4 · OS Loader',
    title: { en: '4. Windows OS Loader (winload.efi)', ru: '4. Загрузчик ОС (winload.efi)' },
    shortSubtitle: {
      en: 'Loads ntoskrnl.exe, hal.dll, SYSTEM registry hive & boot-start storage drivers',
      ru: 'Загружает в память ntoskrnl.exe, hal.dll, куст реестра SYSTEM и стартовые драйверы диска'
    },
    purpose: {
      en: 'Reads the core kernel image and boot-critical `.sys` drivers (`Start = 0`) into RAM before transferring CPU control to the kernel.',
      ru: 'Загружает в память образ ядра и критичные для старта драйверы (`Start = 0`) до передачи управления ядру.'
    },
    architecturalPosition: {
      en: 'Step 4 of the Windows Boot Chain: bridges Boot Manager to `ntoskrnl.exe` inside `C:\\Windows\\System32`.',
      ru: 'Шаг 4 цепочки загрузки: связывает Boot Manager с `ntoskrnl.exe` внутри `C:\\Windows\\System32`.'
    },
    components: ['winload.efi', 'SYSTEM Registry Hive', 'Boot-Start Drivers (stornvme.sys, ntfs.sys)', 'ELAM (Early Launch Anti-Malware)'],
    fileLocations: ['C:\\Windows\\System32\\winload.efi', 'C:\\Windows\\System32\\config\\SYSTEM'],
    relatedNodeIds: ['boot-bootmgr', 'boot-kernel', 'fs-config'],
    practiceCommands: [
      {
        id: 'boot-winload-file',
        title: { en: 'Inspect winload.efi & ntoskrnl.exe on disk', ru: 'Проверить файлы winload.efi и ntoskrnl.exe' },
        command: 'Get-Item C:\\Windows\\System32\\winload.efi, C:\\Windows\\System32\\ntoskrnl.exe | Select-Object Name, @{N="KB";E={[math]::Round($_.Length/1KB,1)}}, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Verifies the real OS Loader and Kernel binaries on the system volume.',
          ru: 'Показывает реальные бинарники загрузчика ОС и ядра на системном томе.'
        }
      }
    ],
    troubleshooting: {
      en: '`INACCESSIBLE_BOOT_DEVICE` BSOD means `winload.efi` started the kernel, but the storage controller driver (AHCI/NVMe/RAID) could not mount `C:\\`.',
      ru: 'BSOD `INACCESSIBLE_BOOT_DEVICE` означает, что ядро запустилось, но драйвер контроллера (AHCI/NVMe/RAID) не смог смонтировать `C:\\`.'
    },
    enterpriseContext: {
      en: 'Missing RAID/NVMe drivers in Windows Server / Dell PowerEdge images fail right at the `winload.efi` → kernel handoff.',
      ru: 'Отсутствие драйвера RAID/HBA на серверах (например, Dell PowerEdge) проявляет себя именно на этом шаге.'
    }
  },
  {
    id: 'boot-kernel',
    view: 'physical',
    layer: 'storage-chain',
    parentId: 'phys-firmware',
    badge: '5 · Kernel Init',
    title: { en: '5. Kernel & HAL Init (ntoskrnl.exe)', ru: '5. Инициализация ядра и HAL (ntoskrnl.exe)' },
    shortSubtitle: {
      en: 'Initializes Memory/Object/I/O Managers, PnP drivers, then launches smss.exe',
      ru: 'Инициализирует менеджеры памяти/I/O/объектов, драйверы PnP и запускает smss.exe'
    },
    purpose: {
      en: 'Brings Windows Kernel Mode (Ring 0) fully online, mounts the system volume, and starts the first user-mode process (`smss.exe`).',
      ru: 'Полностью поднимает Kernel Mode (Ring 0), монтирует системный том и запускает первый пользовательский процесс (`smss.exe`).'
    },
    architecturalPosition: {
      en: 'Step 5 of the Windows Boot Chain: transitions from boot loader into live Windows NT Architecture.',
      ru: 'Шаг 5 цепочки загрузки: переход в полноценную работающую архитектуру Windows NT.'
    },
    components: ['ntoskrnl.exe', 'hal.dll', 'PnP Device Enumeration', 'smss.exe → wininit.exe / winlogon.exe'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['boot-winload', 'boot-winre', 'nt-executive'],
    practiceCommands: [
      {
        id: 'boot-kernel-info',
        title: { en: 'Inspect active Kernel & OS version', ru: 'Версия активного ядра и сборки ОС' },
        command: 'Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture, SystemDrive',
        shell: 'powershell',
        explanation: {
          en: 'Displays the running Windows NT kernel build and architecture.',
          ru: 'Показывает текущую сборку ядра Windows NT и архитектуру.'
        }
      }
    ],
    troubleshooting: {
      en: 'Early kernel crashes write minidumps to `C:\\Windows\\Minidump` (if pagefile is enabled) for root-cause driver analysis.',
      ru: 'Ранние сбои ядра сохраняют минидампы в `C:\\Windows\\Minidump` (при включённом pagefile) для анализа проблемного драйвера.'
    },
    enterpriseContext: {
      en: 'Links Physical/Boot architecture directly back into the NT Architecture Overview (`nt-executive`).',
      ru: 'Соединяет физическую загрузку напрямую с функциональной архитектурой Windows NT (`nt-executive`).'
    }
  },
  {
    id: 'boot-winre',
    view: 'physical',
    layer: 'storage-chain',
    parentId: 'phys-firmware',
    badge: '6 · Recovery',
    title: { en: '6. WinRE (Windows Recovery Environment)', ru: '6. Среда восстановления WinRE' },
    shortSubtitle: {
      en: 'Lightweight WinPE image on the Recovery partition for offline repair & Startup Repair',
      ru: 'Автономная среда WinPE на разделе Recovery для офлайн-ремонта и восстановления загрузки'
    },
    purpose: {
      en: 'Provides an independent bootable recovery OS (`winre.wim`) with Command Prompt, System Restore, Uninstall Updates, and Startup Repair when Windows fails to boot.',
      ru: 'Обеспечивает автономную загрузочную среду (`winre.wim`) с командной строкой, откатом обновлений и ремонтом загрузки при сбое основной ОС.'
    },
    architecturalPosition: {
      en: 'Step 6 (Recovery branch): triggered automatically after consecutive failed boots or via `Shift + Restart`.',
      ru: 'Шаг 6 (ветка восстановления): запускается автоматически после серии неудачных стартов или через `Shift + Перезагрузка`.'
    },
    components: ['winre.wim', 'Recovery Partition', 'Startup Repair', 'Offline DISM / SFC / bcdboot'],
    fileLocations: ['Recovery Partition (\\Recovery\\WindowsRE\\winre.wim)'],
    relatedNodeIds: ['boot-bootmgr', 'boot-esp', 'phys-partitions'],
    practiceCommands: [
      {
        id: 'boot-winre-part',
        title: { en: 'Verify Recovery partition presence', ru: 'Проверить наличие раздела Recovery' },
        command: 'Get-Partition | Where-Object {$_.Type -eq "Recovery"} | Select-Object DiskNumber, PartitionNumber, @{N="SizeMB";E={[math]::Round($_.Size/1MB,0)}}, IsHidden | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Checks whether a dedicated Recovery partition exists on your disks (no admin required).',
          ru: 'Проверяет наличие выделенного раздела восстановления Recovery на дисках (без прав администратора).'
        }
      }
    ],
    troubleshooting: {
      en: 'Note: `reagentc /info` requires Administrator elevation, while `Get-Partition` safely verifies the Recovery partition read-only.',
      ru: 'Примечание: `reagentc /info` требует прав администратора, а `Get-Partition` позволяет безопасно проверить сам раздел без повышения прав.'
    },
    enterpriseContext: {
      en: 'WinRE + BitLocker Recovery Keys (stored in AD/Entra ID) form the standard workstation rescue workflow.',
      ru: 'WinRE и ключи восстановления BitLocker в AD/Entra — стандартный сценарий спасения рабочих станций.'
    }
  },

  // =========================================================================
  // LEVEL 3 DEEP-DIVE: SECURITY — LSASS, TOKENS & ACL/UAC (`parentId: 'sec-lsass'`)
  // =========================================================================
  {
    id: 'auth-winlogon',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-lsass',
    badge: '1 · Logon UI',
    title: { en: '1. Winlogon & Credential Providers', ru: '1. Winlogon и провайдеры входа' },
    shortSubtitle: {
      en: 'Captures password, PIN (Windows Hello), or smartcard on the Secure Desktop and passes to LSASS',
      ru: 'Принимает пароль, PIN (Windows Hello) или смарт-карту на защищённом столе и передаёт в LSASS'
    },
    purpose: {
      en: 'Manages interactive sign-in, screen lock, Ctrl+Alt+Del Secure Attention Sequence, and hands credentials to `lsass.exe` for verification.',
      ru: 'Управляет интерактивным входом, блокировкой экрана, защищённой комбинацией Ctrl+Alt+Del и передаёт учётные данные в `lsass.exe`.'
    },
    architecturalPosition: {
      en: 'Step 1 of Windows Authentication: runs in the interactive user session before `explorer.exe` starts.',
      ru: 'Шаг 1 аутентификации Windows: работает в пользовательской сессии ещё до запуска `explorer.exe`.'
    },
    components: ['winlogon.exe', 'LogonUI.exe', 'Credential Providers (Password / Windows Hello / FIDO2)'],
    fileLocations: ['C:\\Windows\\System32\\winlogon.exe', 'C:\\Windows\\System32\\LogonUI.exe'],
    relatedNodeIds: ['auth-lsass', 'system-processes'],
    practiceCommands: [
      {
        id: 'auth-logon-proc',
        title: { en: 'Inspect winlogon & lsass processes', ru: 'Проверить процессы winlogon и lsass' },
        command: 'Get-Process winlogon,lsass -ErrorAction SilentlyContinue | Select-Object Name, Id, SessionId, StartTime | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Verifies that `lsass.exe` runs in Session 0 while `winlogon.exe` runs in your active interactive session.',
          ru: 'Показывает, что `lsass.exe` работает в Session 0, а `winlogon.exe` — в активной интерактивной сессии.'
        }
      }
    ],
    troubleshooting: {
      en: 'If Windows hangs at "Welcome", check user profile loading (`NTUSER.DAT`), domain controller reachability, or logon scripts.',
      ru: 'Зависание на экране «Добро пожаловать» обычно связано с загрузкой профиля (`NTUSER.DAT`), недоступностью контроллера домена или скриптами входа.'
    },
    enterpriseContext: {
      en: 'Windows Hello for Business and smartcards plug directly into Winlogon as modern Credential Providers.',
      ru: 'Windows Hello for Business и корпоративные смарт-карты подключаются именно как Credential Providers для Winlogon.'
    }
  },
  {
    id: 'auth-lsass',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-lsass',
    badge: '2 · Authority',
    title: { en: '2. LSASS (SAM, Kerberos & NTLM)', ru: '2. LSASS (SAM, Kerberos и NTLM)' },
    shortSubtitle: {
      en: 'Local Security Authority Subsystem verifies credentials locally (SAM) or with Active Directory (Kerberos)',
      ru: 'Подсистема безопасности проверяет учётные данные локально (SAM) или через Active Directory (Kerberos)'
    },
    purpose: {
      en: 'Validates who the user is, enforces local/domain security policies, and creates the user’s logon session and Access Token.',
      ru: 'Подтверждает личность пользователя, применяет локальные/доменные политики и создаёт сессию входа и Access Token.'
    },
    architecturalPosition: {
      en: 'Step 2 of Windows Authentication: protected User-Mode process (`lsass.exe` in Session 0) communicating with Kernel SRM.',
      ru: 'Шаг 2 аутентификации: защищённый процесс User Mode (`lsass.exe` в Session 0), связанный с ядерным SRM.'
    },
    components: ['lsass.exe', 'SAM (local accounts)', 'Kerberos SSP (AD)', 'NTLM SSP', 'Credential Guard (VBS)'],
    fileLocations: ['C:\\Windows\\System32\\lsass.exe', 'C:\\Windows\\System32\\config\\SAM'],
    relatedNodeIds: ['auth-winlogon', 'auth-token', 'fs-config'],
    practiceCommands: [
      {
        id: 'auth-domain-check',
        title: { en: 'Check Workgroup vs Active Directory Domain status', ru: 'Проверка Workgroup или домена Active Directory' },
        command: 'Get-CimInstance Win32_ComputerSystem | Select-Object Name, Domain, PartOfDomain, UserName | Format-List',
        shell: 'powershell',
        explanation: {
          en: 'Confirms whether LSASS authenticates against local SAM (Workgroup) or an Active Directory domain.',
          ru: 'Показывает, проверяет ли LSASS вход по локальной базе SAM (Workgroup) или через домен Active Directory.'
        }
      }
    ],
    troubleshooting: {
      en: 'Kerberos failures (`KRB_AP_ERR_SKEW`) happen when PC clock drifts >5 minutes from the Domain Controller.',
      ru: 'Сбой Kerberos (`KRB_AP_ERR_SKEW`) возникает, если часы ПК расходятся с контроллером домена более чем на 5 минут.'
    },
    enterpriseContext: {
      en: 'Protecting LSASS (RunAsPPL / Credential Guard) is top priority in enterprise defense against credential dumping.',
      ru: 'Защита процесса LSASS (RunAsPPL / Credential Guard) — один из главных приоритетов корпоративной ИБ.'
    }
  },
  {
    id: 'auth-token',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-lsass',
    badge: '3 · Identity',
    title: { en: '3. Access Token (SID, Groups & Privileges)', ru: '3. Токен доступа (SID, группы и привилегии)' },
    shortSubtitle: {
      en: 'Every process inherits a security passport containing User SID, Group SIDs & Privileges',
      ru: 'Каждый процесс наследует «паспорт безопасности» с SID пользователя, группами и привилегиями'
    },
    purpose: {
      en: 'Attaches an immutable security identity to every process and thread so the Kernel can evaluate access fast without re-asking LSASS.',
      ru: 'Прикрепляет идентификатор безопасности к каждому процессу и потоку, чтобы ядро быстро проверяло права без повторных обращений к LSASS.'
    },
    architecturalPosition: {
      en: 'Step 3 of Windows Security: Kernel object created by LSASS at logon and inherited by child processes.',
      ru: 'Шаг 3 безопасности: ядерный объект, созданный LSASS при входе и наследуемый дочерними процессами.'
    },
    components: ['User SID (S-1-5-21-...)', 'Group SIDs (Administrators, Users)', 'Privileges (SeDebugPrivilege, SeBackupPrivilege)', 'Integrity Level'],
    fileLocations: ['Kernel Object Manager (Token object)'],
    relatedNodeIds: ['auth-lsass', 'auth-uac', 'auth-srm-acl'],
    practiceCommands: [
      {
        id: 'auth-whoami-all',
        title: { en: 'Inspect your live Access Token (SID, groups, privileges)', ru: 'Посмотреть свой Access Token (SID, группы, привилегии)' },
        command: 'whoami /user; whoami /priv | Select-Object -First 15',
        shell: 'powershell',
        explanation: {
          en: 'Displays your exact SID and which Windows privileges are enabled or disabled in your current token.',
          ru: 'Показывает ваш точный SID и список привилегий в текущем токене процесса.'
        }
      }
    ],
    troubleshooting: {
      en: 'Adding a user to a new group does NOT take effect in existing processes until sign-out/sign-in refreshes the Access Token.',
      ru: 'Добавление пользователя в новую группу не действует в уже открытых программах до повторного входа (обновления токена).'
    },
    enterpriseContext: {
      en: 'Explains why `whoami /groups` is the fastest way to verify AD security group membership during permission troubleshooting.',
      ru: '`whoami /groups` — самый быстрый способ проверить состав доменных групп безопасности при разборе прав доступа.'
    }
  },
  {
    id: 'auth-uac',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-lsass',
    badge: '4 · Elevation',
    title: { en: '4. UAC Split-Token & Integrity Levels', ru: '4. UAC Split-Token и уровни целостности' },
    shortSubtitle: {
      en: 'Admins run with a filtered Medium Integrity token by default; UAC prompt switches to High Integrity',
      ru: 'Администратор по умолчанию работает с ограниченным Medium-токеном; UAC переключает на High-токен'
    },
    purpose: {
      en: 'Prevents everyday apps and browsers from silently modifying `System32`, `HKLM`, or services even when the user belongs to Administrators.',
      ru: 'Не даёт обычным программам и браузерам незаметно менять `System32`, `HKLM` и службы, даже если пользователь состоит в Администраторах.'
    },
    architecturalPosition: {
      en: 'Step 4 of Windows Security: LSASS creates TWO linked tokens at admin logon — Filtered (Medium) and Elevated (High).',
      ru: 'Шаг 4 безопасности: при входе администратора LSASS создаёт ДВА связанных токена — обычный (Medium) и повышенный (High).'
    },
    components: ['Medium Integrity (Standard)', 'High Integrity (Run as Administrator)', 'AppInfo service (Consent.exe)', 'EnableLUA'],
    fileLocations: ['HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'],
    relatedNodeIds: ['auth-token', 'auth-srm-acl', 'reg-policies'],
    practiceCommands: [
      {
        id: 'auth-uac-check',
        title: { en: 'Check current Integrity Level & UAC policy', ru: 'Уровень целостности процесса и политика UAC' },
        command: 'whoami /groups | Select-String "Mandatory Label"; Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" | Select-Object EnableLUA, ConsentPromptBehaviorAdmin',
        shell: 'powershell',
        explanation: {
          en: 'Shows whether the console runs at Medium or High Mandatory Integrity Level and verifies UAC settings.',
          ru: 'Показывает, запущена ли консоль с уровнем Medium или High Integrity, и проверяет настройки UAC.'
        }
      }
    ],
    troubleshooting: {
      en: 'Note: Mentorium intentionally runs at standard Medium Integrity and never silently elevates — elevated tasks use explicit user UAC confirmation.',
      ru: 'Mentorium намеренно работает без скрытого повышения прав (Medium Integrity), используя безопасные read-only проверки.'
    },
    enterpriseContext: {
      en: 'Understanding Split-Token explains why an admin still gets "Access Denied" in a non-elevated PowerShell window.',
      ru: 'Объясняет, почему даже администратор получает «Отказано в доступе» в обычной (не повышенной) консоли PowerShell.'
    }
  },
  {
    id: 'auth-srm-acl',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-lsass',
    badge: '5 · Enforcement',
    title: { en: '5. Kernel SRM & Object ACLs (DACL/SACL)', ru: '5. Ядерный SRM и списки ACL (DACL/SACL)' },
    shortSubtitle: {
      en: 'Security Reference Monitor compares Process Token against Object Security Descriptor on every open',
      ru: 'Модуль ядра SRM сверяет токен процесса с дескриптором безопасности объекта при каждом открытии'
    },
    purpose: {
      en: 'Performs the final, unbypassable allow/deny decision for files, folders, registry keys, processes, and services in Ring 0.',
      ru: 'Принимает окончательное решение «разрешить/запретить» в Ring 0 для файлов, папок, ключей реестра, процессов и служб.'
    },
    architecturalPosition: {
      en: 'Step 5 of Windows Security: inside `ntoskrnl.exe`; explicit `Deny` ACEs are evaluated before `Allow` ACEs.',
      ru: 'Шаг 5 безопасности: внутри `ntoskrnl.exe`; явные запреты (`Deny`) всегда проверяются раньше разрешений (`Allow`).'
    },
    components: ['Security Reference Monitor (SRM)', 'DACL (Access Control)', 'SACL (Audit Logging)', 'Owner (e.g. TrustedInstaller)'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['auth-token', 'auth-uac', 'sec-event-audit'],
    practiceCommands: [
      {
        id: 'auth-acl-win',
        title: { en: 'Inspect Owner & DACL on C:\\Windows', ru: 'Владелец и права DACL на C:\\Windows' },
        command: '$acl = Get-Acl C:\\Windows; Write-Output ("Owner=" + $acl.Owner); $acl.Access | Select-Object -First 8 IdentityReference, FileSystemRights, AccessControlType | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Reveals `NT SERVICE\\TrustedInstaller` ownership and the real DACL protecting `C:\\Windows`.',
          ru: 'Показывает владельца `TrustedInstaller` и реальный список прав DACL, защищающий `C:\\Windows`.'
        }
      }
    ],
    troubleshooting: {
      en: 'Check **Effective Access** (Token groups + Explicit Deny + Owner) when diagnosing mysterious file/folder permission blocks.',
      ru: 'При загадочных отказах доступа проверяйте итоговые права: состав групп токена + явные правила `Deny` + владельца объекта.'
    },
    enterpriseContext: {
      en: 'Basis of least-privilege NTFS design and Security Auditing (SACL) on enterprise Windows file servers.',
      ru: 'Основа проектирования прав NTFS по принципу минимальных привилегий и аудита доступа (SACL) на файловых серверах.'
    }
  },

  // =========================================================================
  // LEVEL 3 DEEP-DIVE: EVENT LOGGING & ETW (`parentId: 'sec-event-audit'`)
  // =========================================================================
  {
    id: 'ev-providers',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-event-audit',
    badge: '1 · Providers & ETW',
    title: { en: '1. Event Providers & Kernel ETW', ru: '1. Провайдеры событий и Kernel ETW' },
    shortSubtitle: {
      en: 'Kernel drivers, services & apps emit structured events via Event Tracing for Windows (ETW)',
      ru: 'Драйверы ядра, службы и приложения публикуют структурированные события через механизм ETW'
    },
    purpose: {
      en: 'Provides a high-speed, low-overhead tracing bus built into the Windows kernel that powers both Event Logs and deep performance diagnostics.',
      ru: 'Обеспечивает высокоскоростную шину трассировки в ядре Windows, питающую журналы событий и профилирование производительности.'
    },
    architecturalPosition: {
      en: 'Step 1 of Event Logging: hundreds of registered ETW providers (`Service Control Manager`, `Tcpip`, `DNS-Client`, `Kernel-Power`, `Security-Auditing`).',
      ru: 'Шаг 1 журналирования: сотни провайдеров ETW (`Service Control Manager`, `Tcpip`, `DNS-Client`, `Kernel-Power`, `Security-Auditing`).'
    },
    components: ['ETW (Event Tracing for Windows)', 'Kernel & User Providers', 'Structured XML Event Payloads'],
    fileLocations: ['ntoskrnl.exe (ETW)', 'Registered manifests in HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WINEVT'],
    relatedNodeIds: ['ev-service', 'nt-executive'],
    practiceCommands: [
      {
        id: 'ev-providers-sample',
        title: { en: 'List sample network & firewall ETW providers', ru: 'Примеры провайдеров ETW (сеть и Firewall)' },
        command: 'Get-WinEvent -ListProvider "*Firewall*","*DNS*","*Tcpip*" -ErrorAction SilentlyContinue | Select-Object -First 12 Name',
        shell: 'powershell',
        explanation: {
          en: 'Lists registered Windows Event Log / ETW providers related to Firewall, DNS, and TCP/IP.',
          ru: 'Показывает зарегистрированные провайдеры событий Windows для Firewall, DNS и TCP/IP.'
        }
      }
    ],
    troubleshooting: {
      en: 'When troubleshooting a specific subsystem, filter by `ProviderName` rather than scrolling thousands of unrelated events.',
      ru: 'При диагностике конкретной подсистемы фильтруйте журнал по `ProviderName`, а не листайте тысячи чужих событий.'
    },
    enterpriseContext: {
      en: 'Modern EDR agents and Sysmon subscribe directly to ETW streams for real-time process, network, and DNS telemetry.',
      ru: 'Современные EDR и Microsoft Sysmon подписываются напрямую на потоки ETW для телеметрии процессов, сети и DNS.'
    }
  },
  {
    id: 'ev-service',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-event-audit',
    badge: '2 · Collector Service',
    title: { en: '2. Windows Event Log Service (EventLog)', ru: '2. Служба журнала событий (EventLog)' },
    shortSubtitle: {
      en: 'wevtsvc.dll inside svchost.exe collects events, applies retention limits & writes .evtx files',
      ru: 'wevtsvc.dll внутри svchost.exe собирает события, следит за квотой размера и пишет файлы .evtx'
    },
    purpose: {
      en: 'Subscribes to enabled event channels, formats records, enforces circular log size limits, and serves queries from Event Viewer and PowerShell.',
      ru: 'Принимает события из активных каналов, контролирует кольцевую перезапись журналов и отдаёт данные в Event Viewer и PowerShell.'
    },
    architecturalPosition: {
      en: 'Step 2 of Event Logging: critical User-Mode service (`EventLog` / `wevtsvc.dll`) started early at boot.',
      ru: 'Шаг 2 журналирования: критическая служба User Mode (`EventLog` / `wevtsvc.dll`), стартующая при загрузке ОС.'
    },
    components: ['EventLog service', 'wevtsvc.dll', 'svchost.exe', 'wevtutil.exe'],
    fileLocations: ['C:\\Windows\\System32\\wevtsvc.dll'],
    relatedNodeIds: ['ev-providers', 'ev-channels', 'system-services'],
    practiceCommands: [
      {
        id: 'ev-svc-status',
        title: { en: 'Check EventLog service status', ru: 'Статус службы EventLog' },
        command: 'Get-Service EventLog | Format-Table Name, Status, StartType, DisplayName -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Verifies that the Windows Event Log service is running.',
          ru: 'Проверяет, что служба журнала событий Windows работает.'
        }
      }
    ],
    troubleshooting: {
      en: 'If `EventLog` is stopped or stalled, new diagnostics stop recording and Task Scheduler / Defender alerts break.',
      ru: 'Если служба `EventLog` остановлена, прекращается запись диагностики и нарушается работа зависимых подсистем.'
    },
    enterpriseContext: {
      en: 'Windows Event Forwarding (WEF) streams events from this service to central collector servers.',
      ru: 'Windows Event Forwarding (WEF) пересылает события от этой службы на центральные серверы сбора логов.'
    }
  },
  {
    id: 'ev-channels',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-event-audit',
    badge: '3 · Channels',
    title: { en: '3. Event Channels (System / App / Security / Operational)', ru: '3. Каналы журналов (System / Application / Security)' },
    shortSubtitle: {
      en: 'System (OS/drivers/services), Application (apps), Security (audits) & Microsoft-Windows-* Operational logs',
      ru: 'System (ОС/драйверы/службы), Application (программы), Security (аудит) и журналы Operational'
    },
    purpose: {
      en: 'Separates high-volume operational traces from core OS (`System`), software (`Application`), and access-controlled audit (`Security`) logs.',
      ru: 'Разделяет события ОС (`System`), прикладных программ (`Application`), аудита (`Security`) и специализированные каналы `Operational`.'
    },
    architecturalPosition: {
      en: 'Step 3 of Event Logging: logical channels shown in Event Viewer’s left tree.',
      ru: 'Шаг 3 журналирования: логические каналы, видимые в дереве «Просмотра событий» (Event Viewer).'
    },
    components: ['System (Drivers, SCM, Power, Disk)', 'Application (App crashes, .NET, MSI)', 'Security (4624/4625/5156 — Admin read)', 'Applications and Services Logs (Firewall, DNS, DHCP, PowerShell)'],
    fileLocations: ['eventvwr.msc'],
    relatedNodeIds: ['ev-service', 'ev-storage', 'ev-triage'],
    networkLinks: [
      {
        technology: 'Event Viewer',
        label: { en: 'Launch Event Viewer via Windows Tools', ru: 'Открыть Просмотр событий (Windows Tools)' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'ev-log-summary',
        title: { en: 'Inspect System & Application log size & record counts', ru: 'Размер и число записей в System и Application' },
        command: 'Get-WinEvent -ListLog System,Application | Select-Object LogName, RecordCount, @{N="SizeMB";E={[math]::Round($_.FileSize/1MB,2)}}, @{N="MaxMB";E={[math]::Round($_.MaximumSizeInBytes/1MB,0)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows how many events are stored and current vs max file size for System and Application logs.',
          ru: 'Показывает количество записей, текущий и максимальный размер журналов System и Application.'
        }
      }
    ],
    troubleshooting: {
      en: 'Many rich network/DHCP/Firewall/Update clues live under `Applications and Services Logs → Microsoft → Windows`, NOT in `System`!',
      ru: 'Самые подробные подсказки по DHCP, DNS, Firewall и Update часто лежат в `Журналы приложений и служб → Microsoft → Windows`, а не в `System`.'
    },
    enterpriseContext: {
      en: 'Reading `Security` log requires Administrator rights (or Event Log Readers group) because it contains sensitive logon and object access audits.',
      ru: 'Чтение журнала `Security` требует прав администратора (или группы Event Log Readers), так как там хранится аудит входов и доступа.'
    }
  },
  {
    id: 'ev-storage',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'sec-event-audit',
    badge: '4 · .evtx Files',
    title: { en: '4. Binary .evtx Storage (System32\\winevt\\Logs)', ru: '4. Хранилище файлов .evtx (System32\\winevt\\Logs)' },
    shortSubtitle: {
      en: 'Structured binary XML log files with circular overwrite when max size is reached',
      ru: 'Бинарные XML-файлы журналов с кольцевой перезаписью при достижении лимита размера'
    },
    purpose: {
      en: 'Persists event logs compactly on disk so they survive reboots and can be exported/archived for offline incident analysis.',
      ru: 'Компактно сохраняет журналы на диске между перезагрузками и позволяет экспортировать их для офлайн-анализа.'
    },
    architecturalPosition: {
      en: 'Step 4 of Event Logging: physical files inside `C:\\Windows\\System32\\winevt\\Logs`.',
      ru: 'Шаг 4 журналирования: физические файлы внутри `C:\\Windows\\System32\\winevt\\Logs`.'
    },
    components: ['System.evtx', 'Application.evtx', 'Security.evtx', 'Circular Retention Policy'],
    fileLocations: ['C:\\Windows\\System32\\winevt\\Logs'],
    relatedNodeIds: ['ev-channels', 'fs-system32'],
    practiceCommands: [
      {
        id: 'ev-evtx-files',
        title: { en: 'Inspect largest .evtx files on disk', ru: 'Крупнейшие файлы журналов .evtx на диске' },
        command: 'Get-ChildItem C:\\Windows\\System32\\winevt\\Logs\\*.evtx | Sort-Object Length -Descending | Select-Object -First 10 Name, @{N="MB";E={[math]::Round($_.Length/1MB,2)}}, LastWriteTime | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Lists the 10 largest active `.evtx` log files on this Windows machine.',
          ru: 'Показывает 10 крупнейших активных файлов журналов `.evtx` на этом ПК.'
        }
      }
    ],
    troubleshooting: {
      en: 'Default 20 MB log size on busy servers can wrap in hours — increase retention or forward logs to SIEM.',
      ru: 'Стандартный лимит 20 МБ на нагруженных серверах перезаписывается за часы — его увеличивают или шлют логи в SIEM.'
    },
    enterpriseContext: {
      en: 'Support engineers regularly collect exported `.evtx` files from affected machines for post-mortem root-cause analysis.',
      ru: 'Инженеры поддержки регулярно собирают `.evtx`-файлы с проблемных станций для разбора инцидентов.'
    }
  },
  {
    id: 'ev-triage',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'sec-event-audit',
    badge: '5 · Triage',
    title: { en: '5. Practical Investigation (Get-WinEvent)', ru: '5. Практический разбор (Get-WinEvent)' },
    shortSubtitle: {
      en: 'Filter by LogName, Level (1=Critical, 2=Error, 3=Warning), StartTime & Event ID',
      ru: 'Фильтрация по журналу, уровню (1=Critical, 2=Error, 3=Warning), времени и Event ID'
    },
    purpose: {
      en: 'Turns raw noisy event logs into fast, reproducible root-cause timelines using `Get-WinEvent -FilterHashtable`.',
      ru: 'Превращает шумные журналы в быструю хронологию причины сбоя с помощью `Get-WinEvent -FilterHashtable`.'
    },
    architecturalPosition: {
      en: 'Step 5 of Event Logging: investigation & troubleshooting workflow (Level 5).',
      ru: 'Шаг 5 журналирования: практическая диагностика и расследование инцидентов (Level 5).'
    },
    components: ['Get-WinEvent -FilterHashtable', 'Level 1 (Critical) / 2 (Error) / 3 (Warning)', 'Key IDs: 41 (Kernel-Power), 1000 (App Crash), 7031 (Service Crash)'],
    fileLocations: ['PowerShell Console / Event Viewer'],
    relatedNodeIds: ['ev-channels', 'svc-events'],
    practiceCommands: [
      {
        id: 'ev-recent-errors',
        title: { en: 'Recent Critical/Error events (System & Application, 24h)', ru: 'Критические ошибки System и Application за 24ч' },
        command: 'Get-WinEvent -FilterHashtable @{LogName="System","Application"; Level=1,2; StartTime=(Get-Date).AddHours(-24)} -MaxEvents 12 -ErrorAction SilentlyContinue | Select-Object TimeCreated, LogName, Id, ProviderName | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Queries only Critical and Error events from the last 24 hours across System and Application logs.',
          ru: 'Выводит только критические ошибки и сбои за последние 24 часа из журналов System и Application.'
        }
      }
    ],
    troubleshooting: {
      en: 'Always prefer `Get-WinEvent -FilterHashtable` over legacy `Get-EventLog` — it filters server-side and supports modern Operational channels.',
      ru: 'Всегда используйте `Get-WinEvent -FilterHashtable` вместо старого `Get-EventLog` — он быстрее и видит современные каналы Operational.'
    },
    enterpriseContext: {
      en: 'Correlating `TimeCreated` across `System`, `Application`, and `Network/Firewall` logs is a superpower in Application Support.',
      ru: 'Сопоставление времени `TimeCreated` между `System`, `Application` и сетевыми журналами — главный инструмент Application Support.'
    }
  },

  // =========================================================================
  // LEVEL 2/3 DEEP-DIVE: WINDOWS UPDATE & WINSXS (`parentId: 'fs-winsxs'`)
  // =========================================================================
  {
    id: 'wu-service',
    view: 'filesystem',
    layer: 'filesystem',
    parentId: 'fs-winsxs',
    badge: '1 · Orchestration',
    title: { en: '1. Windows Update Service (wuauserv) & BITS', ru: '1. Служба Windows Update (wuauserv) и BITS' },
    shortSubtitle: {
      en: 'Detects applicable KBs, coordinates background downloads (BITS/DO) & schedules installs',
      ru: 'Определяет нужные обновления KB, управляет фоновой загрузкой (BITS) и планирует установку'
    },
    purpose: {
      en: 'Scans the machine against Microsoft Update or corporate WSUS/Intune and downloads update payloads without saturating user bandwidth.',
      ru: 'Сверяет установленные патчи с Microsoft Update или WSUS/Intune и скачивает пакеты в фоне без перегрузки канала.'
    },
    architecturalPosition: {
      en: 'Step 1 of Windows Servicing: User-Mode services (`wuauserv`, `BITS`, `UsoSvc`) orchestrated by SCM.',
      ru: 'Шаг 1 обслуживания Windows: службы User Mode (`wuauserv`, `BITS`, `UsoSvc`), управляемые SCM.'
    },
    components: ['wuauserv (Windows Update)', 'BITS (Background Intelligent Transfer)', 'UsoSvc (Update Orchestrator)'],
    fileLocations: ['C:\\Windows\\System32\\wuaueng.dll', 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate'],
    relatedNodeIds: ['wu-cache', 'system-services'],
    practiceCommands: [
      {
        id: 'wu-services-check',
        title: { en: 'Check Update & Servicing services status', ru: 'Статус служб обновлений и обслуживания' },
        command: 'Get-Service wuauserv,BITS,TrustedInstaller,UsoSvc -ErrorAction SilentlyContinue | Format-Table Name, Status, StartType -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Verifies the status and startup type of all core Windows Update services (Trigger/Manual stop when idle is normal).',
          ru: 'Проверяет статус и тип запуска служб обновлений (остановка в режиме ожидания — штатное поведение).'
        }
      }
    ],
    troubleshooting: {
      en: 'Note: `wuauserv` and `TrustedInstaller` are Manual/Trigger-Start services — seeing them "Stopped" when no update is running is completely normal.',
      ru: 'Важно: `wuauserv` и `TrustedInstaller` запускаются по триггеру — их статус «Остановлена» в покое является нормой.'
    },
    enterpriseContext: {
      en: 'Corporate networks point `wuauserv` to internal WSUS or Windows Update for Business (Intune) rings.',
      ru: 'В корпоративных сетях `wuauserv` направляют на внутренний WSUS или кольца обновлений Windows Update for Business.'
    }
  },
  {
    id: 'wu-cache',
    view: 'filesystem',
    layer: 'filesystem',
    parentId: 'fs-winsxs',
    badge: '2 · Download Cache',
    title: { en: '2. SoftwareDistribution Download Cache', ru: '2. Кэш загрузок SoftwareDistribution' },
    shortSubtitle: {
      en: 'Staging folder (C:\\Windows\\SoftwareDistribution) holding downloaded .cab/.msu files & DataStore.edb',
      ru: 'Временное хранилище скачанных пакетов .cab/.msu и базы истории DataStore.edb'
    },
    purpose: {
      en: 'Stores downloaded update packages and the local Windows Update scan database before CBS stages them into WinSxS.',
      ru: 'Хранит загруженные пакеты обновлений и локальную базу сканирования до передачи их в CBS / WinSxS.'
    },
    architecturalPosition: {
      en: 'Step 2 of Windows Servicing: temporary staging area inside `C:\\Windows\\SoftwareDistribution`.',
      ru: 'Шаг 2 обслуживания Windows: буферная область внутри `C:\\Windows\\SoftwareDistribution`.'
    },
    components: ['SoftwareDistribution\\Download', 'SoftwareDistribution\\DataStore\\DataStore.edb'],
    fileLocations: ['C:\\Windows\\SoftwareDistribution'],
    relatedNodeIds: ['wu-service', 'wu-cbs', 'fs-windows'],
    practiceCommands: [
      {
        id: 'wu-hotfix-list',
        title: { en: 'List latest installed Windows HotFixes (KBs)', ru: 'Последние установленные обновления KB' },
        command: 'Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 8 HotFixID, Description, InstalledOn | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Displays the most recently installed Windows security and cumulative updates with installation dates.',
          ru: 'Показывает недавно установленные обновления безопасности и накопительные пакеты Windows с датами.'
        }
      }
    ],
    troubleshooting: {
      en: 'Stuck downloads (`0x802400...`) often stem from a corrupted `SoftwareDistribution\\Download` cache.',
      ru: 'Зависшие загрузки обновлений (`0x802400...`) часто связаны с повреждением кэша в `SoftwareDistribution\\Download`.'
    },
    enterpriseContext: {
      en: 'Delivery Optimization (peer-to-peer LAN caching) reduces WAN bandwidth when dozens of office PCs patch simultaneously.',
      ru: 'Оптимизация доставки (LAN-кэширование между ПК) экономит интернет-канал офиса при массовом обновлении.'
    }
  },
  {
    id: 'wu-cbs',
    view: 'filesystem',
    layer: 'filesystem',
    parentId: 'fs-winsxs',
    badge: '3 · Installer Engine',
    title: { en: '3. CBS & TrustedInstaller', ru: '3. CBS и служба TrustedInstaller' },
    shortSubtitle: {
      en: 'Component-Based Servicing applies transactional OS updates & owns protected System32 files',
      ru: 'Механизм CBS транзакционно обновляет компоненты ОС и владеет защищёнными файлами System32'
    },
    purpose: {
      en: 'Executes atomic, rollback-capable installation of Windows updates, optional features, and language packs under the `TrustedInstaller` security principal.',
      ru: 'Выполняет атомарную установку обновлений и компонентов ОС с возможностью отката от имени `TrustedInstaller`.'
    },
    architecturalPosition: {
      en: 'Step 3 of Windows Servicing: `TrustedInstaller.exe` in `C:\\Windows\\servicing`, logging to `C:\\Windows\\Logs\\CBS\\CBS.log`.',
      ru: 'Шаг 3 обслуживания: `TrustedInstaller.exe` в `C:\\Windows\\servicing`, журнал операций — `C:\\Windows\\Logs\\CBS\\CBS.log`.'
    },
    components: ['TrustedInstaller.exe', 'CBS (Component-Based Servicing)', 'Pending.xml (Reboot stage)', 'CBS.log'],
    fileLocations: ['C:\\Windows\\servicing\\TrustedInstaller.exe', 'C:\\Windows\\Logs\\CBS\\CBS.log'],
    relatedNodeIds: ['wu-cache', 'wu-winsxs', 'auth-srm-acl'],
    practiceCommands: [
      {
        id: 'wu-pending-reboot',
        title: { en: 'Check if Windows has a Pending Reboot flag', ru: 'Проверить флаг ожидания перезагрузки (Pending Reboot)' },
        command: '[PSCustomObject]@{ CBS_RebootPending = (Test-Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending"); WU_RebootRequired = (Test-Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired") }',
        shell: 'powershell',
        explanation: {
          en: 'Read-only check of the two standard Registry flags indicating staged updates waiting for a reboot.',
          ru: 'Безопасная проверка двух ключевых флагов реестра, показывающих, ждут ли обновления перезагрузки.'
        }
      }
    ],
    troubleshooting: {
      en: 'When an update fails with `0x800f081f` or `0x80073701`, the exact missing manifest/package name is recorded in `C:\\Windows\\Logs\\CBS\\CBS.log`.',
      ru: 'При ошибках обновлений `0x800f081f` или `0x80073701` точная причина и имя битого пакета всегда записаны в `CBS.log`.'
    },
    enterpriseContext: {
      en: 'Explains why pending reboots block new MSI/server role installs until CBS finishes its offline commit phase.',
      ru: 'Объясняет, почему незавершённый Pending Reboot блокирует установку новых ролей и MSI-пакетов до перезагрузки.'
    }
  },
  {
    id: 'wu-winsxs',
    view: 'filesystem',
    layer: 'filesystem',
    parentId: 'fs-winsxs',
    badge: '4 · Component Store',
    title: { en: '4. WinSxS Component Store & NTFS Hardlinks', ru: '4. Хранилище WinSxS и жёсткие ссылки NTFS' },
    shortSubtitle: {
      en: 'Single source of truth for OS binaries — System32 files are NTFS hardlinks pointing here',
      ru: 'Единое хранилище версий файлов ОС — файлы в System32 являются жёсткими ссылками NTFS сюда'
    },
    purpose: {
      en: 'Stores versioned Windows components so updates can roll back safely, optional features install offline, and SFC can restore damaged files.',
      ru: 'Хранит версии компонентов ОС для безопасного отката обновлений, установки функций и восстановления повреждённых файлов через SFC.'
    },
    architecturalPosition: {
      en: 'Step 4 of Windows Servicing: `C:\\Windows\\WinSxS` — Explorer over-reports its size because it double-counts hardlinks.',
      ru: 'Шаг 4 обслуживания: `C:\\Windows\\WinSxS` — Проводник завышает его размер, считая жёсткие ссылки дважды.'
    },
    components: ['WinSxS Component Store', 'NTFS Hardlinks (single physical copy)', 'Side-by-Side Manifests'],
    fileLocations: ['C:\\Windows\\WinSxS'],
    relatedNodeIds: ['wu-cbs', 'wu-repair', 'io-ntfs', 'fs-system32'],
    practiceCommands: [
      {
        id: 'wu-hardlink-demo',
        title: { en: 'Prove System32\\notepad.exe is a WinSxS hardlink', ru: 'Доказать, что файл в System32 — жёсткая ссылка на WinSxS' },
        command: 'fsutil hardlink list C:\\Windows\\System32\\notepad.exe',
        shell: 'cmd',
        explanation: {
          en: 'Shows multiple directory paths pointing to the exact same physical NTFS file data (no duplicated disk space).',
          ru: 'Показывает несколько путей в разных папках, указывающих на один и тот же физический файл в NTFS.'
        }
      }
    ],
    troubleshooting: {
      en: 'NEVER delete files manually from `WinSxS` — it destroys Windows Update and breaks `System32` via broken hardlinks.',
      ru: 'НИКОГДА не удаляйте файлы из `WinSxS` вручную — это сломает Windows Update и системные файлы.'
    },
    enterpriseContext: {
      en: 'Clean superseded components safely using `DISM /Online /Cleanup-Image /StartComponentCleanup` (admin) when disk space is tight.',
      ru: 'Безопасная очистка устаревших версий выполняется только штатной командой `DISM /StartComponentCleanup`.'
    }
  },
  {
    id: 'wu-repair',
    view: 'filesystem',
    layer: 'filesystem',
    parentId: 'fs-winsxs',
    badge: '5 · Repair (SFC/DISM)',
    title: { en: '5. Integrity Verification (DISM & SFC)', ru: '5. Восстановление целостности (DISM и SFC)' },
    shortSubtitle: {
      en: 'DISM repairs the WinSxS Component Store first → then SFC repairs System32 from WinSxS',
      ru: 'Сначала DISM чинит хранилище WinSxS → затем SFC восстанавливает System32 из WinSxS'
    },
    purpose: {
      en: 'Provides the official two-step Windows self-healing workflow when OS binaries or manifests become corrupted.',
      ru: 'Обеспечивает официальную двухшаговую процедуру самовосстановления повреждённых файлов и манифестов Windows.'
    },
    architecturalPosition: {
      en: 'Step 5 of Windows Servicing: **Order matters** — `DISM /RestoreHealth` repairs the source (`WinSxS`), then `sfc /scannow` fixes live files.',
      ru: 'Шаг 5 обслуживания: **Порядок важен** — сначала `DISM /RestoreHealth` лечит эталон (`WinSxS`), затем `sfc /scannow` чинит живые файлы.'
    },
    components: ['DISM /CheckHealth /ScanHealth /RestoreHealth', 'sfc /scannow /verifyonly', 'CBS.log'],
    fileLocations: ['C:\\Windows\\System32\\dism.exe', 'C:\\Windows\\System32\\sfc.exe', 'C:\\Windows\\Logs\\CBS\\CBS.log'],
    relatedNodeIds: ['wu-winsxs', 'wu-cbs', 'boot-winre'],
    practiceCommands: [
      {
        id: 'wu-cbs-tail',
        title: { en: 'Read last 12 lines of CBS.log (read-only)', ru: 'Последние 12 строк журнала CBS.log' },
        command: 'Get-Content C:\\Windows\\Logs\\CBS\\CBS.log -Tail 12 -ErrorAction SilentlyContinue',
        shell: 'powershell',
        explanation: {
          en: 'Peeks at the latest Component-Based Servicing / SFC / DISM log entries without modifying anything.',
          ru: 'Показывает последние записи журнала обслуживания CBS / SFC / DISM в режиме только чтения.'
        }
      }
    ],
    troubleshooting: {
      en: 'Note: `DISM` and `sfc` require an elevated Administrator console; read-only inspection of `CBS.log` and `Get-HotFix` works without elevation.',
      ru: 'Запуск `DISM` и `sfc` требует прав администратора, а чтение `CBS.log` и `Get-HotFix` работает безопасно без повышения прав.'
    },
    enterpriseContext: {
      en: 'Standard Level 2/3 Windows troubleshooting sequence before ever considering an OS reinstall.',
      ru: 'Стандартный инженерный протокол восстановления Windows до любых радикальных мер вроде переустановки ОС.'
    }
  },

  // =========================================================================
  // LEVEL 2 DRILL-DOWN: NETWORKING STACK (`parentId: 'networking-stack'`)
  // =========================================================================
  {
    id: 'net-winsock',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'networking-stack',
    badge: 'Sockets',
    title: { en: 'Winsock & AFD.sys', ru: 'Winsock и драйвер AFD.sys' },
    shortSubtitle: {
      en: 'ws2_32.dll user socket API → Ancillary Function Driver (afd.sys)',
      ru: 'Пользовательский API сокетов ws2_32.dll → драйвер ядра afd.sys'
    },
    purpose: {
      en: 'Provides the standard socket API (connect, send, recv) to applications and bridges user buffers into kernel transport drivers.',
      ru: 'Предоставляет приложениям стандартный API сокетов и передаёт буферы данных в транспортные драйверы ядра.'
    },
    architecturalPosition: {
      en: 'Top of the Windows networking stack (User Mode ws2_32.dll + Kernel Mode afd.sys).',
      ru: 'Верхняя часть сетевого стека Windows (User Mode ws2_32.dll + Kernel Mode afd.sys).'
    },
    components: ['ws2_32.dll', 'mswsock.dll', 'afd.sys'],
    fileLocations: ['C:\\Windows\\System32\\ws2_32.dll', 'C:\\Windows\\System32\\drivers\\afd.sys'],
    relatedNodeIds: ['net-tcpip', 'win-api'],
    networkLinks: [
      {
        technology: 'Active Sockets',
        label: { en: 'Inspect live TCP/UDP sockets', ru: 'Открыть активные соединения' },
        target: 'network-live:connections'
      }
    ],
    practiceCommands: [
      {
        id: 'net-tcp-listen',
        title: { en: 'List listening TCP sockets with PID', ru: 'Слушающие TCP-порты и PID процессов' },
        command: 'Get-NetTCPConnection -State Listen | Select-Object -First 15 LocalAddress, LocalPort, OwningProcess | Sort-Object LocalPort',
        shell: 'powershell',
        explanation: {
          en: 'Shows local TCP ports currently in LISTEN state and which process owns each socket.',
          ru: 'Показывает локальные TCP-порты в состоянии LISTEN и PID процесса-владельца.'
        }
      }
    ],
    troubleshooting: {
      en: 'Port exhaustion (ephemeral ports), Winsock catalog corruption, or WSAECONNREFUSED / WSAETIMEDOUT errors surface here.',
      ru: 'Здесь проявляются исчерпание эфемерных портов, ошибки сокетов (Connection Refused / Timeout) и сбои каталога Winsock.'
    },
    enterpriseContext: {
      en: 'Mapping a TCP port back to OwningProcess is step #1 in Application Support when a service fails to bind or connect.',
      ru: 'Связывание TCP-порта с процессом-владельцем — первый шаг в Application Support при конфликтах портов и сбоях подключения.'
    }
  },
  {
    id: 'net-tcpip',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'networking-stack',
    badge: 'L3 / L4',
    title: { en: 'TCP/IP Stack (tcpip.sys)', ru: 'Стек TCP/IP (tcpip.sys)' },
    shortSubtitle: {
      en: 'IPv4/IPv6 routing, TCP state machine, ARP/NDP, WFP callout hooks',
      ru: 'Маршрутизация IPv4/IPv6, состояния TCP, ARP/NDP, точки перехвата WFP'
    },
    purpose: {
      en: 'Handles IP packet encapsulation, routing table lookups, TCP handshakes/retransmissions, and integrates with WFP firewall filtering.',
      ru: 'Выполняет инкапсуляцию IP-пакетов, поиск по таблице маршрутов, TCP-соединения и фильтрацию через точки WFP.'
    },
    architecturalPosition: {
      en: 'Core Kernel-Mode transport and network driver sitting between AFD.sys and NDIS.',
      ru: 'Ключевой транспортно-сетевой драйвер ядра между AFD.sys и NDIS.'
    },
    components: ['tcpip.sys', 'Routing Table', 'ARP / Neighbor Cache', 'WFP Hooks'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\tcpip.sys', 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters'],
    relatedNodeIds: ['net-winsock', 'net-ndis', 'sec-firewall'],
    networkLinks: [
      {
        technology: 'Routing & Diagnostics',
        label: { en: 'Open Network Diagnostics', ru: 'Открыть сетевую диагностику' },
        target: 'network-live:diagnostics'
      },
      {
        technology: 'Packet Dissection',
        label: { en: 'Open Packet Analyzer', ru: 'Открыть анализатор пакетов' },
        target: 'traffic-lab:packets'
      }
    ],
    practiceCommands: [
      {
        id: 'net-routes',
        title: { en: 'Inspect IPv4 routing table', ru: 'Таблица маршрутизации IPv4' },
        command: 'Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric | Select-Object -First 15 DestinationPrefix, NextHop, InterfaceAlias, RouteMetric',
        shell: 'powershell',
        explanation: {
          en: 'Displays the active IPv4 routes used by tcpip.sys to decide where packets are forwarded.',
          ru: 'Показывает активные маршруты IPv4, по которым tcpip.sys выбирает шлюз и интерфейс отправки.'
        }
      }
    ],
    troubleshooting: {
      en: 'Missing default gateway, asymmetric VPN routes, or stale ARP entries cause packets to never reach the intended hop.',
      ru: 'Отсутствие шлюза по умолчанию, неверная метрика маршрута VPN или устаревшие записи ARP нарушают доставку пакетов.'
    },
    enterpriseContext: {
      en: 'Essential for troubleshooting multi-homed servers, split-tunnel VPNs, and VLAN routing.',
      ru: 'Критично для диагностики серверов с несколькими интерфейсами, VPN со split-tunnel и маршрутизации VLAN.'
    }
  },
  {
    id: 'net-dns-dhcp',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'networking-stack',
    badge: 'Services',
    title: { en: 'DNS Client & DHCP Client', ru: 'Службы DNS Client и DHCP Client' },
    shortSubtitle: {
      en: 'Dnscache name resolution & caching, Dhcp automatic IP/gateway/DNS leases',
      ru: 'Разрешение и кэш имён (Dnscache), автоматическая выдача IP/шлюза/DNS (Dhcp)'
    },
    purpose: {
      en: 'Resolves hostnames to IP addresses (with local caching) and automatically configures IPv4/IPv6 network parameters via DHCP.',
      ru: 'Преобразует доменные имена в IP-адреса (с локальным кэшем) и автоматически получает сетевые настройки от DHCP-сервера.'
    },
    architecturalPosition: {
      en: 'User-mode Windows services hosted in svchost.exe that configure and query tcpip.sys.',
      ru: 'Системные службы User Mode внутри svchost.exe, настраивающие и использующие стек tcpip.sys.'
    },
    components: ['Dnscache (DNS Client)', 'Dhcp (DHCP Client)', 'hosts file', 'DNS Resolver Cache'],
    fileLocations: ['C:\\Windows\\System32\\dnsrslvr.dll', 'C:\\Windows\\System32\\drivers\\etc\\hosts'],
    relatedNodeIds: ['net-tcpip', 'system-services'],
    networkLinks: [
      {
        technology: 'DNS Lookup',
        label: { en: 'Run DNS Check in Diagnostics', ru: 'Проверить DNS в диагностике' },
        target: 'network-live:diagnostics'
      }
    ],
    practiceCommands: [
      {
        id: 'net-dns-servers',
        title: { en: 'Inspect configured DNS servers', ru: 'Настроенные DNS-серверы' },
        command: 'Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object {$_.ServerAddresses.Count -gt 0} | Format-Table InterfaceAlias, ServerAddresses -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows which DNS servers each active network interface currently uses.',
          ru: 'Показывает, какие DNS-серверы назначены каждому активному сетевому интерфейсу.'
        }
      }
    ],
    troubleshooting: {
      en: 'If ping by IP works but browser/hostname fails, inspect DNS servers, hosts overrides, and DNS cache.',
      ru: 'Если ping по IP работает, а по имени — нет, проверяйте DNS-серверы, файл hosts и локальный кэш DNS.'
    },
    enterpriseContext: {
      en: 'In Active Directory, DNS is mandatory for locating Domain Controllers (SRV records) and Kerberos services.',
      ru: 'В Active Directory DNS критически важен для поиска контроллеров домена (SRV-записи) и работы Kerberos.'
    }
  },
  {
    id: 'net-ndis',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'networking-stack',
    badge: 'L2 / NIC',
    title: { en: 'NDIS & Network Adapter Drivers', ru: 'NDIS и драйверы сетевых адаптеров' },
    shortSubtitle: {
      en: 'Network Driver Interface Specification, Npcap filter driver, NIC miniports',
      ru: 'Интерфейс сетевых драйверов (ndis.sys), фильтр Npcap и минипорт-драйверы NIC'
    },
    purpose: {
      en: 'Standardizes communication between kernel protocol drivers (tcpip.sys, Npcap) and vendor network adapter hardware drivers.',
      ru: 'Стандартизирует взаимодействие между протокольными драйверами (tcpip.sys, Npcap) и драйверами конкретных сетевых карт.'
    },
    architecturalPosition: {
      en: 'Lower kernel networking layer (ndis.sys + LWF filter drivers + NIC miniport) directly above physical Ethernet/Wi-Fi hardware.',
      ru: 'Нижний ядерный слой сети (ndis.sys + фильтр-драйверы + минипорт NIC) непосредственно над физическим адаптером.'
    },
    components: ['ndis.sys', 'Npcap Lightweight Filter (npcap.sys)', 'NIC Miniport Driver (.sys)'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\ndis.sys'],
    relatedNodeIds: ['net-tcpip', 'drivers-hal', 'hardware-layer'],
    networkLinks: [
      {
        technology: 'Npcap Capture',
        label: { en: 'Open Packet Analyzer', ru: 'Открыть анализатор пакетов' },
        target: 'traffic-lab:packets'
      }
    ],
    practiceCommands: [
      {
        id: 'net-nic-stats',
        title: { en: 'Inspect NIC packet counters & errors', ru: 'Счётчики пакетов и ошибок NIC' },
        command: 'Get-NetAdapterStatistics | Select-Object Name, ReceivedBytes, SentBytes, ReceivedDiscardedPackets, OutboundDiscardedPackets',
        shell: 'powershell',
        explanation: {
          en: 'Shows real hardware/driver-level packet counters and discards per network adapter.',
          ru: 'Показывает реальные счётчики байтов и отброшенных пакетов на уровне сетевого адаптера.'
        }
      }
    ],
    troubleshooting: {
      en: 'Rising Discards/Errors, duplex mismatches, or buggy checksum offloading happen at the NDIS/miniport boundary.',
      ru: 'Рост ошибок/отбросов (Discards), проблемы дуплекса и сбои аппаратного offloading возникают на уровне NDIS и драйвера NIC.'
    },
    enterpriseContext: {
      en: 'Explains how packet capture tools (Npcap/Wireshark) tap traffic without replacing the vendor NIC driver.',
      ru: 'Объясняет, как анализаторы трафика (Npcap/Wireshark) перехватывают пакеты, не заменяя драйвер сетевой карты.'
    }
  },

  // =========================================================================
  // LEVEL 2 DRILL-DOWN: NT EXECUTIVE (`parentId: 'nt-executive'`)
  // =========================================================================
  {
    id: 'exec-proc',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'nt-executive',
    badge: 'Executive',
    title: { en: 'Process & Thread Manager', ru: 'Диспетчер процессов и потоков' },
    shortSubtitle: {
      en: 'EPROCESS/ETHREAD objects, CPU scheduling, priorities & handles',
      ru: 'Объекты процессов и потоков, планировщик CPU, приоритеты и дескрипторы'
    },
    purpose: {
      en: 'Creates and terminates processes/threads while the Kernel dispatcher schedules threads across CPU cores.',
      ru: 'Создаёт и завершает процессы и потоки, а планировщик ядра распределяет их выполнение по ядрам процессора.'
    },
    architecturalPosition: {
      en: 'Core manager inside ntoskrnl.exe working tightly with Memory Manager and Object Manager.',
      ru: 'Базовый менеджер внутри ntoskrnl.exe, тесно связанный с диспетчером памяти и объектов.'
    },
    components: ['Process Manager', 'Kernel Thread Scheduler', 'Handle Table'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['exec-mem', 'user-apps', 'system-processes'],
    practiceCommands: [
      {
        id: 'exec-proc-threads',
        title: { en: 'Top processes by thread & handle count', ru: 'Топ процессов по числу потоков и дескрипторов' },
        command: 'Get-Process | Sort-Object Handles -Descending | Select-Object -First 10 Name, Id, Handles, @{N="Threads";E={$_.Threads.Count}}',
        shell: 'powershell',
        explanation: {
          en: 'Inspects which running processes hold the most kernel handles and threads.',
          ru: 'Показывает процессы с наибольшим числом открытых дескрипторов ядра и потоков.'
        }
      }
    ],
    troubleshooting: {
      en: 'Runaway thread loops peg CPU cores; handle leaks slowly degrade system responsiveness.',
      ru: 'Зациклившиеся потоки нагружают ядра CPU, а утечки дескрипторов постепенно снижают стабильность системы.'
    },
    enterpriseContext: {
      en: 'Key concept when diagnosing high-CPU IIS/SQL/Java services using Task Manager, Resource Monitor, or Process Explorer.',
      ru: 'Ключевая основа для анализа высокой загрузки CPU службами и приложениями через Process Explorer и Resource Monitor.'
    }
  },
  {
    id: 'exec-mem',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'nt-executive',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'Memory Manager', ru: 'Диспетчер памяти (Memory Manager)' },
    shortSubtitle: {
      en: 'Virtual memory, Working Set, Commit Charge, Paging & pagefile.sys',
      ru: 'Виртуальная память, Working Set, Commit Charge, подкачка и pagefile.sys'
    },
    purpose: {
      en: 'Gives every process a private virtual address space, maps pages to physical RAM, and backs committed memory with pagefile.sys.',
      ru: 'Выделяет каждому процессу изолированное виртуальное адресное пространство, отображает страницы на RAM и управляет файлом подкачки.'
    },
    architecturalPosition: {
      en: 'Kernel-Mode manager inside ntoskrnl.exe collaborating with the CPU MMU and Cache Manager.',
      ru: 'Менеджер ядра в ntoskrnl.exe, работающий совместно с MMU процессора и Cache Manager.'
    },
    components: ['Virtual Memory Manager', 'Working Set', 'Commit Charge', 'Standby List', 'pagefile.sys'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe', 'C:\\pagefile.sys'],
    relatedNodeIds: ['exec-proc', 'exec-io', 'fs-pagefile'],
    practiceCommands: [
      {
        id: 'exec-mem-pagefile',
        title: { en: 'Inspect Pagefile usage via CIM', ru: 'Состояние файла подкачки (CIM)' },
        command: 'Get-CimInstance Win32_PageFileUsage | Select-Object Name, AllocatedBaseSize, CurrentUsage, PeakUsage',
        shell: 'powershell',
        explanation: {
          en: 'Reports allocated size and live usage (MB) of Windows pagefile.sys.',
          ru: 'Показывает выделенный размер и текущее использование файла подкачки (в МБ).'
        }
      }
    ],
    troubleshooting: {
      en: 'High Commit approaching Commit Limit causes allocation failures even if Standby RAM still looks available.',
      ru: 'Приближение Commit Charge к лимиту вызывает ошибки выделения памяти, даже если в системе ещё видна Standby-память.'
    },
    enterpriseContext: {
      en: 'Understanding Working Set vs Private Bytes vs Commit prevents false alarms during server memory audits.',
      ru: 'Различение Working Set, Private Bytes и Commit позволяет точно отличать реальные утечки памяти от нормального кэширования.'
    }
  },
  {
    id: 'exec-io',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'nt-executive',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'I/O Manager & File Systems', ru: 'Диспетчер ввода-вывода (I/O) и NTFS' },
    shortSubtitle: {
      en: 'I/O Request Packets (IRP), File System drivers (ntfs.sys), Storage stack',
      ru: 'Пакеты запросов ввода-вывода (IRP), драйвер ntfs.sys, стек хранения'
    },
    purpose: {
      en: 'Routes file, disk, and device read/write operations uniformly through layered drivers using I/O Request Packets (IRPs).',
      ru: 'Маршрутизирует операции чтения/записи файлов и устройств через стек драйверов с помощью пакетов IRP.'
    },
    architecturalPosition: {
      en: 'Core Kernel-Mode I/O coordinator connecting user file APIs to ntfs.sys, filter drivers, and disk drivers.',
      ru: 'Ядерный координатор ввода-вывода, связывающий файловые API с ntfs.sys, фильтр-драйверами и драйверами дисков.'
    },
    components: ['I/O Manager', 'IRP (I/O Request Packet)', 'ntfs.sys', 'Filter Manager (fltmgr.sys)'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\ntfs.sys', 'C:\\Windows\\System32\\drivers\\fltmgr.sys'],
    relatedNodeIds: ['exec-mem', 'drivers-hal', 'phys-volume'],
    practiceCommands: [
      {
        id: 'exec-io-volumes',
        title: { en: 'Inspect mounted NTFS/FAT volumes', ru: 'Смонтированные тома и файловые системы' },
        command: 'Get-Volume | Where-Object {$_.DriveLetter} | Select-Object DriveLetter, FileSystemLabel, FileSystem, HealthStatus, @{N="FreeGB";E={[math]::Round($_.SizeRemaining/1GB,1)}}, @{N="TotalGB";E={[math]::Round($_.Size/1GB,1)}}',
        shell: 'powershell',
        explanation: {
          en: 'Lists logical volumes with drive letters, file system type, health status, and free space.',
          ru: 'Показывает логические тома, буквы дисков, тип файловой системы, статус здоровья и свободное место.'
        }
      }
    ],
    troubleshooting: {
      en: 'Antivirus minifilters (fltmgr.sys) or failing storage queues frequently cause high disk latency even on fast SSDs.',
      ru: 'Минифильтры антивирусов (fltmgr.sys) или сбои накопителей часто вызывают высокую задержку диска даже на быстрых SSD.'
    },
    enterpriseContext: {
      en: 'Explains how Process Monitor captures file activity and how storage/antivirus filters impact enterprise file servers.',
      ru: 'Объясняет принцип работы Process Monitor и влияние фильтр-драйверов безопасности на производительность файловых серверов.'
    }
  },
  {
    id: 'exec-cfg',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'nt-executive',
    hasDrilldown: true,
    badge: 'Level 3 · Drill-down',
    title: { en: 'Configuration Manager (Registry)', ru: 'Диспетчер конфигурации (Реестр)' },
    shortSubtitle: {
      en: 'Hierarchical OS & app settings stored in binary Registry Hives',
      ru: 'Иерархическая база настроек ОС и программ в бинарных кустах реестра'
    },
    purpose: {
      en: 'Maintains system, hardware, service, policy, and user configuration in an atomic transactional hierarchy.',
      ru: 'Хранит настройки ОС, оборудования, служб, политик и пользователей в транзакционной иерархической базе.'
    },
    architecturalPosition: {
      en: 'Kernel-Mode manager inside ntoskrnl.exe mapping binary hive files on disk into HKLM and HKCU trees.',
      ru: 'Менеджер ядра в ntoskrnl.exe, монтирующий бинарные файлы кустов на диске в ветки HKLM и HKCU.'
    },
    components: ['Configuration Manager', 'HKLM\\SYSTEM', 'HKLM\\SOFTWARE', 'HKCU (NTUSER.DAT)'],
    fileLocations: ['C:\\Windows\\System32\\config\\SYSTEM', 'C:\\Windows\\System32\\config\\SOFTWARE', 'C:\\Users\\<User>\\NTUSER.DAT'],
    relatedNodeIds: ['system-services', 'fs-config', 'fs-users'],
    networkLinks: [
      {
        technology: 'Registry Quick-Jumps',
        label: { en: 'Open Registry Jumps in Windows Tools', ru: 'Открыть переходы в реестр (Windows Tools)' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'exec-cfg-os-key',
        title: { en: 'Read Windows CurrentVersion registry key', ru: 'Чтение ветки CurrentVersion в реестре' },
        command: 'Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" | Select-Object ProductName, DisplayVersion, CurrentBuild, UBR',
        shell: 'powershell',
        explanation: {
          en: 'Read-only inspection of the Windows version metadata stored in HKLM\\SOFTWARE.',
          ru: 'Безопасное чтение метаданных версии Windows из ветки HKLM\\SOFTWARE.'
        }
      }
    ],
    troubleshooting: {
      en: 'Stale service keys, broken Group Policy values, or corrupted user hives (NTUSER.DAT) cause profile and startup failures.',
      ru: 'Ошибочные параметры служб, политики GPO или повреждение NTUSER.DAT вызывают сбои профилей и запуска компонентов.'
    },
    enterpriseContext: {
      en: 'Group Policy (GPO) and MDM policies ultimately apply most Windows configurations by writing structured registry keys.',
      ru: 'Групповые политики (GPO) и MDM применяют большинство настроек корпоративных ПК именно через ключи реестра.'
    }
  },

  // =========================================================================
  // LEVEL 3 DEEP-DIVE: MEMORY MANAGEMENT (`parentId: 'exec-mem'`)
  // =========================================================================
  {
    id: 'mem-virtual',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-mem',
    badge: '1 · Virtual Space',
    title: { en: '1. Virtual Address Space (User / Kernel)', ru: '1. Виртуальное адресное пространство' },
    shortSubtitle: {
      en: 'Every 64-bit process sees its own private virtual memory mapped by CPU MMU & Page Tables',
      ru: 'Каждый 64-битный процесс видит свою изолированную виртуальную память через MMU и таблицы страниц'
    },
    purpose: {
      en: 'Isolates processes from each other and lets apps allocate large contiguous address ranges regardless of physical RAM fragmentation.',
      ru: 'Изолирует процессы друг от друга и позволяет выделять большие диапазоны адресов независимо от фрагментации физической RAM.'
    },
    architecturalPosition: {
      en: 'Step 1 of Windows Memory Management: bridges process memory allocations (`VirtualAlloc`) to hardware Page Tables.',
      ru: 'Шаг 1 управления памятью Windows: связывает запросы процессов (`VirtualAlloc`) с аппаратными таблицами страниц CPU.'
    },
    components: ['Virtual Address Space (128 TB on x64)', 'CPU MMU & TLB', 'Page Tables', 'Kernel Pool (Paged / Non-Paged)'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['mem-workingset', 'exec-proc', 'syscall-boundary'],
    practiceCommands: [
      {
        id: 'mem-virt-os',
        title: { en: 'Inspect total physical & virtual memory (CIM)', ru: 'Общая физическая и виртуальная память (CIM)' },
        command: 'Get-CimInstance Win32_OperatingSystem | Select-Object @{N="TotalRAM_GB";E={[math]::Round($_.TotalVisibleMemorySize/1MB,2)}}, @{N="FreeRAM_GB";E={[math]::Round($_.FreePhysicalMemory/1MB,2)}}, @{N="TotalVirtual_GB";E={[math]::Round($_.TotalVirtualMemorySize/1MB,2)}}, @{N="FreeVirtual_GB";E={[math]::Round($_.FreeVirtualMemory/1MB,2)}}',
        shell: 'powershell',
        explanation: {
          en: 'Compares physical RAM against total virtual memory (Commit Limit = RAM + Pagefile).',
          ru: 'Сравнивает физическую RAM с общим объёмом виртуальной памяти (Commit Limit = RAM + Pagefile).'
        }
      }
    ],
    troubleshooting: {
      en: 'Virtual size can vastly exceed physical RAM without being a leak — reserved pages cost no RAM until committed and touched.',
      ru: 'Большой размер зарезервированной виртуальной памяти сам по себе не является утечкой, пока страницы не зафиксированы (Committed).'
    },
    enterpriseContext: {
      en: 'Fundamental for understanding why 64-bit servers rarely run out of address space, yet can still hit Non-Paged Pool or Commit limits.',
      ru: 'Объясняет, почему 64-битные серверы не упираются в адресное пространство, но могут упираться в Commit или Non-Paged Pool.'
    }
  },
  {
    id: 'mem-workingset',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'exec-mem',
    badge: '2 · Active RAM',
    title: { en: '2. Working Set & Private Bytes', ru: '2. Working Set и Private Bytes' },
    shortSubtitle: {
      en: 'Working Set = pages currently in RAM; Private Bytes = process-exclusive committed memory',
      ru: 'Working Set — страницы процесса прямо сейчас в RAM; Private Bytes — его личная зафиксированная память'
    },
    purpose: {
      en: 'Tracks which virtual pages of a process are actively resident in physical RAM (Working Set) versus exclusively owned by that process (Private Bytes).',
      ru: 'Показывает, какая часть памяти процесса реально находится в физической RAM (Working Set), а какая принадлежит только ему (Private Bytes).'
    },
    architecturalPosition: {
      en: 'Step 2 of Memory Management: what Task Manager shows in the Memory column (Active Private Working Set).',
      ru: 'Шаг 2 управления памятью: именно Active Private Working Set отображается в Диспетчере задач.'
    },
    components: ['Working Set (Total / Private / Shareable)', 'Private Bytes (Commit)', 'Shared DLL pages'],
    fileLocations: ['Task Manager / Resource Monitor / Process Explorer'],
    relatedNodeIds: ['mem-virtual', 'mem-standby', 'mem-commit'],
    practiceCommands: [
      {
        id: 'mem-ws-top',
        title: { en: 'Top 10 processes by Working Set & Private Memory', ru: 'Топ-10 процессов по Working Set и Private Memory' },
        command: 'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, Id, @{N="WorkingSet_MB";E={[math]::Round($_.WorkingSet64/1MB,1)}}, @{N="Private_MB";E={[math]::Round($_.PrivateMemorySize64/1MB,1)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Compares resident RAM (Working Set) with private committed bytes for the top 10 processes.',
          ru: 'Сравнивает резидентную память (Working Set) и личную зафиксированную память (Private) для топ-10 процессов.'
        }
      }
    ],
    troubleshooting: {
      en: 'Steady, unbounded growth in `Private Bytes` over hours is the true signature of a memory leak.',
      ru: 'Непрерывный рост `Private Bytes` часами — главный признак настоящей утечки памяти в приложении.'
    },
    enterpriseContext: {
      en: 'In Application Support, comparing Working Set vs Private Bytes tells you whether a service is leaking memory or just holding shared DLLs.',
      ru: 'В Application Support сравнение Working Set и Private Bytes позволяет быстро отличить реальную утечку от кэша или общих DLL.'
    }
  },
  {
    id: 'mem-standby',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-mem',
    badge: '3 · Cache / Standby',
    title: { en: '3. Standby List & System File Cache', ru: '3. Standby List и системный файловый кэш' },
    shortSubtitle: {
      en: 'Unused RAM repurposed as instant-reclaimable cache — "Free RAM is wasted RAM"',
      ru: 'Свободная RAM используется под быстрый кэш и мгновенно отдаётся приложениям при первом запросе'
    },
    purpose: {
      en: 'Keeps recently closed app data and disk files in physical RAM (Standby List) so reopening files/apps is instant without hitting SSD/HDD.',
      ru: 'Сохраняет недавно использованные файлы и страницы в RAM (Standby List), чтобы повторный запуск программ не ждал диск.'
    },
    architecturalPosition: {
      en: 'Step 3 of Memory Management: counts as **Available** memory, NOT as memory pressure.',
      ru: 'Шаг 3 управления памятью: Standby List входит в **Доступную (Available)** память и НЕ является утечкой.'
    },
    components: ['Standby Page List', 'Modified Page List', 'Cache Manager', 'SuperFetch / SysMain'],
    fileLocations: ['Resource Monitor → Memory → Standby / Cached'],
    relatedNodeIds: ['mem-workingset', 'mem-commit', 'exec-io'],
    practiceCommands: [
      {
        id: 'mem-cache-perf',
        title: { en: 'Inspect Available & Cached RAM counters', ru: 'Счётчики доступной и кэшированной RAM' },
        command: 'Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory | Select-Object AvailableMBytes, CacheBytes, PoolPagedBytes, PoolNonpagedBytes',
        shell: 'powershell',
        explanation: {
          en: 'Reads live Windows Memory Manager performance counters including Available MB and Kernel Pools.',
          ru: 'Считывает живые счётчики диспетчера памяти: доступная RAM (МБ), кэш и пулы ядра.'
        }
      }
    ],
    troubleshooting: {
      en: 'Seeing only 500 MB "Free" while "Available (Standby)" is 8 GB is completely healthy — Windows intentionally caches data in idle RAM.',
      ru: 'Если «Свободно» всего 500 МБ, но «Доступно (Standby)» 8 ГБ — это абсолютно нормальная работа Windows.'
    },
    enterpriseContext: {
      en: 'Prevents false-positive monitoring alerts when junior admins confuse Standby cache with memory exhaustion.',
      ru: 'Помогает избегать ложных тревог мониторинга, когда Standby-кэш принимают за нехватку оперативной памяти.'
    }
  },
  {
    id: 'mem-commit',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-mem',
    badge: '4 · Commit Limit',
    title: { en: '4. Commit Charge & Commit Limit', ru: '4. Commit Charge и Commit Limit' },
    shortSubtitle: {
      en: 'Total memory promised by Windows to processes vs maximum backing (RAM + Pagefile)',
      ru: 'Общий объём памяти, обещанный ОС процессам, против максимума (RAM + файл подкачки)'
    },
    purpose: {
      en: 'Guarantees that every committed byte has backing storage either in physical RAM or in `pagefile.sys`.',
      ru: 'Гарантирует, что каждый зафиксированный байт обеспечен местом либо в физической RAM, либо в `pagefile.sys`.'
    },
    architecturalPosition: {
      en: 'Step 4 of Memory Management: when Commit Charge hits Commit Limit, new allocations fail (`OutOfMemory`) even if RAM is not 100% full.',
      ru: 'Шаг 4 управления памятью: при достижении Commit Limit новые запросы памяти падают с ошибкой, даже если RAM занята не на 100%.'
    },
    components: ['Commit Charge (Committed Bytes)', 'Commit Limit (RAM + Pagefile)', 'Virtual Memory Allocation'],
    fileLocations: ['Task Manager → Performance → Memory → Committed'],
    relatedNodeIds: ['mem-workingset', 'mem-pagefile'],
    practiceCommands: [
      {
        id: 'mem-commit-check',
        title: { en: 'Check Committed vs Commit Limit (GB)', ru: 'Проверить Commit Charge и Commit Limit (ГБ)' },
        command: '$m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory; [PSCustomObject]@{ Committed_GB = [math]::Round($m.CommittedBytes/1GB,2); CommitLimit_GB = [math]::Round($m.CommitLimit/1GB,2); PercentCommitted = $m.PercentCommittedBytesInUse }',
        shell: 'powershell',
        explanation: {
          en: 'Shows exact Committed GB, Commit Limit GB, and percentage of Commit Limit currently in use.',
          ru: 'Показывает точный объём Committed (ГБ), Commit Limit (ГБ) и процент заполнения лимита.'
        }
      }
    ],
    troubleshooting: {
      en: 'If `PercentCommittedBytesInUse` exceeds 85–90%, apps crash with `STATUS_COMMITMENT_LIMIT` — check for leaking apps or disabled pagefile.',
      ru: 'Если `PercentCommittedBytesInUse` выше 85–90%, программы падают из-за нехватки Commit — ищите утечку или проверьте pagefile.'
    },
    enterpriseContext: {
      en: 'Monitoring `PercentCommittedBytesInUse` on servers is far more reliable than looking at raw RAM % alone.',
      ru: 'Мониторинг `PercentCommittedBytesInUse` на серверах гораздо точнее отражает реальный риск OOM, чем просто % RAM.'
    }
  },
  {
    id: 'mem-pagefile',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-mem',
    badge: '5 · Paging / Disk',
    title: { en: '5. Pagefile (pagefile.sys) & Paging', ru: '5. Файл подкачки (pagefile.sys) и подкачка' },
    shortSubtitle: {
      en: 'Disk-backed overflow for cold private pages, expands Commit Limit & stores BSOD crash dumps',
      ru: 'Дисковое расширение Commit Limit для редко используемых страниц и сохранения дампов BSOD'
    },
    purpose: {
      en: 'Allows Windows to move inactive private memory pages to disk so active workloads keep RAM, and provides space for kernel crash dumps.',
      ru: 'Позволяет выгружать неактивные страницы на диск, освобождая RAM для активных задач, и служит для записи дампов BSOD.'
    },
    architecturalPosition: {
      en: 'Step 5 of Memory Management: bridges Kernel Memory Manager to NTFS storage (`C:\\pagefile.sys`).',
      ru: 'Шаг 5 управления памятью: соединяет диспетчер памяти ядра с дисковым хранилищем (`C:\\pagefile.sys`).'
    },
    components: ['pagefile.sys', 'swapfile.sys', 'Hard Page Faults', 'Crash Dump backing'],
    fileLocations: ['C:\\pagefile.sys', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management'],
    relatedNodeIds: ['mem-commit', 'fs-pagefile', 'exec-io'],
    practiceCommands: [
      {
        id: 'mem-pf-usage',
        title: { en: 'Inspect live Pagefile allocation & peak usage', ru: 'Размер и пиковое использование pagefile.sys' },
        command: 'Get-CimInstance Win32_PageFileUsage | Select-Object Name, AllocatedBaseSize, CurrentUsage, PeakUsage | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Displays allocated size, current usage, and peak usage (in MB) of each active pagefile.',
          ru: 'Показывает выделенный размер, текущее и пиковое использование (в МБ) файла подкачки.'
        }
      }
    ],
    troubleshooting: {
      en: 'Keep system-managed pagefile enabled even with 32–64 GB RAM; disabling it shrinks Commit Limit and breaks crash dumps.',
      ru: 'Оставляйте файл подкачки по выбору системы даже при 32–64 ГБ RAM — отключение режет Commit Limit и ломает дампы BSOD.'
    },
    enterpriseContext: {
      en: 'Sustained high Hard Page Faults/sec indicates true RAM starvation requiring a hardware upgrade or workload tuning.',
      ru: 'Постоянно высокие Hard Page Faults/sec — чёткий признак реальной нехватки физической RAM на сервере.'
    }
  },

  // =========================================================================
  // LEVEL 3 DEEP-DIVE: STORAGE & NTFS (`parentId: 'exec-io'`)
  // =========================================================================
  {
    id: 'io-irp',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-io',
    badge: '1 · I/O Manager',
    title: { en: '1. File API & I/O Manager (IRP)', ru: '1. Файловый API и I/O Manager (IRP)' },
    shortSubtitle: {
      en: 'Translates CreateFile / ReadFile / WriteFile syscalls into Kernel I/O Request Packets',
      ru: 'Преобразует системные вызовы CreateFile / ReadFile / WriteFile в ядерные пакеты IRP'
    },
    purpose: {
      en: 'Provides a single uniform asynchronous I/O pipeline for files, disks, pipes, and devices across Windows.',
      ru: 'Обеспечивает единый асинхронный конвейер ввода-вывода для файлов, дисков, каналов и устройств в Windows.'
    },
    architecturalPosition: {
      en: 'Step 1 of the Storage & File System stack inside `ntoskrnl.exe`.',
      ru: 'Шаг 1 стека хранения и файловых систем внутри `ntoskrnl.exe`.'
    },
    components: ['I/O Manager', 'IRP (I/O Request Packet)', 'File Objects & Handles'],
    fileLocations: ['C:\\Windows\\System32\\ntoskrnl.exe'],
    relatedNodeIds: ['io-fltmgr', 'syscall-boundary', 'win-api'],
    practiceCommands: [
      {
        id: 'io-disk-perf',
        title: { en: 'Inspect live disk queue & read/write throughput', ru: 'Очередь диска и скорость чтения/записи' },
        command: 'Get-CimInstance Win32_PerfFormattedData_PerfDisk_LogicalDisk | Where-Object {$_.Name -ne "_Total"} | Select-Object Name, CurrentDiskQueueLength, DiskReadsPersec, DiskWritesPersec | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Reads real-time I/O queue depth and read/write operations per second for each logical disk.',
          ru: 'Показывает текущую длину очереди диска и число операций чтения/записи в секунду по каждому логическому диску.'
        }
      }
    ],
    troubleshooting: {
      en: 'High `CurrentDiskQueueLength` (>2 per spindle/NVMe queue) with slow apps signals I/O saturation or a failing drive.',
      ru: 'Высокая очередь диска (`CurrentDiskQueueLength`) при торможении программ указывает на перегрузку или деградацию накопителя.'
    },
    enterpriseContext: {
      en: 'Understanding IRPs explains how Process Monitor sees every single file open, read, write, and `ACCESS DENIED` result.',
      ru: 'Понимание IRP объясняет, как Process Monitor перехватывает каждое открытие, чтение, запись и ошибку доступа к файлам.'
    }
  },
  {
    id: 'io-fltmgr',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-io',
    badge: '2 · Minifilters',
    title: { en: '2. Filter Manager (fltmgr.sys / AV & EDR)', ru: '2. Диспетчер фильтров (fltmgr.sys / Антивирус)' },
    shortSubtitle: {
      en: 'Ordered altitude stack where Defender, EDR, backup & Process Monitor inspect file I/O',
      ru: 'Упорядоченный стек высот, где Defender, EDR, бэкап и Process Monitor проверяют файловые операции'
    },
    purpose: {
      en: 'Lets security, compression, encryption, and monitoring minifilter drivers safely intercept file operations before they hit NTFS.',
      ru: 'Позволяет минифильтрам антивирусов, шифрования и мониторинга безопасно проверять файловые операции до обращения к NTFS.'
    },
    architecturalPosition: {
      en: 'Step 2 of the Storage stack: sits directly above `ntfs.sys` in Kernel Mode.',
      ru: 'Шаг 2 стека хранения: находится в режиме ядра непосредственно над `ntfs.sys`.'
    },
    components: ['fltmgr.sys', 'WdFilter.sys (Microsoft Defender)', 'Altitude Ordering', 'PROCMON24.sys'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\fltmgr.sys'],
    relatedNodeIds: ['io-irp', 'io-ntfs', 'drivers-hal'],
    practiceCommands: [
      {
        id: 'io-fltmgr-drv',
        title: { en: 'Check Filter Manager & Defender filter drivers', ru: 'Проверить драйверы fltmgr и Defender' },
        command: 'Get-CimInstance Win32_SystemDriver | Where-Object {$_.Name -match "fltmgr|wdfilter|ntfs|volmgr"} | Select-Object Name, State, StartMode, PathName | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Verifies that the core storage filter and filesystem kernel drivers are running.',
          ru: 'Проверяет статус ключевых драйверов фильтрации и файловой системы в ядре.'
        }
      }
    ],
    troubleshooting: {
      en: 'Conflicting antivirus minifilters (e.g. two AV products installed together) severely slow down builds, databases, and file opens.',
      ru: 'Конфликт двух антивирусных минифильтров резко замедляет открытие файлов, сборки проектов и работу БД.'
    },
    enterpriseContext: {
      en: 'Enterprise exclusion policies for SQL/IIS/build folders exist specifically to reduce `WdFilter.sys` / EDR minifilter overhead.',
      ru: 'Исключения антивируса для папок БД и сборок нужны именно для снижения нагрузки на минифильтры `fltmgr.sys`.'
    }
  },
  {
    id: 'io-ntfs',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-io',
    badge: '3 · File System',
    title: { en: '3. NTFS Driver (ntfs.sys, MFT & Journal)', ru: '3. Драйвер NTFS (ntfs.sys, MFT и журнал)' },
    shortSubtitle: {
      en: 'Master File Table ($MFT), NTFS ACLs, hardlinks (WinSxS), Alternate Data Streams & USN Journal',
      ru: 'Таблица MFT, права доступа ACL, жёсткие ссылки (WinSxS), потоки ADS и журнал транзакций'
    },
    purpose: {
      en: 'Maps hierarchical paths and security descriptors onto logical volume clusters with crash-safe metadata journaling.',
      ru: 'Преобразует пути файлов и права доступа ACL в кластеры тома с защитой целостности метаданных через журнал.'
    },
    architecturalPosition: {
      en: 'Step 3 of the Storage stack: translates file operations into logical volume sector offsets.',
      ru: 'Шаг 3 стека хранения: переводит операции с файлами в смещения секторов логического тома.'
    },
    components: ['ntfs.sys', '$MFT (Master File Table)', 'USN Change Journal', 'NTFS ACLs & Reparse Points / Hardlinks'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\ntfs.sys'],
    relatedNodeIds: ['io-fltmgr', 'io-volmgr', 'phys-volume', 'fs-winsxs'],
    practiceCommands: [
      {
        id: 'io-ntfs-vols',
        title: { en: 'Inspect mounted volumes, NTFS health & free space', ru: 'Смонтированные тома, NTFS и свободное место' },
        command: 'Get-Volume | Where-Object {$_.FileSystem} | Select-Object DriveLetter, FileSystemLabel, FileSystem, HealthStatus, @{N="FreeGB";E={[math]::Round($_.SizeRemaining/1GB,1)}}, @{N="TotalGB";E={[math]::Round($_.Size/1GB,1)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Lists every formatted volume (including hidden FAT32 EFI volumes) with health status and capacity.',
          ru: 'Показывает все отформатированные тома (включая скрытый EFI), их статус здоровья и свободное место.'
        }
      }
    ],
    troubleshooting: {
      en: 'A full system volume (<5% free) degrades NTFS performance, breaks Windows Update, and prevents log/temp file writes.',
      ru: 'Заполнение системного тома свыше 95% замедляет NTFS, ломает Windows Update и мешает записи журналов/кэша.'
    },
    enterpriseContext: {
      en: 'NTFS hardlinks power WinSxS, Junctions/Symlinks power profile compatibility, and NTFS ACLs govern corporate file shares.',
      ru: 'Жёсткие ссылки NTFS лежат в основе WinSxS, а NTFS ACL управляют доступом на корпоративных файловых серверах.'
    }
  },
  {
    id: 'io-volmgr',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-io',
    badge: '4 · Volume Layer',
    title: { en: '4. Volume Manager & BitLocker (volmgr.sys)', ru: '4. Диспетчер томов и BitLocker (volmgr.sys)' },
    shortSubtitle: {
      en: 'Abstracts partitions into Volume GUIDs, handles Shadow Copies (VSS) & BitLocker (fvevol.sys)',
      ru: 'Объединяет разделы в Volume GUID, обслуживает теневые копии (VSS) и шифрование BitLocker'
    },
    purpose: {
      en: 'Presents logical volumes (`\\\\?\\Volume{GUID}\\`) independently of physical disk layout and transparently integrates volume encryption and snapshots.',
      ru: 'Представляет логические тома независимо от разметки диска и прозрачно встраивает шифрование BitLocker и теневые копии VSS.'
    },
    architecturalPosition: {
      en: 'Step 4 of the Storage stack: sits between `ntfs.sys` and the physical disk driver (`disk.sys`).',
      ru: 'Шаг 4 стека хранения: связывает `ntfs.sys` с драйвером физического диска (`disk.sys`).'
    },
    components: ['volmgr.sys', 'fvevol.sys (BitLocker)', 'volsnap.sys (Volume Shadow Copy)', 'mountmgr.sys'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\volmgr.sys', 'C:\\Windows\\System32\\drivers\\volsnap.sys'],
    relatedNodeIds: ['io-ntfs', 'io-disk', 'phys-volume', 'phys-drive-letter'],
    practiceCommands: [
      {
        id: 'io-vol-guids',
        title: { en: 'Inspect Volume GUIDs & Mount Points', ru: 'Тома, Volume GUID и точки монтирования' },
        command: 'Get-CimInstance Win32_Volume | Select-Object DriveLetter, Label, FileSystem, @{N="FreeGB";E={[math]::Round($_.FreeSpace/1GB,1)}}, DeviceID | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows the underlying Volume GUIDs managed by volmgr.sys and mountmgr.sys.',
          ru: 'Показывает внутренние Volume GUID, которыми управляют volmgr.sys и mountmgr.sys.'
        }
      }
    ],
    troubleshooting: {
      en: 'Backup failures on Windows Server often trace back to VSS writers (`volsnap.sys`) rather than the disk itself.',
      ru: 'Ошибки резервного копирования на Windows часто связаны с теневыми копиями VSS (`volsnap.sys`), а не с самим диском.'
    },
    enterpriseContext: {
      en: 'BitLocker (`fvevol.sys`) encrypts every sector transparently below NTFS, protecting lost laptops and decommissioned drives.',
      ru: 'BitLocker (`fvevol.sys`) шифрует секторы прозрачно ниже NTFS, защищая данные на ноутбуках и дисках.'
    }
  },
  {
    id: 'io-disk',
    view: 'architecture',
    layer: 'hardware',
    parentId: 'exec-io',
    badge: '5 · Disk & Bus',
    title: { en: '5. Disk Driver & Storage Controller (NVMe / AHCI)', ru: '5. Драйвер диска и контроллер (NVMe / AHCI)' },
    shortSubtitle: {
      en: 'disk.sys + stornvme.sys / storahci.sys talking directly to SSD/HDD hardware & SMART health',
      ru: 'disk.sys + stornvme.sys / storahci.sys — прямой обмен с SSD/HDD и телеметрия SMART'
    },
    purpose: {
      en: 'Issues raw block read/write commands over PCIe NVMe, SATA AHCI, or SAS/RAID controllers to physical flash or platters.',
      ru: 'Передаёт блочные команды чтения/записи по шинам PCIe NVMe, SATA AHCI или RAID на физический накопитель.'
    },
    architecturalPosition: {
      en: 'Step 5 of the Storage stack: bottom kernel-to-hardware boundary.',
      ru: 'Шаг 5 стека хранения: нижняя граница между драйверами ядра и физическим накопителем.'
    },
    components: ['disk.sys', 'stornvme.sys (NVMe)', 'storahci.sys (SATA)', 'PhysicalDisk Health / SMART'],
    fileLocations: ['C:\\Windows\\System32\\drivers\\disk.sys', 'C:\\Windows\\System32\\drivers\\stornvme.sys'],
    relatedNodeIds: ['io-volmgr', 'phys-disk', 'drivers-hal'],
    practiceCommands: [
      {
        id: 'io-phys-disks',
        title: { en: 'Inspect Physical Disks, Bus Type & Health', ru: 'Физические диски, шина (NVMe/SATA) и здоровье' },
        command: 'Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, HealthStatus, OperationalStatus, @{N="SizeGB";E={[math]::Round($_.Size/1GB,1)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Queries Windows Storage Management API for real disk media type (SSD/HDD), bus type (NVMe/SATA/USB), and health.',
          ru: 'Показывает тип накопителя (SSD/HDD), интерфейс (NVMe/SATA/USB), объём и статус здоровья каждого диска.'
        }
      }
    ],
    troubleshooting: {
      en: 'Event IDs `7`, `51`, `129`, `153` in System Event Log (`disk` / `stornvme` / `storahci`) are early warnings of failing SSDs/cables.',
      ru: 'События `7`, `51`, `129`, `153` в журнале System от `disk` / `stornvme` — ранние признаки проблем с SSD или кабелем SATA.'
    },
    enterpriseContext: {
      en: 'Proactively watching `HealthStatus`, `MediaType`, and controller Event IDs prevents sudden data loss on workstations and servers.',
      ru: 'Регулярный контроль `HealthStatus` и событий контроллера помогает заменить деградирующий диск до потери данных.'
    }
  },

  // =========================================================================
  // LEVEL 3 DEEP-DIVE: REGISTRY HIVES (`parentId: 'exec-cfg'`)
  // =========================================================================
  {
    id: 'reg-roots',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'exec-cfg',
    badge: '1 · Logical Roots',
    title: { en: '1. Logical Root Keys (HKLM / HKCU / HKCR)', ru: '1. Логические корневые ветки (HKLM / HKCU / HKCR)' },
    shortSubtitle: {
      en: 'HKLM = machine-wide; HKCU = current user; HKCR = merged view of file associations',
      ru: 'HKLM — настройки всего ПК; HKCU — текущего пользователя; HKCR — объединённый вид ассоциаций'
    },
    purpose: {
      en: 'Presents a unified hierarchical tree of keys and typed values (`REG_SZ`, `REG_DWORD`, `REG_BINARY`) to apps, services, and admins.',
      ru: 'Предоставляет единое дерево ключей и типизированных параметров (`REG_SZ`, `REG_DWORD`, `REG_BINARY`) для ОС и программ.'
    },
    architecturalPosition: {
      en: 'Step 1 of the Registry architecture: note that `HKCU` and `HKCR` are symbolic links/views into `HKU\\<SID>` and `HKLM\\SOFTWARE\\Classes`.',
      ru: 'Шаг 1 архитектуры реестра: `HKCU` — это ссылка на `HKU\\<SID>`, а `HKCR` — объединённое представление `HKLM` и `HKCU` Classes.'
    },
    components: ['HKEY_LOCAL_MACHINE (HKLM)', 'HKEY_CURRENT_USER (HKCU)', 'HKEY_USERS (HKU)', 'HKEY_CLASSES_ROOT (HKCR)'],
    fileLocations: ['regedit.exe', 'PowerShell HKLM:\\ and HKCU:\\ providers'],
    relatedNodeIds: ['reg-cm', 'reg-user-hive', 'exec-cfg'],
    networkLinks: [
      {
        technology: 'Registry Quick-Jumps',
        label: { en: 'Open Curated Registry Jumps in Windows Tools', ru: 'Открыть быстрые переходы в реестр' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'reg-os-version',
        title: { en: 'Read OS Edition & Build from HKLM\\SOFTWARE', ru: 'Версия и сборка Windows в HKLM\\SOFTWARE' },
        command: 'Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" | Select-Object ProductName, EditionID, DisplayVersion, CurrentBuild, UBR',
        shell: 'powershell',
        explanation: {
          en: 'Safely reads Windows edition, feature release, and patch revision (UBR) from the Registry.',
          ru: 'Безопасно считывает редакцию, версию и номер патча (UBR) Windows из реестра.'
        }
      }
    ],
    troubleshooting: {
      en: 'Always check whether a setting is read from `HKLM` (all users) or `HKCU` (only your account) — and remember `Policies` overrides user preferences.',
      ru: 'Всегда проверяйте, читается параметр из `HKLM` (весь ПК) или `HKCU` (только ваш профиль), и не перекрыт ли он веткой `Policies`.'
    },
    enterpriseContext: {
      en: 'Every Windows admin uses `HKLM:\\` and `HKCU:\\` in PowerShell scripts for fast read-only compliance auditing.',
      ru: 'Системные администраторы используют `HKLM:\\` и `HKCU:\\` в PowerShell для быстрого аудита настроек станций.'
    }
  },
  {
    id: 'reg-cm',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-cfg',
    badge: '2 · Kernel Engine',
    title: { en: '2. Configuration Manager (Kernel)', ru: '2. Диспетчер конфигурации ядра' },
    shortSubtitle: {
      en: 'Mounts binary hive files into memory, enforces Registry ACLs & writes transaction logs (.LOG1/.LOG2)',
      ru: 'Монтирует файлы кустов в память, проверяет права ACL и ведёт транзакционные логи (.LOG1/.LOG2)'
    },
    purpose: {
      en: 'Maps on-disk binary hive files into the live Registry namespace, caches lookups in paged pool, and protects writes against power-loss corruption.',
      ru: 'Монтирует бинарные файлы кустов в единое дерево реестра, кэширует чтение и защищает запись от сбоя питания транзакциями.'
    },
    architecturalPosition: {
      en: 'Step 2 of the Registry architecture: core component of `ntoskrnl.exe` backed by `Control\\hivelist`.',
      ru: 'Шаг 2 архитектуры реестра: встроенный компонент `ntoskrnl.exe`, ведущий таблицу смонтированных кустов `Control\\hivelist`.'
    },
    components: ['Configuration Manager', 'Control\\hivelist', 'Transaction Logs (.LOG1 / .LOG2)', 'Volatile keys (HKLM\\HARDWARE)'],
    fileLocations: ['HKLM\\SYSTEM\\CurrentControlSet\\Control\\hivelist'],
    relatedNodeIds: ['reg-roots', 'reg-sys-hives', 'reg-user-hive'],
    practiceCommands: [
      {
        id: 'reg-hivelist',
        title: { en: 'Inspect live Kernel Registry Hivelist', ru: 'Таблица смонтированных кустов реестра (hivelist)' },
        command: '(Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\hivelist").PSObject.Properties | Where-Object {$_.Name -like "\\REGISTRY*"} | Select-Object Name, Value | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Reveals the exact mapping between every mounted kernel registry path and its physical hive file on disk.',
          ru: 'Показывает точное соответствие между каждой смонтированной веткой реестра и её физическим файлом на диске.'
        }
      }
    ],
    troubleshooting: {
      en: '`HKLM\\HARDWARE` is volatile (rebuilt fresh in RAM on every boot) — that is why it has no file in `System32\\config`.',
      ru: 'Ветка `HKLM\\HARDWARE` энергозависима и строится в RAM заново при каждой загрузке — у неё нет файла на диске.'
    },
    enterpriseContext: {
      en: 'Because Configuration Manager locks live hive files exclusively, you cannot copy `SYSTEM` or `SAM` with normal Explorer copy.',
      ru: 'Поскольку ядро эксклюзивно блокирует открытые кусты, файлы `SYSTEM` и `SAM` нельзя просто скопировать в работающей ОС.'
    }
  },
  {
    id: 'reg-sys-hives',
    view: 'architecture',
    layer: 'kernel-mode',
    parentId: 'exec-cfg',
    badge: '3 · System Hives',
    title: { en: '3. System Hives (System32\\config)', ru: '3. Системные кусты (System32\\config)' },
    shortSubtitle: {
      en: 'SYSTEM (drivers/services/TCP-IP), SOFTWARE (OS/apps), SAM (local accounts), SECURITY (LSA)',
      ru: 'SYSTEM (службы/драйверы/сеть), SOFTWARE (ОС/ПО), SAM (локальные учётные записи), SECURITY'
    },
    purpose: {
      en: 'Stores the persistent binary files that hold machine-wide hardware, service, network, installed software, and local security databases.',
      ru: 'Хранит бинарные файлы с конфигурацией оборудования, служб, сети, установленных программ и локальной базы учётных записей.'
    },
    architecturalPosition: {
      en: 'Step 3 of the Registry architecture: physical files inside `C:\\Windows\\System32\\config`.',
      ru: 'Шаг 3 архитектуры реестра: физические файлы внутри `C:\\Windows\\System32\\config`.'
    },
    components: ['SYSTEM (HKLM\\SYSTEM)', 'SOFTWARE (HKLM\\SOFTWARE)', 'SAM (HKLM\\SAM)', 'SECURITY (HKLM\\SECURITY)'],
    fileLocations: ['C:\\Windows\\System32\\config\\SYSTEM', 'C:\\Windows\\System32\\config\\SOFTWARE', 'C:\\Windows\\System32\\config\\SAM'],
    relatedNodeIds: ['reg-cm', 'fs-config', 'svc-registry'],
    practiceCommands: [
      {
        id: 'reg-ccs-select',
        title: { en: 'Check active ControlSet (Current vs LastKnownGood)', ru: 'Активный ControlSet (Current / LastKnownGood)' },
        command: 'Get-ItemProperty "HKLM:\\SYSTEM\\Select" | Select-Object Current, Default, Failed, LastKnownGood',
        shell: 'powershell',
        explanation: {
          en: 'Shows which numbered ControlSet (e.g. ControlSet001) backs `CurrentControlSet` right now.',
          ru: 'Показывает, какой именно `ControlSet00x` сейчас подключён как `CurrentControlSet`.'
        }
      }
    ],
    troubleshooting: {
      en: '`SYSTEM` is loaded by `winload.efi` BEFORE the kernel starts — a corrupt `SYSTEM` hive causes immediate boot failure.',
      ru: 'Куст `SYSTEM` загружается ещё `winload.efi` до старта ядра — его повреждение сразу останавливает загрузку Windows.'
    },
    enterpriseContext: {
      en: 'SAM and SECURITY hives are protected even from local Administrators (readable only by SYSTEM) to guard password hashes.',
      ru: 'Кусты SAM и SECURITY защищены даже от локального администратора (доступ только у SYSTEM) для защиты хэшей паролей.'
    }
  },
  {
    id: 'reg-user-hive',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'exec-cfg',
    badge: '4 · User Hive',
    title: { en: '4. User Profile Hive (NTUSER.DAT)', ru: '4. Пользовательский куст (NTUSER.DAT)' },
    shortSubtitle: {
      en: 'Per-user HKCU settings stored in C:\\Users\\<User>\\NTUSER.DAT & UsrClass.dat',
      ru: 'Личные настройки HKCU в C:\\Users\\<User>\\NTUSER.DAT и AppData\\Local\\...\\UsrClass.dat'
    },
    purpose: {
      en: 'Keeps every user’s desktop preferences, environment variables, mapped drives, and per-user app settings isolated from other accounts.',
      ru: 'Изолирует настройки рабочего стола, переменные среды, сетевые диски и параметры программ каждого пользователя.'
    },
    architecturalPosition: {
      en: 'Step 4 of the Registry architecture: mounted automatically when a user logs on and unloaded on sign-out.',
      ru: 'Шаг 4 архитектуры реестра: автоматически монтируется при входе пользователя и выгружается при выходе.'
    },
    components: ['NTUSER.DAT (HKCU)', 'UsrClass.dat (HKCU\\Software\\Classes)', 'ProfileList (HKLM\\...\\ProfileList)'],
    fileLocations: ['C:\\Users\\<User>\\NTUSER.DAT', 'C:\\Users\\<User>\\AppData\\Local\\Microsoft\\Windows\\UsrClass.dat'],
    relatedNodeIds: ['reg-cm', 'reg-roots', 'fs-users'],
    practiceCommands: [
      {
        id: 'reg-ntuser-info',
        title: { en: 'Inspect current user NTUSER.DAT size & timestamp', ru: 'Размер и дата изменения NTUSER.DAT' },
        command: 'Get-Item -Force "$env:USERPROFILE\\NTUSER.DAT" | Select-Object FullName, @{N="MB";E={[math]::Round($_.Length/1MB,2)}}, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Checks the real on-disk size and last write time of your personal HKCU Registry hive.',
          ru: 'Показывает реальный размер на диске и время последнего обновления вашего куста реестра HKCU.'
        }
      }
    ],
    troubleshooting: {
      en: 'The classic "You have been signed in with a temporary profile" error happens when Windows cannot mount `NTUSER.DAT` or `ProfileList` has a `.bak` entry.',
      ru: 'Классическая ошибка «Вход с временным профилем» возникает при сбое монтирования `NTUSER.DAT` или наличии `.bak` в `ProfileList`.'
    },
    enterpriseContext: {
      en: 'In domain/VDI environments, keeping `NTUSER.DAT` clean prevents slow user logons.',
      ru: 'В корпоративных сетях и VDI чистота `NTUSER.DAT` напрямую влияет на скорость входа пользователя в систему.'
    }
  },
  {
    id: 'reg-policies',
    view: 'architecture',
    layer: 'user-mode',
    parentId: 'exec-cfg',
    badge: '5 · GPO & Tools',
    title: { en: '5. Policies (GPO / MDM) & Diagnostics', ru: '5. Политики (GPO / MDM) и диагностика' },
    shortSubtitle: {
      en: 'Policies subtrees override user settings; inspect safely via PowerShell or Regedit quick-jumps',
      ru: 'Ветки Policies перекрывают пользовательские настройки; безопасный просмотр через PowerShell и Regedit'
    },
    purpose: {
      en: 'Centralizes administrative enforcement (Group Policy / Intune MDM) inside dedicated `Policies` branches that regular users cannot modify.',
      ru: 'Хранит корпоративные ограничения (GPO / MDM) в защищённых ветках `Policies`, которые обычный пользователь не может изменить.'
    },
    architecturalPosition: {
      en: 'Step 5 of the Registry architecture: administrative overlay evaluated with higher priority than standard app keys.',
      ru: 'Шаг 5 архитектуры реестра: административный слой, имеющий приоритет над обычными настройками программ.'
    },
    components: ['HKLM\\SOFTWARE\\Policies', 'HKCU\\Software\\Policies', 'regedit.exe', 'gpresult /r'],
    fileLocations: ['HKLM\\SOFTWARE\\Policies\\Microsoft', 'HKCU\\Software\\Policies\\Microsoft'],
    relatedNodeIds: ['reg-roots', 'reg-sys-hives', 'fw-mgmt'],
    networkLinks: [
      {
        technology: 'Regedit Quick-Jumps',
        label: { en: 'Open Windows Tools Registry Hub', ru: 'Открыть хаб реестра в Windows Tools' },
        target: 'windows-tools'
      }
    ],
    practiceCommands: [
      {
        id: 'reg-uac-policy',
        title: { en: 'Read UAC & System Policy flags (read-only)', ru: 'Проверить флаги UAC и политик (read-only)' },
        command: 'Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" | Select-Object EnableLUA, ConsentPromptBehaviorAdmin, PromptOnSecureDesktop',
        shell: 'powershell',
        explanation: {
          en: 'Inspects the exact Registry policy values that govern Windows UAC behavior.',
          ru: 'Показывает точные параметры реестра, управляющие поведением UAC в Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'When a Windows setting shows "Some settings are managed by your organization", the cause is almost always a key under `...\\Policies\\`.',
      ru: 'Надпись «Некоторыми параметрами управляет ваша организация» почти всегда вызвана ключом внутри ветки `...\\Policies\\`.'
    },
    enterpriseContext: {
      en: 'Understanding `Policies` keys lets you diagnose GPO/Intune conflicts in seconds without guessing.',
      ru: 'Знание веток `Policies` позволяет за секунды находить конфликты групповых политик GPO и Intune.'
    }
  },

  // =========================================================================
  // PHYSICAL & STORAGE VIEW (Section 6.1)
  // =========================================================================
  {
    id: 'phys-firmware',
    view: 'physical',
    layer: 'hardware',
    hasDrilldown: true,
    badge: 'Pre-OS · Boot Flow',
    title: { en: 'Motherboard & UEFI / BIOS', ru: 'Материнская плата и UEFI / BIOS' },
    shortSubtitle: {
      en: 'POST hardware initialization, ACPI tables, Secure Boot, UEFI Boot Manager',
      ru: 'Инициализация POST, таблицы ACPI, Secure Boot, загрузка UEFI Boot Manager'
    },
    purpose: {
      en: 'Initializes CPU, RAM, and PCIe controllers on power-on, then hands off boot control to Windows Boot Manager on the EFI partition.',
      ru: 'Инициализирует CPU, RAM и контроллеры при включении, затем передаёт управление загрузчику Windows на разделе EFI.'
    },
    architecturalPosition: {
      en: 'Runs before Windows starts; exposes hardware layout via ACPI/SMBIOS to Windows HAL and drivers.',
      ru: 'Работает до запуска Windows; передаёт карту оборудования через ACPI/SMBIOS слою HAL и драйверам.'
    },
    components: ['UEFI Firmware', 'Secure Boot', 'TPM 2.0', 'ACPI / SMBIOS Tables', 'PCIe Root Complex'],
    fileLocations: ['Motherboard SPI Flash / UEFI NVRAM'],
    relatedNodeIds: ['phys-disk', 'phys-partitions', 'hardware-layer'],
    practiceCommands: [
      {
        id: 'phys-bios-info',
        title: { en: 'Inspect BIOS/UEFI firmware info', ru: 'Информация о прошивке BIOS/UEFI' },
        command: 'Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion, ReleaseDate',
        shell: 'powershell',
        explanation: {
          en: 'Reads motherboard firmware vendor, version, and release date.',
          ru: 'Считывает производителя, версию и дату выпуска прошивки материнской платы.'
        }
      }
    ],
    troubleshooting: {
      en: 'UEFI vs Legacy CSM mismatch, disabled AHCI/NVMe mode, or wrong boot order prevents Windows from locating bootmgfw.efi.',
      ru: 'Несоответствие режима UEFI/Legacy CSM, смена режима контроллера или порядка загрузки не дают найти загрузчик Windows.'
    },
    enterpriseContext: {
      en: 'UEFI + Secure Boot + TPM 2.0 are baseline requirements for BitLocker encryption and Windows 11 corporate deployments.',
      ru: 'UEFI + Secure Boot + TPM 2.0 — базовые требования для BitLocker и развёртывания корпоративных станций Windows 11.'
    }
  },
  {
    id: 'phys-disk',
    view: 'physical',
    layer: 'storage-chain',
    badge: 'Step 1 · Hardware',
    title: { en: 'Physical Disk (SSD / HDD / NVMe)', ru: 'Физический диск (SSD / HDD / NVMe)' },
    shortSubtitle: {
      en: 'Raw block storage device (Disk 0, Disk 1) — no files or drive letters yet',
      ru: 'Сырое блочное устройство (Диск 0, Диск 1) — ещё без файлов и букв дисков'
    },
    purpose: {
      en: 'Represents the actual physical storage hardware exposed to Windows as numbered raw disks (Disk 0, Disk 1).',
      ru: 'Представляет реальный физический накопитель, видимый системе как пронумерованное устройство (Disk 0, Disk 1).'
    },
    architecturalPosition: {
      en: 'Step 1 of the Storage Hierarchy: Physical Disk → Partition Table (GPT/MBR) → Partition → Logical Volume → Drive Letter.',
      ru: 'Шаг 1 цепочки хранения: Физический диск → Таблица разделов (GPT/MBR) → Раздел → Логический том → Буква диска.'
    },
    components: ['NVMe / SATA / SAS Drive', 'Storage Controller Driver (stornvme.sys / storahci.sys)', 'disk.sys'],
    fileLocations: ['\\\\.\\PhysicalDrive0', 'C:\\Windows\\System32\\drivers\\disk.sys'],
    relatedNodeIds: ['phys-gpt-mbr', 'phys-firmware', 'drivers-hal'],
    practiceCommands: [
      {
        id: 'phys-get-disk',
        title: { en: 'List physical disks & partition style', ru: 'Список физических дисков и тип разметки' },
        command: 'Get-Disk | Select-Object Number, FriendlyName, PartitionStyle, OperationalStatus, @{N="SizeGB";E={[math]::Round($_.Size/1GB,1)}}',
        shell: 'powershell',
        explanation: {
          en: 'Lists every physical disk attached to this PC with its GPT/MBR style and total capacity.',
          ru: 'Показывает все физические диски на этом ПК, их стиль разметки (GPT/MBR) и полный объём.'
        }
      }
    ],
    troubleshooting: {
      en: 'A physical disk can be healthy while a partition is corrupted — or vice versa (SMART/controller errors affect all partitions on the disk).',
      ru: 'Физический диск может быть исправен при сбое раздела — и наоборот: сбой контроллера или SMART затрагивает все разделы диска.'
    },
    enterpriseContext: {
      en: 'On servers (RAID/SAN), a single Windows "Physical Disk" may actually be a virtual disk presented by a hardware RAID controller.',
      ru: 'На серверах с RAID/SAN один «физический диск» в Windows часто является виртуальным LUN от аппаратного RAID-контроллера.'
    }
  },
  {
    id: 'phys-gpt-mbr',
    view: 'physical',
    layer: 'storage-chain',
    badge: 'Step 2 · Layout',
    title: { en: 'Partition Table (GPT vs MBR)', ru: 'Таблица разделов (GPT и MBR)' },
    shortSubtitle: {
      en: 'Defines how raw disk sectors are divided into distinct partitions',
      ru: 'Определяет, как сырые секторы диска разбиты на отдельные разделы'
    },
    purpose: {
      en: 'Stores the map of where each partition starts and ends on the physical disk. Modern Windows uses GPT (GUID Partition Table).',
      ru: 'Хранит карту границ каждого раздела на физическом диске. Современная Windows использует GPT (GUID Partition Table).'
    },
    architecturalPosition: {
      en: 'Step 2 of Storage Hierarchy: sits at the beginning (and backup at the end for GPT) of the physical disk.',
      ru: 'Шаг 2 цепочки хранения: располагается в начале диска (а для GPT ещё и с резервной копией в конце диска).'
    },
    components: ['GPT (UEFI, >2 TB, up to 128 partitions, redundant header)', 'MBR (Legacy BIOS, 2 TB limit, 4 primary partitions)'],
    fileLocations: ['LBA 0 (Protective MBR)', 'LBA 1–33 (Primary GPT Header & Entries)'],
    relatedNodeIds: ['phys-disk', 'phys-partitions'],
    practiceCommands: [
      {
        id: 'phys-part-style',
        title: { en: 'Verify GPT vs MBR per disk', ru: 'Проверить GPT или MBR на дисках' },
        command: 'Get-Disk | Format-Table Number, FriendlyName, PartitionStyle, NumberOfPartitions -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows whether each physical disk uses modern GPT or legacy MBR.',
          ru: 'Показывает, использует ли каждый диск современную разметку GPT или устаревшую MBR.'
        }
      }
    ],
    troubleshooting: {
      en: 'Windows 11 upgrades and UEFI Secure Boot require GPT; mbr2gpt exists specifically for legacy migrations.',
      ru: 'Для UEFI Secure Boot и Windows 11 требуется разметка GPT; несовпадение стиля разметки блокирует загрузку.'
    },
    enterpriseContext: {
      en: 'Standardizing on UEFI + GPT simplifies imaging, disks larger than 2 TB, and automated BitLocker provisioning.',
      ru: 'Стандартизация на UEFI + GPT упрощает работу с дисками свыше 2 ТБ, образами систем и развёртыванием BitLocker.'
    }
  },
  {
    id: 'phys-partitions',
    view: 'physical',
    layer: 'storage-chain',
    badge: 'Step 3 · Slices',
    title: { en: 'Partitions (EFI, MSR, Primary, Recovery)', ru: 'Разделы (EFI, MSR, Основной, Recovery)' },
    shortSubtitle: {
      en: 'Contiguous disk regions — EFI System (FAT32), Windows OS, and WinRE',
      ru: 'Непрерывные области диска — системный EFI (FAT32), основной Windows и WinRE'
    },
    purpose: {
      en: 'Separates boot firmware files (EFI System Partition), OS data (Primary), and recovery environment (WinRE) on the same disk.',
      ru: 'Изолирует файлы загрузчика (EFI System Partition), основную ОС и среду восстановления (WinRE) на одном диске.'
    },
    architecturalPosition: {
      en: 'Step 3 of Storage Hierarchy: partitions are slices of a disk; system partitions (EFI/Recovery) intentionally have NO drive letter.',
      ru: 'Шаг 3 цепочки хранения: разделы — это «нарезка» диска; служебные разделы (EFI, MSR, Recovery) намеренно не имеют буквы диска.'
    },
    components: ['EFI System Partition (ESP, FAT32, bootmgfw.efi + BCD)', 'MSR (Microsoft Reserved)', 'Basic Data Partition (OS)', 'WinRE Recovery Partition'],
    fileLocations: ['EFI\\Microsoft\\Boot\\bootmgfw.efi', 'EFI\\Microsoft\\Boot\\BCD'],
    relatedNodeIds: ['phys-gpt-mbr', 'phys-volume', 'phys-firmware'],
    practiceCommands: [
      {
        id: 'phys-list-partitions',
        title: { en: 'List partitions across all disks', ru: 'Показать разделы на всех дисках' },
        command: 'Get-Partition | Select-Object DiskNumber, PartitionNumber, DriveLetter, Type, @{N="SizeGB";E={[math]::Round($_.Size/1GB,2)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows all partitions including hidden EFI System, Reserved, and Recovery partitions without drive letters.',
          ru: 'Показывает все разделы, включая скрытые EFI System, Reserved и Recovery без буквы диска.'
        }
      }
    ],
    troubleshooting: {
      en: 'Accidentally deleting the 100 MB EFI partition makes Windows unbootable even though all files on C:\\ are intact.',
      ru: 'Удаление 100-мегабайтного раздела EFI делает Windows незагружаемой, даже если сам раздел C:\\ полностью цел.'
    },
    enterpriseContext: {
      en: 'Explains why Windows Update sometimes fails to patch WinRE when the Recovery partition is too small.',
      ru: 'Объясняет частые ошибки Windows Update при обновлении среды WinRE из-за нехватки места на разделе восстановления.'
    }
  },
  {
    id: 'phys-volume',
    view: 'physical',
    layer: 'storage-chain',
    badge: 'Step 4 · File System',
    title: { en: 'Logical Volume & File System (NTFS)', ru: 'Логический том и файловая система (NTFS)' },
    shortSubtitle: {
      en: 'Formatted storage container with NTFS metadata, MFT, permissions & journaling',
      ru: 'Отформатированный том с файловой системой NTFS, таблицей MFT, правами ACL и журналом'
    },
    purpose: {
      en: 'Organizes raw sectors into files, directories, NTFS security descriptors (ACL), compression, and crash-resilient journaling.',
      ru: 'Превращает сырые секторы в файлы, папки, права доступа NTFS (ACL), символьные ссылки и журналируемую структуру.'
    },
    architecturalPosition: {
      en: 'Step 4 of Storage Hierarchy: a Volume is created inside a partition (or across disks) and formatted with NTFS, FAT32, or ReFS.',
      ru: 'Шаг 4 цепочки хранения: том создаётся внутри раздела и форматируется в NTFS, FAT32 или ReFS.'
    },
    components: ['Volume Manager (volmgr.sys)', 'NTFS (ntfs.sys)', 'MFT (Master File Table)', 'USN Journal'],
    fileLocations: ['\\\\?\\Volume{GUID}\\', 'C:\\Windows\\System32\\drivers\\ntfs.sys'],
    relatedNodeIds: ['phys-partitions', 'phys-drive-letter', 'exec-io'],
    practiceCommands: [
      {
        id: 'phys-volumes',
        title: { en: 'List all volumes including hidden ones', ru: 'Все тома, включая скрытые (без буквы)' },
        command: 'Get-Volume | Select-Object DriveLetter, FileSystemLabel, FileSystem, DriveType, HealthStatus, @{N="SizeGB";E={[math]::Round($_.Size/1GB,2)}} | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Demonstrates that volumes exist independently of drive letters (e.g. FAT32 EFI volume has no letter).',
          ru: 'Наглядно показывает, что тома существуют независимо от букв дисков (например, системный том FAT32 без буквы).'
        }
      }
    ],
    troubleshooting: {
      en: 'NTFS dirty flags, chkdsk events, or BitLocker lock states operate at the Volume level, not the physical disk level.',
      ru: 'Флаг повреждения NTFS, проверки chkdsk и шифрование BitLocker работают именно на уровне логического тома.'
    },
    enterpriseContext: {
      en: 'Volume Shadow Copy (VSS), NTFS quotas, and ReFS integrity streams are all volume-level capabilities.',
      ru: 'Теневые копии (VSS), квоты NTFS и резервное копирование работают именно на уровне логических томов.'
    }
  },
  {
    id: 'phys-drive-letter',
    view: 'physical',
    layer: 'storage-chain',
    badge: 'Step 5 · Mount Point',
    title: { en: 'Drive Letter / Mount Point (C:\\)', ru: 'Буква диска / Точка монтирования (C:\\)' },
    shortSubtitle: {
      en: 'User-friendly symbolic link mapped by Mount Manager to a Volume GUID',
      ru: 'Удобная символьная ссылка от Mount Manager на конкретный Volume GUID'
    },
    purpose: {
      en: 'Provides a convenient path (like C:\\ or D:\\, or an empty NTFS folder mount) pointing to an underlying Logical Volume.',
      ru: 'Даёт пользователю и программам удобное имя пути (C:\\, D:\\ или папку монтирования), указывающее на логический том.'
    },
    architecturalPosition: {
      en: 'Step 5 of Storage Hierarchy: simply a label/mount point — changing a drive letter does NOT format or move data on the volume.',
      ru: 'Шаг 5 цепочки хранения: это всего лишь метка/точка монтирования — смена буквы не стирает и не перемещает данные тома.'
    },
    components: ['Mount Manager (mountmgr.sys)', 'HKLM\\SYSTEM\\MountedDevices', 'Drive Letters (A–Z) & Folder Mounts'],
    fileLocations: ['HKLM\\SYSTEM\\MountedDevices'],
    relatedNodeIds: ['phys-volume', 'fs-windows'],
    practiceCommands: [
      {
        id: 'phys-mountvol-ps',
        title: { en: 'Map Drive Letters to Volume GUIDs', ru: 'Связь букв дисков с Volume GUID' },
        command: 'Get-CimInstance Win32_Volume | Select-Object DriveLetter, Label, FileSystem, DeviceID | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Reveals the real internal Volume GUID (\\\\?\\Volume{...}\\) behind each familiar drive letter.',
          ru: 'Показывает настоящий внутренний Volume GUID (\\\\?\\Volume{...}\\), скрытый за привычной буквой диска.'
        }
      }
    ],
    troubleshooting: {
      en: 'USB drive letter conflicts or missing letters in Disk Management are purely Mount Manager mapping issues.',
      ru: 'Конфликты букв съёмных дисков или «пропавший» диск без буквы — это задача сопоставления в Mount Manager.'
    },
    enterpriseContext: {
      en: 'On large Windows Servers with >26 storage LUNs, admins mount volumes directly into NTFS folders instead of drive letters.',
      ru: 'На серверах с большим числом томов (>26) администраторы монтируют тома напрямую в папки NTFS вместо букв дисков.'
    }
  },

  // =========================================================================
  // FILE SYSTEM VIEW (Section 6.2)
  // =========================================================================
  {
    id: 'fs-windows',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'C:\\Windows',
    title: { en: 'C:\\Windows (OS Root)', ru: 'C:\\Windows (Корень ОС)' },
    shortSubtitle: {
      en: 'Root directory of the Windows operating system installation',
      ru: 'Корневой каталог установленной операционной системы Windows'
    },
    purpose: {
      en: 'Houses core OS binaries, drivers, servicing store, fonts, logs, and configuration subdirectories.',
      ru: 'Содержит исполняемые файлы ОС, драйверы, хранилище компонентов, журналы и системные подкаталоги.'
    },
    architecturalPosition: {
      en: 'Top-level OS folder on the system volume. No single folder equals a subsystem — subsystems span System32, drivers, config, and Registry.',
      ru: 'Корневая папка ОС. Важно: ни одна функциональная подсистема не живёт в одной папке — её части распределены по System32, drivers, config и реестру.'
    },
    components: ['explorer.exe', 'System32', 'SysWOW64', 'WinSxS', 'Logs', 'SoftwareDistribution'],
    fileLocations: ['C:\\Windows'],
    mappedSubsystems: ['User Environment', 'Windows NT Kernel', 'Windows Update', 'Event Logging'],
    relatedNodeIds: ['fs-system32', 'fs-drivers', 'fs-config', 'fs-winsxs'],
    practiceCommands: [
      {
        id: 'fs-win-dirs',
        title: { en: 'Inspect top-level folders in C:\\Windows', ru: 'Основные папки внутри C:\\Windows' },
        command: 'Get-ChildItem C:\\Windows -Directory | Select-Object -First 20 Name, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Lists core subdirectories inside the Windows installation folder.',
          ru: 'Выводит ключевые подкаталоги внутри папки установки Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Never manually delete files inside C:\\Windows; use built-in tools (DISM, SFC, Disk Cleanup) to repair or reclaim space.',
      ru: 'Никогда не удаляйте файлы вручную из C:\\Windows — используйте штатные DISM, SFC и очистку обновлений.'
    },
    enterpriseContext: {
      en: 'Protected by TrustedInstaller ACLs so even local administrators cannot casually overwrite OS binaries.',
      ru: 'Защищён правами TrustedInstaller, чтобы даже локальный администратор случайно не повредил бинарники ОС.'
    }
  },
  {
    id: 'fs-system32',
    view: 'filesystem',
    layer: 'filesystem',
    badge: '64-bit Core',
    title: { en: 'System32', ru: 'C:\\Windows\\System32' },
    shortSubtitle: {
      en: 'Native 64-bit OS kernel, DLLs, system processes, MMC consoles & CLI tools',
      ru: 'Нативные 64-битные ядро, DLL, системные процессы, оснастки MMC и утилиты'
    },
    purpose: {
      en: 'Stores the primary 64-bit executables and libraries that power User Mode and Kernel Mode on 64-bit Windows.',
      ru: 'Хранит основные 64-битные исполняемые файлы и библиотеки User Mode и Kernel Mode в 64-битной Windows.'
    },
    architecturalPosition: {
      en: 'Historical naming paradox: on 64-bit Windows, System32 holds 64-bit binaries, while SysWOW64 holds 32-bit compatibility binaries.',
      ru: 'Историческая особенность: в 64-битной Windows именно System32 хранит 64-битные файлы, а SysWOW64 — 32-битные.'
    },
    components: ['ntoskrnl.exe', 'ntdll.dll', 'kernel32.dll', 'lsass.exe', 'svchost.exe', 'cmd.exe', 'mmc.exe'],
    fileLocations: ['C:\\Windows\\System32'],
    mappedSubsystems: ['Kernel', 'Windows API', 'System Services', 'Security', 'Networking'],
    relatedNodeIds: ['fs-drivers', 'fs-config', 'fs-syswow64', 'win-api'],
    practiceCommands: [
      {
        id: 'fs-sys32-core',
        title: { en: 'Verify core System32 binaries', ru: 'Проверка ключевых бинарников в System32' },
        command: 'Get-Item C:\\Windows\\System32\\ntoskrnl.exe, C:\\Windows\\System32\\svchost.exe, C:\\Windows\\System32\\lsass.exe | Select-Object Name, Length, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Checks presence and timestamps of fundamental Windows binaries inside System32.',
          ru: 'Проверяет наличие и даты изменения ключевых системных файлов в System32.'
        }
      }
    ],
    troubleshooting: {
      en: 'Corrupted System32 binaries are verified and repaired using `sfc /scannow` backed by the WinSxS Component Store.',
      ru: 'Повреждённые файлы System32 проверяются и восстанавливаются командой `sfc /scannow` из хранилища WinSxS.'
    },
    enterpriseContext: {
      en: 'Security baselines monitor unexpected executable creation inside System32 and verify Microsoft digital signatures.',
      ru: 'Системы безопасности отслеживают появление сторонних файлов в System32 и проверяют цифровые подписи Microsoft.'
    }
  },
  {
    id: 'fs-drivers',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'Kernel .sys',
    title: { en: 'System32\\drivers', ru: 'System32\\drivers (Драйверы ядра)' },
    shortSubtitle: {
      en: 'Kernel-mode drivers (.sys) + etc\\hosts networking config',
      ru: 'Драйверы режима ядра (.sys) + сетевые файлы etc\\hosts'
    },
    purpose: {
      en: 'Contains kernel-mode `.sys` drivers (networking, file systems, storage, security filters) plus the classic `etc\\hosts` file.',
      ru: 'Содержит драйверы режима ядра `.sys` (сеть, файловые системы, диски, фильтры безопасности) и файл `etc\\hosts`.'
    },
    architecturalPosition: {
      en: 'On-disk home of Kernel Mode drivers loaded into Ring 0 during boot and device initialization.',
      ru: 'Файловое хранилище драйверов Kernel Mode, загружаемых в Ring 0 при старте ОС и инициализации устройств.'
    },
    components: ['tcpip.sys', 'afd.sys', 'ndis.sys', 'ntfs.sys', 'fwpkclnt.sys', 'etc\\hosts'],
    fileLocations: ['C:\\Windows\\System32\\drivers', 'C:\\Windows\\System32\\drivers\\etc\\hosts'],
    mappedSubsystems: ['Device Drivers & HAL', 'Networking', 'Storage & File Systems', 'Windows Firewall'],
    relatedNodeIds: ['drivers-hal', 'networking-stack', 'fs-system32'],
    practiceCommands: [
      {
        id: 'fs-drivers-net',
        title: { en: 'Inspect core networking drivers on disk', ru: 'Сетевые драйверы на диске' },
        command: 'Get-Item C:\\Windows\\System32\\drivers\\tcpip.sys, C:\\Windows\\System32\\drivers\\afd.sys, C:\\Windows\\System32\\drivers\\ndis.sys | Select-Object Name, @{N="KB";E={[math]::Round($_.Length/1KB,1)}}, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Inspects the real on-disk kernel networking drivers inside System32\\drivers.',
          ru: 'Показывает реальные файлы сетевых драйверов ядра в каталоге System32\\drivers.'
        }
      }
    ],
    troubleshooting: {
      en: 'Checking `drivers\\etc\\hosts` is a classic step when a specific domain resolves to an unexpected IP address.',
      ru: 'Проверка `drivers\\etc\\hosts` — обязательный шаг, если конкретный домен открывается на неожиданный IP-адрес.'
    },
    enterpriseContext: {
      en: 'Driver integrity (HVCI / Code Integrity) ensures only signed `.sys` modules can load from this folder into Ring 0.',
      ru: 'Контроль целостности кода (HVCI) гарантирует, что из этой папки в ядро загружаются только подписанные драйверы.'
    }
  },
  {
    id: 'fs-config',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'Registry Hives',
    title: { en: 'System32\\config', ru: 'System32\\config (Кусты реестра)' },
    shortSubtitle: {
      en: 'Binary system Registry Hives: SYSTEM, SOFTWARE, SAM, SECURITY',
      ru: 'Бинарные системные кусты реестра: SYSTEM, SOFTWARE, SAM, SECURITY'
    },
    purpose: {
      en: 'Stores the physical binary files that back the HKEY_LOCAL_MACHINE (HKLM) Windows Registry.',
      ru: 'Хранит физические бинарные файлы, из которых формируется системная ветка реестра HKEY_LOCAL_MACHINE (HKLM).'
    },
    architecturalPosition: {
      en: 'Locked exclusively by the Kernel Configuration Manager while Windows is running.',
      ru: 'Эксклюзивно заблокированы диспетчером конфигурации ядра во время работы Windows.'
    },
    components: ['SYSTEM', 'SOFTWARE', 'SAM', 'SECURITY', 'DEFAULT'],
    fileLocations: ['C:\\Windows\\System32\\config'],
    mappedSubsystems: ['Registry', 'System Services', 'Security Architecture'],
    relatedNodeIds: ['exec-cfg', 'system-services', 'fs-system32'],
    practiceCommands: [
      {
        id: 'fs-config-note',
        title: { en: 'Inspect mounted Registry hive list', ru: 'Список смонтированных кустов реестра' },
        command: 'Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\hivelist" | Format-List',
        shell: 'powershell',
        explanation: {
          en: 'Shows the exact mapping between logical Registry keys and their physical hive files on disk.',
          ru: 'Показывает точное соответствие между логическими ветками реестра и их файлами на диске.'
        }
      }
    ],
    troubleshooting: {
      en: 'Offline registry repair is performed from WinRE by loading these hive files when Windows cannot boot.',
      ru: 'При невозможности загрузки Windows офлайн-ремонт реестра выполняется из WinRE путём подключения этих файлов.'
    },
    enterpriseContext: {
      en: 'System State backups on Windows Server protect these hives alongside Active Directory and Boot files.',
      ru: 'Резервное копирование System State на Windows Server обязательно включает эти кусты реестра.'
    }
  },
  {
    id: 'fs-syswow64',
    view: 'filesystem',
    layer: 'filesystem',
    badge: '32-bit WOW64',
    title: { en: 'SysWOW64', ru: 'C:\\Windows\\SysWOW64' },
    shortSubtitle: {
      en: '32-bit system DLLs & tools for Windows-on-Windows 64-bit compatibility',
      ru: '32-битные системные DLL и утилиты для слоя совместимости WOW64'
    },
    purpose: {
      en: 'Allows legacy 32-bit (x86) applications to run seamlessly on 64-bit Windows via transparent filesystem and registry redirection.',
      ru: 'Позволяет 32-битным (x86) программам работать в 64-битной Windows за счёт прозрачного перенаправления файлов и реестра.'
    },
    architecturalPosition: {
      en: '32-bit mirror of System32 managed by the WOW64 compatibility layer.',
      ru: '32-битное зеркало System32, обслуживаемое слоем совместимости WOW64.'
    },
    components: ['WOW64 subsystem', '32-bit kernel32.dll / ntdll.dll', '32-bit cmd.exe / powershell.exe'],
    fileLocations: ['C:\\Windows\\SysWOW64'],
    mappedSubsystems: ['Application Lifecycle', 'Windows API'],
    relatedNodeIds: ['fs-system32', 'fs-programfiles', 'win-api'],
    practiceCommands: [
      {
        id: 'fs-wow64-check',
        title: { en: 'Check OS vs Process architecture', ru: 'Проверка разрядности ОС и процесса' },
        command: '[PSCustomObject]@{ Is64BitOS = [Environment]::Is64BitOperatingSystem; Is64BitProcess = [Environment]::Is64BitProcess }',
        shell: 'powershell',
        explanation: {
          en: 'Confirms whether the current PowerShell host is running natively as 64-bit or under WOW64.',
          ru: 'Подтверждает, запущена ли текущая консоль нативно в 64-бит или под слоем WOW64.'
        }
      }
    ],
    troubleshooting: {
      en: 'A 32-bit script looking in System32 is silently redirected to SysWOW64 unless it uses the `Sysnative` alias.',
      ru: '32-битный скрипт при обращении к System32 незаметно перенаправляется в SysWOW64 (если не использовать `Sysnative`).'
    },
    enterpriseContext: {
      en: 'Frequently encountered in Application Support with 32-bit ODBC drivers, ERP clients, and legacy automation scripts.',
      ru: 'Частая причина загадок в Application Support при работе с 32-битными ODBC-драйверами и старыми клиентами.'
    }
  },
  {
    id: 'fs-winsxs',
    view: 'filesystem',
    layer: 'filesystem',
    hasDrilldown: true,
    badge: 'Servicing · Drill-down',
    title: { en: 'WinSxS & Windows Update', ru: 'WinSxS, servicing и SoftwareDistribution' },
    shortSubtitle: {
      en: 'Component Store (hardlinks), CBS servicing logs, and downloaded updates',
      ru: 'Хранилище компонентов (жёсткие ссылки), журналы CBS и кэш обновлений'
    },
    purpose: {
      en: 'Maintains versioned OS components, powers Windows Update & feature installation, and enables SFC/DISM self-repair.',
      ru: 'Хранит версии компонентов ОС, обслуживает Windows Update и установку ролей, обеспечивает самовосстановление SFC/DISM.'
    },
    architecturalPosition: {
      en: 'Backbone of Windows Servicing; most files in System32 are NTFS hardlinks pointing into WinSxS (not duplicate disk usage).',
      ru: 'Основа обслуживания Windows; большинство файлов в System32 — это жёсткие ссылки NTFS на WinSxS, а не дубликаты.'
    },
    components: ['WinSxS Component Store', 'CBS (Component-Based Servicing)', 'TrustedInstaller', 'SoftwareDistribution'],
    fileLocations: ['C:\\Windows\\WinSxS', 'C:\\Windows\\servicing', 'C:\\Windows\\SoftwareDistribution'],
    mappedSubsystems: ['Windows Update', 'Troubleshooting & Repair'],
    relatedNodeIds: ['fs-system32', 'fs-windows'],
    practiceCommands: [
      {
        id: 'fs-wu-svc',
        title: { en: 'Check Windows Update & TrustedInstaller services', ru: 'Службы Windows Update и TrustedInstaller' },
        command: 'Get-Service wuauserv,TrustedInstaller,BITS | Format-Table Name, Status, StartType -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Checks the services responsible for downloading and servicing Windows components.',
          ru: 'Проверяет службы, отвечающие за загрузку и установку обновлений и компонентов Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Use `DISM /Online /Cleanup-Image /AnalyzeComponentStore` (admin) rather than trusting Explorer folder size on WinSxS.',
      ru: 'Реальный размер WinSxS оценивают через DISM, а не через свойства папки в Проводнике (из-за жёстких ссылок).'
    },
    enterpriseContext: {
      en: 'Core knowledge for WSUS/Intune patch management and recovering broken Windows Server updates.',
      ru: 'База для сопровождения обновлений через WSUS/Intune и восстановления после сбоев патчей.'
    }
  },
  {
    id: 'fs-programfiles',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'Apps',
    title: { en: 'Program Files & ProgramData', ru: 'Program Files и ProgramData' },
    shortSubtitle: {
      en: 'Machine-wide installed binaries (read-only) + shared app data (ProgramData)',
      ru: 'Установленные программы для всех пользователей + общие данные приложений'
    },
    purpose: {
      en: 'Separates read-only machine-wide application binaries (`Program Files`) from shared mutable configuration/logs (`ProgramData`).',
      ru: 'Разделяет неизменяемые бинарники программ (`Program Files`) и общие изменяемые данные/конфиги/логи (`ProgramData`).'
    },
    architecturalPosition: {
      en: 'Standard Windows application layout enforced by UAC: regular users can read Program Files, while shared runtime data belongs in ProgramData.',
      ru: 'Стандартная модель безопасности UAC: обычные пользователи только читают Program Files, а общие рабочие файлы хранятся в ProgramData.'
    },
    components: ['C:\\Program Files (64-bit)', 'C:\\Program Files (x86) (32-bit)', 'C:\\ProgramData (hidden shared data)'],
    fileLocations: ['C:\\Program Files', 'C:\\Program Files (x86)', 'C:\\ProgramData'],
    mappedSubsystems: ['Application Lifecycle', 'Security Architecture'],
    relatedNodeIds: ['fs-users', 'user-apps', 'sec-uac-acl'],
    practiceCommands: [
      {
        id: 'fs-progdata-sample',
        title: { en: 'List top-level folders in ProgramData', ru: 'Папки приложений в ProgramData' },
        command: 'Get-ChildItem C:\\ProgramData -Directory | Select-Object -First 15 Name, LastWriteTime',
        shell: 'powershell',
        explanation: {
          en: 'Lists shared machine-wide application data folders inside hidden C:\\ProgramData.',
          ru: 'Показывает общие каталоги данных приложений внутри скрытой папки C:\\ProgramData.'
        }
      }
    ],
    troubleshooting: {
      en: 'Legacy apps that try to write config files into Program Files fail for non-admin users due to UAC/ACL protection.',
      ru: 'Старые программы, пытающиеся писать настройки прямо в Program Files, падают у обычных пользователей из-за прав UAC/ACL.'
    },
    enterpriseContext: {
      en: 'First place to check for machine-wide service configs, agent logs, and installed third-party agents (EDR, backup, monitoring).',
      ru: 'Первое место поиска конфигов и логов корпоративных агентов (EDR, мониторинг, резервное копирование).'
    }
  },
  {
    id: 'fs-users',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'Profiles',
    title: { en: 'Users & AppData', ru: 'Users и AppData (Профили)' },
    shortSubtitle: {
      en: 'Per-user profiles, NTUSER.DAT registry hive, Roaming / Local / LocalLow',
      ru: 'Профили пользователей, куст реестра NTUSER.DAT, Roaming / Local / LocalLow'
    },
    purpose: {
      en: 'Isolates each user’s personal files, application settings, browser caches, and HKCU registry hive (`NTUSER.DAT`).',
      ru: 'Изолирует личные файлы, настройки программ, кэши и пользовательский реестр HKCU (`NTUSER.DAT`) каждого пользователя.'
    },
    architecturalPosition: {
      en: 'Per-user data tier mapped to `%USERPROFILE%`, `%APPDATA%` (Roaming), and `%LOCALAPPDATA%` (Local).',
      ru: 'Пользовательский уровень данных: `%USERPROFILE%`, `%APPDATA%` (Roaming) и `%LOCALAPPDATA%` (Local).'
    },
    components: ['NTUSER.DAT (HKCU)', 'AppData\\Roaming (Mentorium SQLite lives here!)', 'AppData\\Local (caches, per-user installs)', 'AppData\\LocalLow'],
    fileLocations: ['C:\\Users\\<User>', 'C:\\Users\\<User>\\AppData\\Roaming', 'C:\\Users\\<User>\\AppData\\Local'],
    mappedSubsystems: ['User Environment', 'Registry', 'Application Lifecycle'],
    relatedNodeIds: ['fs-programfiles', 'exec-cfg', 'user-apps'],
    practiceCommands: [
      {
        id: 'fs-user-env',
        title: { en: 'Inspect current user profile environment paths', ru: 'Пути текущего профиля пользователя' },
        command: '[PSCustomObject]@{ Profile=$env:USERPROFILE; Roaming=$env:APPDATA; Local=$env:LOCALAPPDATA } | Format-List',
        shell: 'powershell',
        explanation: {
          en: 'Displays the exact resolved user profile, Roaming, and Local AppData paths for the current session.',
          ru: 'Показывает точные пути профиля, Roaming и Local AppData для текущей пользовательской сессии.'
        }
      }
    ],
    troubleshooting: {
      en: 'Many per-user app glitches (corrupted cache, broken UI state) are isolated to AppData and do not affect other accounts on the same PC.',
      ru: 'Большинство сбоев пользовательских программ (битый кэш, настройки) локализованы в AppData и не затрагивают других пользователей ПК.'
    },
    enterpriseContext: {
      en: 'Roaming vs Local AppData directly determines what follows a user across VDI/RDS/domain workstations.',
      ru: 'Разница между Roaming и Local AppData определяет, какие настройки переезжают за пользователем в доменной сети и RDS/VDI.'
    }
  },
  {
    id: 'fs-pagefile',
    view: 'filesystem',
    layer: 'filesystem',
    badge: 'Virtual Mem',
    title: { en: 'pagefile.sys & hiberfil.sys', ru: 'pagefile.sys и hiberfil.sys' },
    shortSubtitle: {
      en: 'Root-level hidden system files backing virtual memory and Fast Startup/Hibernation',
      ru: 'Скрытые системные файлы в корне тома для виртуальной памяти и гибернации'
    },
    purpose: {
      en: '`pagefile.sys` backs committed virtual memory and kernel crash dumps; `hiberfil.sys` stores RAM state for hibernation and Fast Startup.',
      ru: '`pagefile.sys` обеспечивает резервирование виртуальной памяти и дампы BSOD; `hiberfil.sys` хранит снимок RAM для гибернации и быстрого запуска.'
    },
    architecturalPosition: {
      en: 'Managed directly by Kernel Memory Manager and Power Manager at the root of the system volume.',
      ru: 'Управляются напрямую диспетчером памяти и питания ядра в корне системного тома.'
    },
    components: ['pagefile.sys', 'swapfile.sys (UWP/Modern apps)', 'hiberfil.sys'],
    fileLocations: ['C:\\pagefile.sys', 'C:\\swapfile.sys', 'C:\\hiberfil.sys'],
    mappedSubsystems: ['Memory Management', 'Boot & Recovery'],
    relatedNodeIds: ['exec-mem', 'phys-volume'],
    practiceCommands: [
      {
        id: 'fs-pf-check',
        title: { en: 'Check Pagefile settings via CIM', ru: 'Настройки файла подкачки (CIM)' },
        command: 'Get-CimInstance Win32_PageFileSetting | Select-Object Name, InitialSize, MaximumSize; Get-CimInstance Win32_PageFileUsage | Select-Object Name, AllocatedBaseSize, CurrentUsage',
        shell: 'powershell',
        explanation: {
          en: 'Inspects configured and live pagefile allocations without touching hidden files directly.',
          ru: 'Показывает конфигурацию и текущее использование файла подкачки.'
        }
      }
    ],
    troubleshooting: {
      en: 'Disabling pagefile.sys completely prevents kernel crash dump creation and can trigger out-of-commit errors under peak load.',
      ru: 'Полное отключение pagefile.sys лишает систему возможности создавать дампы BSOD и вызывает ошибки нехватки Commit при пиковой нагрузке.'
    },
    enterpriseContext: {
      en: 'Note: Fast Startup (hiberfil.sys) means "Shut down" does not fully restart the kernel — use "Restart" when troubleshooting drivers or updates.',
      ru: 'Важно: из-за Fast Startup (hiberfil.sys) обычное «Завершение работы» не перезагружает ядро — для сброса драйверов используйте «Перезагрузка».'
    }
  }
];

export function getNodesForView(
  view: WindowsExplorerViewMode,
  parentId?: string
): WindowsArchNode[] {
  return WINDOWS_ARCH_NODES.filter((node) => {
    if (node.view !== view) return false;
    if (parentId) return node.parentId === parentId;
    return !node.parentId;
  });
}

export function findArchNodeById(id: string): WindowsArchNode | undefined {
  return WINDOWS_ARCH_NODES.find((node) => node.id === id);
}
