import type {
  LearningLevelMeta,
  LearningTrackTopic
} from './learningTrackTypes';

export const LEARNING_TRACK_LEVELS: LearningLevelMeta[] = [
  {
    level: 1,
    badge: 'Level 1',
    title: { en: 'Foundation: Hardware, Windows Boot & Local Network', ru: 'Уровень 1 — Фундамент: Железо, загрузка Windows и LAN' },
    subtitle: {
      en: 'How physical hardware, disks, OS layers, IP/MAC, DHCP, and DNS form one system',
      ru: 'Как железо, диски, слои ОС, IP/MAC, DHCP и DNS складываются в единую систему'
    }
  },
  {
    level: 2,
    badge: 'Level 2',
    title: { en: 'Live System & Packet Flow', ru: 'Уровень 2 — Живая система и движение трафика' },
    subtitle: {
      en: 'Processes, services (svchost), memory model, TCP/UDP sockets, and the end-to-end packet path',
      ru: 'Процессы, службы (svchost), модель памяти, сокеты TCP/UDP и полный путь пакета'
    }
  },
  {
    level: 3,
    badge: 'Level 3',
    title: { en: 'Security, Storage & OS Servicing', ru: 'Уровень 3 — Безопасность, хранение и обслуживание ОС' },
    subtitle: {
      en: 'Windows Firewall (WFP), LSASS/Tokens/UAC/ACL, NTFS stack, Registry Hives, Event Log & WinSxS',
      ru: 'Windows Firewall (WFP), LSASS/Токены/UAC/ACL, стек NTFS, реестр, Event Log и WinSxS'
    }
  },
  {
    level: 4,
    badge: 'Level 4',
    title: { en: 'Diagnostics & Application Support', ru: 'Уровень 4 — Диагностика сбоев и Application Support' },
    subtitle: {
      en: 'HTTP/TLS/API triage and systematic layer-by-layer isolation of network & Windows incidents',
      ru: 'Разбор HTTP/TLS/API и послойная методика локализации сетевых и системных неисправностей'
    }
  },
  {
    level: 5,
    badge: 'Level 5',
    title: { en: 'Enterprise Infrastructure & BavaNET Lab', ru: 'Уровень 5 — Корпоративная сеть и лаборатория BavaNET' },
    subtitle: {
      en: 'Internal DNS/DHCP, Active Directory & Kerberos, SMB permissions, VPN routing & Windows Server',
      ru: 'Внутренний DNS/DHCP, Active Directory и Kerberos, права SMB, маршруты VPN и Windows Server'
    }
  }
];

export const LEARNING_TRACK_TOPICS: LearningTrackTopic[] = [
  // =========================================================================
  // LEVEL 1 — FOUNDATION (3 topics)
  // =========================================================================
  {
    id: 'lt-1-boot-storage',
    level: 1,
    order: 1,
    title: { en: 'From Hardware & UEFI to C:\\', ru: 'От железа и UEFI до диска C:\\' },
    shortSubtitle: {
      en: 'UEFI/BIOS, GPT vs MBR, Physical Disk ≠ Partition ≠ Volume ≠ Drive Letter, Boot & WinRE',
      ru: 'UEFI/BIOS, GPT и MBR, физический диск ≠ раздел ≠ том ≠ буква диска, загрузка и WinRE'
    },
    summary: {
      en: 'Build a clear mental model of how a PC powers on, reads the GPT partition table and hidden FAT32 EFI partition, loads winload.efi and ntoskrnl.exe, and mounts logical NTFS volumes as drive letters.',
      ru: 'Сформируйте чёткую модель: как ПК стартует через UEFI, читает таблицу GPT и скрытый раздел EFI (FAT32), запускает winload.efi и ядро ntoskrnl.exe и монтирует логический том NTFS как букву C:\\.'
    },
    clickableTerms: [
      {
        id: 't-uefi-bios',
        label: 'UEFI vs Legacy BIOS',
        prompt: {
          en: 'Explain the practical engineering differences between UEFI and Legacy BIOS, including Secure Boot and NVRAM boot entries.',
          ru: 'Объясни на инженерном уровне разницу между UEFI и Legacy BIOS, зачем нужен Secure Boot и загрузочные записи NVRAM.'
        }
      },
      {
        id: 't-disk-part-vol',
        label: 'Disk ≠ Partition ≠ Volume ≠ C:\\',
        prompt: {
          en: 'Explain clearly why a Physical Disk, Partition, Logical Volume, and Drive Letter (C:\\) are four different layers in Windows.',
          ru: 'Объясни максимально наглядно, почему физический диск, раздел, логический том и буква диска (C:\\) — это четыре разных уровня в Windows.'
        }
      },
      {
        id: 't-efi-bcd',
        label: 'EFI Partition & BCD',
        prompt: {
          en: 'What is stored on the hidden 100 MB EFI System Partition (FAT32), what is BCD, and why does deleting EFI break boot?',
          ru: 'Что хранится на скрытом 100-мегабайтном разделе EFI (FAT32), что такое BCD и почему его удаление ломает загрузку Windows?'
        }
      },
      {
        id: 't-fast-startup',
        label: 'Fast Startup vs Restart',
        prompt: {
          en: 'How does Windows Fast Startup (hiberfil.sys) differ from a full Restart, and why does it matter when troubleshooting drivers?',
          ru: 'Чем отличается «Быстрый запуск» Windows (hiberfil.sys) от полной «Перезагрузки» и почему это важно при диагностике драйверов?'
        }
      }
    ],
    windowsNodeIds: ['phys-disk', 'phys-firmware', 'boot-uefi'],
    networkNodeIds: [],
    liveLabLinks: [
      { label: { en: 'Open Windows Tools (DiskMgmt)', ru: 'Открыть Windows Tools (Управление дисками)' }, target: 'windows-tools' }
    ],
    miniPractice: {
      en: 'Open Windows Explorer → Physical & Storage, drill into Motherboard & UEFI/BIOS, run the read-only Boot Live Check, and inspect your real UEFI mode, GPT style, EFI/Recovery partitions, and Kernel Uptime.',
      ru: 'Откройте Windows Explorer → «Физика и диски», погрузитесь в «Материнская плата и UEFI/BIOS», нажмите «Проверить этот ПК» и сравните режим UEFI, GPT, разделы EFI/Recovery и реальный Uptime ядра.'
    },
    practiceCommand: {
      id: 'lt-cmd-disks',
      title: { en: 'Inspect physical disks & hidden EFI/Recovery partitions', ru: 'Показать физические диски и скрытые разделы EFI/Recovery' },
      command: 'Get-Disk | Select-Object Number, FriendlyName, PartitionStyle; Get-Partition | Select-Object DiskNumber, PartitionNumber, DriveLetter, Type, @{N="SizeGB";E={[math]::Round($_.Size/1GB,2)}} | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Read-only view of physical disks and all partitions including hidden EFI System and WinRE Recovery.',
        ru: 'Безопасный просмотр физических дисков и всех разделов, включая скрытые EFI System и WinRE Recovery.'
      }
    }
  },
  {
    id: 'lt-1-nt-layers',
    level: 1,
    order: 2,
    title: { en: 'Windows NT Layers & System Folders', ru: 'Слои Windows NT и карта системных папок' },
    shortSubtitle: {
      en: 'User Mode (Ring 3) ↔ Syscall ↔ Kernel Mode (Ring 0) + System32, drivers, config, AppData',
      ru: 'User Mode (Ring 3) ↔ Syscall ↔ Kernel Mode (Ring 0) + System32, drivers, config, AppData'
    },
    summary: {
      en: 'See Windows as a layered operating system rather than a pile of folders: why user apps cannot touch hardware directly, how ntdll.dll crosses into ntoskrnl.exe, and why every subsystem spans multiple directories and registry hives.',
      ru: 'Увидьте Windows как слоистую систему, а не набор папок: почему программы не обращаются к железу напрямую, как ntdll.dll переходит в ntoskrnl.exe и почему любая подсистема распределена по System32, drivers, config и реестру.'
    },
    clickableTerms: [
      {
        id: 't-ring3-ring0',
        label: 'User Mode vs Kernel Mode',
        prompt: {
          en: 'Explain User Mode (Ring 3) vs Kernel Mode (Ring 0) in Windows NT: why app crashes stay isolated while a driver crash causes BSOD.',
          ru: 'Объясни разницу между User Mode (Ring 3) и Kernel Mode (Ring 0) в Windows NT: почему сбой программы не роняет ОС, а сбой драйвера вызывает BSOD.'
        }
      },
      {
        id: 't-syscall',
        label: 'System Call Boundary (ntdll.dll)',
        prompt: {
          en: 'What happens at the System Call Boundary when an app calls Win32 API -> ntdll.dll -> syscall -> ntoskrnl.exe?',
          ru: 'Что происходит на границе системных вызовов (System Call Boundary) при переходе Win32 API → ntdll.dll → syscall → ntoskrnl.exe?'
        }
      },
      {
        id: 't-sys32-wow64',
        label: 'System32 vs SysWOW64',
        prompt: {
          en: 'Why does 64-bit Windows store 64-bit binaries in System32 and 32-bit binaries in SysWOW64, and how does WOW64 redirection work?',
          ru: 'Почему в 64-битной Windows 64-битные файлы лежат в System32, а 32-битные в SysWOW64, и как работает перенаправление WOW64?'
        }
      },
      {
        id: 't-appdata-progdata',
        label: 'ProgramData vs AppData',
        prompt: {
          en: 'Compare Program Files, ProgramData, AppData\\Roaming, and AppData\\Local: what belongs in each and why?',
          ru: 'Сравни Program Files, ProgramData, AppData\\Roaming и AppData\\Local: что где хранится и почему так разделено?'
        }
      }
    ],
    windowsNodeIds: ['syscall-boundary', 'nt-executive', 'fs-system32'],
    networkNodeIds: [],
    liveLabLinks: [],
    miniPractice: {
      en: 'Switch between Architecture View and File System View in Windows Explorer. Click System32\\drivers and System32\\config to see how multiple subsystems share those directories.',
      ru: 'Переключитесь между «Архитектура NT» и «Файловая система» в Windows Explorer. Нажмите на System32\\drivers и System32\\config, чтобы увидеть, какие подсистемы в них пересекаются.'
    },
    practiceCommand: {
      id: 'lt-cmd-ntdll',
      title: { en: 'Compare ntdll.dll & ntoskrnl.exe versions', ru: 'Сравнить версии ntdll.dll и ntoskrnl.exe' },
      command: 'Get-Item C:\\Windows\\System32\\ntdll.dll, C:\\Windows\\System32\\ntoskrnl.exe | Select-Object Name, @{N="Version";E={$_.VersionInfo.FileVersion}}, LastWriteTime',
      shell: 'powershell',
      explanation: {
        en: 'Inspects the real User-Mode syscall gateway and Kernel image on your system drive.',
        ru: 'Показывает версии шлюза системных вызовов (ntdll.dll) и образа ядра (ntoskrnl.exe) на вашем ПК.'
      }
    }
  },
  {
    id: 'lt-1-lan-basics',
    level: 1,
    order: 3,
    title: { en: 'Local Network Basics: IP, MAC, ARP, DHCP & DNS', ru: 'База локальной сети: IP, MAC, ARP, DHCP и DNS' },
    shortSubtitle: {
      en: 'How a Windows PC gets an IP address, finds the gateway MAC, and resolves domain names',
      ru: 'Как Windows получает IP-адрес, узнаёт MAC шлюза и преобразует имена в IP'
    },
    summary: {
      en: 'Master the five building blocks of every LAN: CIDR subnets, why MAC addresses change at every router while IP stays end-to-end, how ARP bridges L3 and L2, DHCP DORA leases, and DNS name resolution.',
      ru: 'Разберите пять базовых кирпичиков любой сети: подсети CIDR, почему MAC меняется на каждом роутере, а IP остаётся сквозным, как ARP связывает L3 и L2, цикл DHCP (DORA) и разрешение имён DNS.'
    },
    clickableTerms: [
      {
        id: 't-ip-mac-arp',
        label: 'IP vs MAC & ARP',
        prompt: {
          en: 'Explain the exact relationship between IP address, MAC address, and ARP — including why Windows ARPs for the Default Gateway when talking to the internet.',
          ru: 'Объясни точную связь между IP-адресом, MAC-адресом и ARP — и почему при выходе в интернет Windows запрашивает по ARP MAC-адрес шлюза, а не удалённого сервера.'
        }
      },
      {
        id: 't-dhcp-apipa',
        label: 'DHCP (DORA) & 169.254 APIPA',
        prompt: {
          en: 'Walk through the 4-step DHCP DORA lease process and explain what a 169.254.x.x (APIPA) address means.',
          ru: 'Разбери 4 шага DHCP (DORA) и объясни, что означает адрес 169.254.x.x (APIPA) на сетевой карте Windows.'
        }
      },
      {
        id: 't-dns-vs-mdns',
        label: 'DNS vs mDNS / hosts',
        prompt: {
          en: 'Explain how Windows resolves a hostname (Dnscache -> hosts -> DNS server) and how regular DNS differs from mDNS.',
          ru: 'Объясни порядок разрешения имени в Windows (Dnscache → hosts → DNS-сервер) и чем обычный DNS отличается от mDNS.'
        }
      },
      {
        id: 't-cidr',
        label: 'Subnet Mask / CIDR (/24)',
        prompt: {
          en: 'Explain CIDR subnet masks (like /24 vs /16) simply: how does Windows use the mask to decide local LAN vs Default Gateway?',
          ru: 'Объясни просто маски подсети CIDR (/24, /16): как Windows по маске решает — отправить пакет напрямую в LAN или на шлюз?'
        }
      }
    ],
    windowsNodeIds: ['net-dns-dhcp', 'net-tcpip'],
    networkNodeIds: ['net-ip', 'net-arp', 'net-dhcp', 'net-dns'],
    liveLabLinks: [
      { label: { en: 'Open Network Live → Overview', ru: 'Открыть Сеть Live → Обзор' }, target: 'network-live:overview' },
      { label: { en: 'Inspect ARP & Routes in Diagnostics', ru: 'Смотреть ARP и маршруты' }, target: 'network-live:diagnostics' }
    ],
    miniPractice: {
      en: 'Open Network Live → Diagnostics to view your real IP Config, Default Gateway, DNS servers, and ARP table — then click the matching blocks in Network Explorer.',
      ru: 'Откройте «Сеть Live → Диагностика», посмотрите свой реальный IP, шлюз по умолчанию, DNS-серверы и таблицу ARP, а затем сравните со схемой в «Карте сетей».'
    },
    practiceCommand: {
      id: 'lt-cmd-lan',
      title: { en: 'Inspect IP, Gateway, DNS & ARP cache', ru: 'Показать IP, шлюз, DNS и кэш ARP' },
      command: 'Get-NetIPConfiguration | Format-Table InterfaceAlias, IPv4Address, IPv4DefaultGateway, DNSServer -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Displays the complete active IPv4 configuration per network interface in one clean table.',
        ru: 'Выводит полную активную IPv4-конфигурацию по каждому интерфейсу в одной таблице.'
      }
    }
  },

  // =========================================================================
  // LEVEL 2 — LIVE SYSTEM & PACKET FLOW (4 topics)
  // =========================================================================
  {
    id: 'lt-2-services-svchost',
    level: 2,
    order: 4,
    title: { en: 'Processes, System Services & svchost.exe', ru: 'Процессы, системные службы и svchost.exe' },
    shortSubtitle: {
      en: 'Session 0, wininit → services.exe (SCM) → svchost.exe split hosts, dependencies & Event IDs',
      ru: 'Session 0, wininit → services.exe (SCM) → svchost.exe, зависимости и события 7000–7045'
    },
    summary: {
      en: 'Understand how Windows runs background OS capabilities independently of user logons, why dozens of svchost.exe processes exist on modern Windows, and how to trace service failures via dependencies and SCM Event IDs.',
      ru: 'Разберитесь, как Windows запускает фоновые службы независимо от входа пользователя, почему в системе десятки процессов svchost.exe и как расследовать сбои по зависимостям и событиям SCM.'
    },
    clickableTerms: [
      {
        id: 't-scm',
        label: 'SCM (services.exe)',
        prompt: {
          en: 'Explain the role of Service Control Manager (services.exe) in Windows and how it starts, monitors, and recovers services.',
          ru: 'Объясни роль Service Control Manager (services.exe) в Windows: как он запускает службы, следит за ними и перезапускает при сбоях.'
        }
      },
      {
        id: 't-svchost',
        label: 'Why so many svchost.exe?',
        prompt: {
          en: 'Why does Windows 10/11 show 60+ svchost.exe processes in Task Manager, and how do I find which service is behind a specific PID?',
          ru: 'Почему в Диспетчере задач Windows 10/11 60+ процессов svchost.exe и как быстро узнать, какая служба скрывается за конкретным PID?'
        }
      },
      {
        id: 't-svc-deps',
        label: 'Service Dependencies & Event 7001/7031',
        prompt: {
          en: 'Explain Windows service dependencies (like MpsSvc -> BFE) and the key SCM Event IDs (7000, 7001, 7009, 7031, 7045).',
          ru: 'Объясни зависимости служб Windows (на примере MpsSvc → BFE) и ключевые Event ID диспетчера служб (7000, 7001, 7009, 7031, 7045).'
        }
      }
    ],
    windowsNodeIds: ['system-services', 'svc-scm', 'svc-svchost'],
    networkNodeIds: [],
    liveLabLinks: [
      { label: { en: 'Open Windows Tools (services.msc)', ru: 'Открыть Службы в Windows Tools' }, target: 'windows-tools' }
    ],
    miniPractice: {
      en: 'In Windows Explorer, drill into System Services (SCM) and run the Services & svchost Live Check to see your live running service count, svchost.exe processes, and recent SCM errors.',
      ru: 'В Windows Explorer откройте «Системные службы (SCM) → Погрузиться глубже» и запустите Live Check — сравните число служб, процессов svchost.exe и статус базовых служб.'
    },
    practiceCommand: {
      id: 'lt-cmd-svchost',
      title: { en: 'Map svchost.exe PIDs to hosted services', ru: 'Показать службы внутри процессов svchost.exe' },
      command: 'Get-CimInstance Win32_Service | Where-Object {$_.State -eq "Running" -and $_.PathName -like "*svchost*"} | Select-Object -First 15 ProcessId, Name, DisplayName | Sort-Object ProcessId | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Maps running `svchost.exe` process IDs to their exact Windows service names.',
        ru: 'Связывает PID работающих процессов `svchost.exe` с конкретными именами служб Windows.'
      }
    }
  },
  {
    id: 'lt-2-memory-model',
    level: 2,
    order: 5,
    title: { en: 'Windows Memory Without Myths', ru: 'Память Windows без мифов' },
    shortSubtitle: {
      en: 'Virtual Memory, Working Set, Private Bytes, Standby Cache, Commit Limit & pagefile.sys',
      ru: 'Виртуальная память, Working Set, Private Bytes, Standby-кэш, Commit Limit и pagefile.sys'
    },
    summary: {
      en: 'Demystify Windows RAM metrics so you never confuse healthy Standby caching with a memory leak, understand why Commit Charge vs Commit Limit matters most, and know why pagefile.sys should stay enabled.',
      ru: 'Разберитесь в метриках памяти Windows: почему заполненный Standby-кэш — это хорошо, почему Commit Charge важнее «свободной RAM», как отличить утечку по Private Bytes и зачем нужен pagefile.sys.'
    },
    clickableTerms: [
      {
        id: 't-ws-priv',
        label: 'Working Set vs Private Bytes',
        prompt: {
          en: 'Explain the difference between Working Set, Private Bytes, and Virtual Size in Windows memory diagnostics.',
          ru: 'Объясни на простом примере разницу между Working Set, Private Bytes и Virtual Size в Windows.'
        }
      },
      {
        id: 't-standby',
        label: 'Standby List ("Free" vs "Available")',
        prompt: {
          en: 'Why does Windows show low "Free" RAM but high "Available (Standby)" RAM, and why is Standby cache good?',
          ru: 'Почему в Windows бывает мало «Свободной» (Free) RAM, но много «Доступной» (Standby), и почему это норма?'
        }
      },
      {
        id: 't-commit-pf',
        label: 'Commit Limit & pagefile.sys',
        prompt: {
          en: 'Explain Commit Charge vs Commit Limit and why disabling pagefile.sys can break apps and BSOD crash dumps even with 32 GB RAM.',
          ru: 'Объясни Commit Charge vs Commit Limit и почему отключение pagefile.sys даже при 32 ГБ RAM может ломать приложения и дампы BSOD.'
        }
      }
    ],
    windowsNodeIds: ['exec-mem', 'mem-workingset', 'mem-commit'],
    networkNodeIds: [],
    liveLabLinks: [],
    miniPractice: {
      en: 'Open Windows Explorer → NT Executive → Memory Manager (Level 3) and click Run Live Check, then send the live RAM / Commit / Pagefile numbers to AI Mentor for interpretation.',
      ru: 'Откройте Windows Explorer → «Windows NT Executive → Диспетчер памяти (Level 3)», запустите Live Check и нажмите «Разобрать с AI-ментором» для анализа вашей реальной RAM и Commit.'
    },
    practiceCommand: {
      id: 'lt-cmd-mem',
      title: { en: 'Inspect Commit Charge vs Commit Limit', ru: 'Проверить Commit Charge и Commit Limit' },
      command: '$m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory; [PSCustomObject]@{ Available_MB=$m.AvailableMBytes; Committed_GB=[math]::Round($m.CommittedBytes/1GB,2); CommitLimit_GB=[math]::Round($m.CommitLimit/1GB,2); PctCommitted=$m.PercentCommittedBytesInUse }',
      shell: 'powershell',
      explanation: {
        en: 'Reads live Windows Memory Manager counters for Available MB and Commit utilization.',
        ru: 'Считывает живые счётчики диспетчера памяти: доступная RAM и заполнение Commit Limit.'
      }
    }
  },
  {
    id: 'lt-2-packet-journey',
    level: 2,
    order: 6,
    title: { en: 'End-to-End Packet Journey in Windows', ru: 'Полный путь пакета в Windows (L7 → L1)' },
    shortSubtitle: {
      en: 'Browser → DNS → Winsock (ws2_32.dll) → AFD.sys → tcpip.sys → WFP → NDIS → NIC → Router NAT',
      ru: 'Браузер → DNS → Winsock → AFD.sys → tcpip.sys → WFP → NDIS → NIC → Роутер NAT'
    },
    summary: {
      en: 'Connect Windows Internals and Networking into one continuous pipeline: trace a real HTTPS request from a User-Mode browser down through kernel networking drivers, Npcap tap point, physical adapter, and edge router NAT.',
      ru: 'Соедините архитектуру Windows и сети в одну непрерывную линию: проследите реальный HTTPS-запрос от браузера через драйверы ядра, точку захвата Npcap, сетевую карту и NAT роутера.'
    },
    clickableTerms: [
      {
        id: 't-winsock-afd',
        label: 'Winsock (ws2_32.dll) & AFD.sys',
        prompt: {
          en: 'Explain how a Windows app sends data through Winsock (ws2_32.dll) across the syscall boundary into afd.sys and tcpip.sys.',
          ru: 'Объясни, как приложение в Windows отправляет данные через Winsock (ws2_32.dll) через системный вызов в драйверы afd.sys и tcpip.sys.'
        }
      },
      {
        id: 't-ndis-npcap',
        label: 'NDIS & Where Npcap Captures',
        prompt: {
          en: 'What is NDIS (ndis.sys) and at what exact layer does Npcap / Wireshark tap packets relative to Windows Firewall (WFP)?',
          ru: 'Что такое NDIS (ndis.sys) и на каком именно уровне Npcap / Wireshark перехватывает пакеты относительно Windows Firewall (WFP)?'
        }
      },
      {
        id: 't-nat-pat',
        label: 'Router NAT / PAT',
        prompt: {
          en: 'Explain how NAT / PAT on a router rewrites private LAN source IP:Port to public WAN IP:Port and tracks return traffic.',
          ru: 'Объясни, как NAT / PAT на роутере подменяет приватный IP:порт на публичный и понимает, какому ПК в LAN вернуть ответный пакет.'
        }
      }
    ],
    windowsNodeIds: ['networking-stack', 'net-winsock', 'net-tcpip', 'net-ndis'],
    networkNodeIds: ['pj-app', 'pj-socket', 'pj-nic', 'pj-router-nat'],
    liveLabLinks: [
      { label: { en: 'Open Traffic & Protocols → Packet Analyzer', ru: 'Открыть Анализатор пакетов' }, target: 'traffic-lab:packets' }
    ],
    miniPractice: {
      en: 'Walk through the 7 steps in Network Explorer → Packet Journey, then jump to Windows Explorer → Windows Networking Stack and run the Networking Live Check.',
      ru: 'Пройдите 7 шагов в «Карта сетей → Путь пакета», затем перейдите в «Архитектура Windows → Сетевой стек Windows» и запустите Live Check.'
    },
    practiceCommand: {
      id: 'lt-cmd-findroute',
      title: { en: 'Trace exact route Windows picks for 1.1.1.1', ru: 'Проверить точный маршрут Windows до 1.1.1.1' },
      command: 'Find-NetRoute -RemoteIPAddress 1.1.1.1 | Select-Object InterfaceAlias, NextHop, DestinationPrefix, RouteMetric',
      shell: 'powershell',
      explanation: {
        en: 'Queries tcpip.sys directly for the interface and next-hop gateway selected for external traffic.',
        ru: 'Спрашивает tcpip.sys напрямую, какой интерфейс и шлюз будут выбраны для внешнего IP.'
      }
    }
  },
  {
    id: 'lt-2-tcp-udp-sockets',
    level: 2,
    order: 7,
    title: { en: 'TCP, UDP, Ports & Live Socket States', ru: 'TCP, UDP, порты и состояния сокетов' },
    shortSubtitle: {
      en: '3-Way Handshake, LISTEN / ESTABLISHED / TIME_WAIT / CLOSE_WAIT, ephemeral ports & PID mapping',
      ru: 'Тройное рукопожатие, LISTEN / ESTABLISHED / TIME_WAIT / CLOSE_WAIT, порты и привязка к PID'
    },
    summary: {
      en: 'Learn to read transport-layer behavior like a senior engineer: distinguish TCP streams from UDP datagrams, map every open port to its owning Windows process, and recognize healthy vs leaking socket states.',
      ru: 'Научитесь читать транспортный уровень как старший инженер: различать TCP и UDP, связывать любой открытый порт с процессом Windows и отличать нормальные состояния сокетов от зависших.'
    },
    clickableTerms: [
      {
        id: 't-tcp-handshake',
        label: 'TCP 3-Way Handshake & Flags',
        prompt: {
          en: 'Explain TCP SYN, SYN-ACK, ACK, FIN, and RST flags and what each tells you in a packet capture.',
          ru: 'Объясни флаги TCP (SYN, SYN-ACK, ACK, FIN, RST) и что каждый из них означает при анализе трафика.'
        }
      },
      {
        id: 't-socket-states',
        label: 'TIME_WAIT vs CLOSE_WAIT',
        prompt: {
          en: 'Explain the difference between TIME_WAIT and CLOSE_WAIT TCP socket states and which one signals an application bug.',
          ru: 'Объясни разницу между состояниями TCP TIME_WAIT и CLOSE_WAIT и какое из них указывает на ошибку в коде приложения.'
        }
      },
      {
        id: 't-ephemeral-ports',
        label: 'Ephemeral Ports & OwningProcess',
        prompt: {
          en: 'What are ephemeral (dynamic) client ports in Windows and how do you find which process owns a listening port?',
          ru: 'Что такое эфемерные (динамические) порты клиента в Windows и как найти процесс, занявший нужный порт?'
        }
      }
    ],
    windowsNodeIds: ['net-winsock', 'net-tcpip'],
    networkNodeIds: ['net-tcp', 'net-udp'],
    liveLabLinks: [
      { label: { en: 'Open Network Live → Connections', ru: 'Открыть Сеть Live → Соединения' }, target: 'network-live:connections' }
    ],
    miniPractice: {
      en: 'Open Network Live → Connections to inspect live Established/Listen sockets grouped by application, then correlate a listening port with its PID in PowerShell.',
      ru: 'Откройте «Сеть Live → Соединения», посмотрите живые сокеты по приложениям и сопоставьте слушающие порты с их PID в PowerShell.'
    },
    practiceCommand: {
      id: 'lt-cmd-tcpstates',
      title: { en: 'Group live TCP sockets by state', ru: 'Сводка живых TCP-сокетов по состояниям' },
      command: 'Get-NetTCPConnection | Group-Object State | Select-Object Name, Count | Sort-Object Count -Descending',
      shell: 'powershell',
      explanation: {
        en: 'Counts how many active TCP sockets are currently in Listen, Established, TimeWait, or CloseWait.',
        ru: 'Показывает распределение всех текущих TCP-сокетов на этом ПК по состояниям.'
      }
    }
  },

  // =========================================================================
  // LEVEL 3 — SECURITY, STORAGE & OS SERVICING (4 topics)
  // =========================================================================
  {
    id: 'lt-3-firewall-wfp',
    level: 3,
    order: 8,
    title: { en: 'Windows Firewall Inside Out (MpsSvc → BFE → WFP)', ru: 'Windows Firewall изнутри (MpsSvc → BFE → WFP)' },
    shortSubtitle: {
      en: 'Management UI vs filtering engine, Public/Private/Domain profiles, WFP callouts & Event 5156/5157',
      ru: 'Разница между GUI и движком фильтрации, профили Public/Private/Domain и WFP'
    },
    summary: {
      en: 'Understand why closing wf.msc does not stop filtering, how MpsSvc depends on BFE, how WFP enforces rules in Kernel Mode alongside EDR/AV, and how mismatched Network Profiles silently block LAN apps.',
      ru: 'Поймите, почему интерфейс wf.msc сам ничего не фильтрует, как MpsSvc зависит от BFE, где работает ядерный движок WFP и почему профиль Public часто тихо блокирует локальные сервисы.'
    },
    clickableTerms: [
      {
        id: 't-mpssvc-bfe-wfp',
        label: 'MpsSvc vs BFE vs WFP',
        prompt: {
          en: 'Explain the exact division of responsibilities between wf.msc, MpsSvc, Base Filtering Engine (BFE), and Windows Filtering Platform (WFP).',
          ru: 'Объясни чёткое разделение ролей между wf.msc, MpsSvc, Base Filtering Engine (BFE) и Windows Filtering Platform (WFP).'
        }
      },
      {
        id: 't-fw-profiles',
        label: 'Public vs Private vs Domain Profiles',
        prompt: {
          en: 'How does Windows decide whether a network interface is Public, Private, or Domain, and how does that change inbound firewall rules?',
          ru: 'Как Windows определяет профиль сети (Public, Private, Domain) для интерфейса и как это влияет на входящие правила Firewall?'
        }
      },
      {
        id: 't-wfp-events',
        label: 'WFP Audit Event IDs 5156 & 5157',
        prompt: {
          en: 'What do Windows Security Event IDs 5156 and 5157 log, and how do they help isolate firewall drops?',
          ru: 'Что фиксируют события безопасности 5156 и 5157 в Windows и как по ним точно доказать блокировку на Firewall?'
        }
      }
    ],
    windowsNodeIds: ['sec-firewall', 'fw-mpssvc', 'fw-bfe', 'fw-wfp'],
    networkNodeIds: ['pj-firewall', 'ent-firewall-sec'],
    liveLabLinks: [
      { label: { en: 'Open LAN & Security → Audit', ru: 'Открыть LAN и безопасность' }, target: 'lan-security:security' }
    ],
    miniPractice: {
      en: 'Open Windows Explorer → Security → Windows Firewall (Level 3), run the read-only Firewall Live Check, and ask AI Mentor to interpret your live MpsSvc, BFE, and active interface profile.',
      ru: 'Откройте Windows Explorer → «Безопасность → Windows Firewall (Уровень 3)», запустите Live Check и разберите реальные статусы MpsSvc, BFE и профилей через AI-ментора.'
    },
    practiceCommand: {
      id: 'lt-cmd-fw',
      title: { en: 'Check Firewall services & active profiles', ru: 'Проверить службы и профили Firewall' },
      command: 'Get-Service MpsSvc,BFE | Format-Table Name,Status,StartType; Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction',
      shell: 'powershell',
      explanation: {
        en: 'Verifies live MpsSvc and BFE health alongside Domain/Private/Public default actions.',
        ru: 'Проверяет статус служб MpsSvc и BFE и политики по умолчанию для всех профилей.'
      }
    }
  },
  {
    id: 'lt-3-lsass-uac-acl',
    level: 3,
    order: 9,
    title: { en: 'Identity & Access: LSASS, Tokens, UAC & ACL', ru: 'Безопасность: LSASS, токены доступа, UAC и ACL' },
    shortSubtitle: {
      en: 'Winlogon → LSASS (SAM/Kerberos) → Access Token (SID) → UAC Split-Token → Kernel SRM & DACL',
      ru: 'Winlogon → LSASS (SAM/Kerberos) → Access Token (SID) → UAC Split-Token → SRM и DACL'
    },
    summary: {
      en: 'Trace how Windows proves who you are (authentication) and decides what every process can touch (authorization) — including why admins still get Access Denied without UAC elevation.',
      ru: 'Проследите, как Windows проверяет личность (аутентификация) и решает, к чему процесс имеет доступ (авторизация) — и почему даже администратор получает «Отказано в доступе» без повышения UAC.'
    },
    clickableTerms: [
      {
        id: 't-sid-token',
        label: 'SID & Access Token',
        prompt: {
          en: 'Explain what a Windows SID and Access Token contain, and why group membership changes require a fresh logon.',
          ru: 'Объясни, что содержат SID и Access Token в Windows и почему после добавления в группу нужен перезаход в систему.'
        }
      },
      {
        id: 't-uac-split',
        label: 'UAC Split-Token (Medium vs High)',
        prompt: {
          en: 'How does UAC Split-Token work under the hood with Medium and High Mandatory Integrity Levels?',
          ru: 'Как под капотом работает UAC Split-Token с уровнями целостности Medium и High Integrity?'
        }
      },
      {
        id: 't-dacl-sacl',
        label: 'DACL vs SACL & TrustedInstaller',
        prompt: {
          en: 'Explain DACL vs SACL, why Explicit Deny overrides Allow, and why TrustedInstaller owns C:\\Windows\\System32.',
          ru: 'Объясни разницу между DACL и SACL, почему явный Deny перебивает Allow и зачем TrustedInstaller владеет System32.'
        }
      }
    ],
    windowsNodeIds: ['sec-lsass', 'auth-lsass', 'auth-uac', 'auth-srm-acl'],
    networkNodeIds: ['ent-ad-auth'],
    liveLabLinks: [],
    miniPractice: {
      en: 'Open Windows Explorer → Security → LSASS, SID & Access Tokens (Level 3) and run the Security Live Check to inspect your live user SID, token group count, session elevation, and UAC EnableLUA.',
      ru: 'Откройте Windows Explorer → «Безопасность → LSASS, SID и токены доступа (Level 3)» и запустите Live Check — проверьте свой SID, число групп в токене и статус UAC.'
    },
    practiceCommand: {
      id: 'lt-cmd-whoami',
      title: { en: 'Inspect live SID & Integrity Level', ru: 'Посмотреть свой SID и уровень целостности' },
      command: 'whoami /user; whoami /groups | Select-String "Mandatory Label"',
      shell: 'powershell',
      explanation: {
        en: 'Displays your current user SID and process Mandatory Integrity Level.',
        ru: 'Показывает ваш текущий SID и уровень целостности процесса (Medium/High).'
      }
    }
  },
  {
    id: 'lt-3-storage-ntfs',
    level: 3,
    order: 10,
    title: { en: 'Storage I/O Stack & NTFS Internals', ru: 'Стек хранения данных и устройство NTFS' },
    shortSubtitle: {
      en: 'I/O Manager (IRP) → Filter Manager (fltmgr/AV) → NTFS ($MFT) → Volume Manager (BitLocker/VSS) → NVMe/AHCI',
      ru: 'I/O Manager (IRP) → Filter Manager (fltmgr/AV) → NTFS ($MFT) → Volume Manager (BitLocker/VSS) → Диск'
    },
    summary: {
      en: 'Follow a file read/write through Kernel Mode: understand I/O Request Packets, how antivirus minifilters sit above NTFS, what the Master File Table ($MFT) does, and how BitLocker & VSS work at the Volume layer.',
      ru: 'Проследите чтение и запись файла в ядре: пакеты IRP, минифильтры антивирусов над NTFS, таблицу MFT, а также работу BitLocker и теневых копий VSS на уровне томов.'
    },
    clickableTerms: [
      {
        id: 't-irp-fltmgr',
        label: 'IRP & Filter Manager (fltmgr.sys)',
        prompt: {
          en: 'Explain how Windows I/O Manager uses IRPs and how Filter Manager (fltmgr.sys) lets antivirus/EDR and Process Monitor intercept file I/O.',
          ru: 'Объясни, как I/O Manager использует пакеты IRP и как Filter Manager (fltmgr.sys) позволяет антивирусам и Process Monitor перехватывать файловые операции.'
        }
      },
      {
        id: 't-ntfs-mft',
        label: 'NTFS $MFT & Hardlinks',
        prompt: {
          en: 'What is the NTFS Master File Table ($MFT), USN Journal, and how do NTFS hardlinks differ from shortcuts?',
          ru: 'Что такое NTFS Master File Table ($MFT), журнал USN и чем жёсткие ссылки NTFS отличаются от обычных ярлыков?'
        }
      },
      {
        id: 't-vss-bitlocker',
        label: 'BitLocker (fvevol) & VSS',
        prompt: {
          en: 'Explain where BitLocker and Volume Shadow Copy (VSS) sit in the Windows storage stack relative to NTFS.',
          ru: 'На каком уровне стека хранения работают BitLocker и теневые копии VSS относительно драйвера NTFS?'
        }
      }
    ],
    windowsNodeIds: ['exec-io', 'io-fltmgr', 'io-ntfs', 'io-disk'],
    networkNodeIds: [],
    liveLabLinks: [],
    miniPractice: {
      en: 'Open Windows Explorer → NT Executive → I/O Manager & File Systems (Level 3) and run the Storage & NTFS Live Check to inspect your real physical disks, bus types, NTFS volumes, and core storage drivers.',
      ru: 'Откройте Windows Explorer → «NT Executive → Диспетчер ввода-вывода и NTFS (Level 3)» и запустите Live Check — проверьте диски, шину NVMe/SATA, тома и драйверы ядра.'
    },
    practiceCommand: {
      id: 'lt-cmd-storage',
      title: { en: 'Inspect physical disks & NTFS volumes', ru: 'Показать физические диски и тома NTFS' },
      command: 'Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, HealthStatus; Get-Volume | Where-Object {$_.DriveLetter} | Select-Object DriveLetter, FileSystem, HealthStatus, @{N="FreeGB";E={[math]::Round($_.SizeRemaining/1GB,1)}} | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Combines hardware disk health with mounted logical volume free space.',
        ru: 'Показывает здоровье физических дисков и свободное место на смонтированных томах.'
      }
    }
  },
  {
    id: 'lt-3-registry-logs-updates',
    level: 3,
    order: 11,
    title: { en: 'Registry Hives, Event Log (ETW) & WinSxS', ru: 'Реестр, Event Log (ETW) и Windows Update / WinSxS' },
    shortSubtitle: {
      en: 'System32\\config & NTUSER.DAT, Policies, .evtx & Get-WinEvent, CBS/TrustedInstaller, DISM & SFC',
      ru: 'Кусты System32\\config и NTUSER.DAT, политики, .evtx и Get-WinEvent, CBS, DISM и SFC'
    },
    summary: {
      en: 'Master the three operational pillars of Windows administration: where configuration actually lives on disk (Registry Hives), where Windows records every failure (Event Logs & ETW), and how updates & self-repair (WinSxS / DISM / SFC) work.',
      ru: 'Освойте три операционные опоры администрирования Windows: где физически хранятся настройки (кусты реестра), где ОС записывает все сбои (Event Log и ETW) и как устроены обновления и самовосстановление (WinSxS / DISM / SFC).'
    },
    clickableTerms: [
      {
        id: 't-reg-hives',
        label: 'HKLM/HKCU & Binary Hives',
        prompt: {
          en: 'Explain how logical Registry keys (HKLM, HKCU, HKCR) map to physical hive files in System32\\config and NTUSER.DAT.',
          ru: 'Объясни, как логические ветки реестра (HKLM, HKCU, HKCR) связаны с физическими файлами кустов в System32\\config и NTUSER.DAT.'
        }
      },
      {
        id: 't-etw-evtx',
        label: 'ETW & Get-WinEvent',
        prompt: {
          en: 'Explain Event Tracing for Windows (ETW), System/Application/Security/Operational logs, and why Get-WinEvent is better than Get-EventLog.',
          ru: 'Объясни, что такое ETW, чем отличаются журналы System/Application/Security/Operational и почему Get-WinEvent лучше Get-EventLog.'
        }
      },
      {
        id: 't-dism-sfc',
        label: 'WinSxS, DISM & SFC Order',
        prompt: {
          en: 'Why does Explorer over-report WinSxS size, and why should you run DISM /RestoreHealth BEFORE sfc /scannow?',
          ru: 'Почему Проводник завышает размер папки WinSxS и почему DISM /RestoreHealth нужно запускать ДО sfc /scannow?'
        }
      }
    ],
    windowsNodeIds: ['exec-cfg', 'sec-event-audit', 'fs-winsxs'],
    networkNodeIds: [],
    liveLabLinks: [
      { label: { en: 'Open Registry Quick-Jumps in Windows Tools', ru: 'Быстрые переходы в реестр (Windows Tools)' }, target: 'windows-tools' }
    ],
    miniPractice: {
      en: 'Run the Registry, Event Log, and Windows Update Live Checks inside Windows Explorer to inspect your real mounted hives, 24h error count, latest KBs, and Pending Reboot flag.',
      ru: 'Запустите Live Check в разделах «Реестр», «Журнал событий» и «WinSxS & Windows Update» в Windows Explorer — проверьте кусты, ошибки за 24ч, последние KB и Pending Reboot.'
    },
    practiceCommand: {
      id: 'lt-cmd-events',
      title: { en: 'Check last 24h System/Application errors', ru: 'Проверить ошибки System/Application за 24ч' },
      command: 'Get-WinEvent -FilterHashtable @{LogName="System","Application"; Level=1,2; StartTime=(Get-Date).AddHours(-24)} -MaxEvents 10 -ErrorAction SilentlyContinue | Select-Object TimeCreated, LogName, Id, ProviderName | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Quick read-only triage of recent Critical and Error events.',
        ru: 'Быстрая безопасная выборка недавних критических ошибок и сбоев.'
      }
    }
  },

  // =========================================================================
  // LEVEL 4 — DIAGNOSTICS & APPLICATION SUPPORT (3 topics)
  // =========================================================================
  {
    id: 'lt-4-http-tls-api',
    level: 4,
    order: 12,
    title: { en: 'HTTP, HTTPS, TLS & API Troubleshooting', ru: 'HTTP, HTTPS, TLS и диагностика API' },
    shortSubtitle: {
      en: 'DNS vs TCP vs TLS handshake/certificates vs HTTP 4xx/5xx, proxies & timing breakdown',
      ru: 'Разделение DNS / TCP / TLS-сертификатов / HTTP 4xx-5xx, прокси и анализ задержек'
    },
    summary: {
      en: 'Learn the Application Support triage sequence for web and API issues: isolate DNS lookup time, TCP connect, TLS certificate validation/SNI, corporate proxies, and server HTTP status codes.',
      ru: 'Освойте методику Application Support для веб- и API-сбоев: разделяйте время DNS, TCP-соединение, проверку TLS-сертификата/SNI, прокси и серверные коды ответа HTTP.'
    },
    clickableTerms: [
      {
        id: 't-tls-handshake',
        label: 'TLS 1.2 / 1.3 & SNI',
        prompt: {
          en: 'Explain the TLS handshake, Server Name Indication (SNI), and common certificate errors (expired, untrusted root CA, hostname mismatch).',
          ru: 'Объясни TLS-рукопожатие, что такое SNI и основные причины ошибок сертификатов (истёк, недоверенный CA, несовпадение имени).'
        }
      },
      {
        id: 't-http-codes',
        label: 'HTTP 401/403/404 vs 500/502/504',
        prompt: {
          en: 'Compare HTTP 401 vs 403, and 502 Bad Gateway vs 503 vs 504 Gateway Timeout from an Application Support perspective.',
          ru: 'Сравни HTTP 401 vs 403 и 502 Bad Gateway vs 503 vs 504 Gateway Timeout с точки зрения инженера Application Support.'
        }
      },
      {
        id: 't-winhttp-proxy',
        label: 'Windows Proxy (WinINET vs WinHTTP)',
        prompt: {
          en: 'Why can a browser access the internet while a Windows service or PowerShell script fails behind a corporate proxy (WinINET vs WinHTTP)?',
          ru: 'Почему браузер может выходить в интернет, а служба Windows или скрипт падают за корпоративным прокси (WinINET vs WinHTTP)?'
        }
      }
    ],
    windowsNodeIds: ['user-apps', 'win-api'],
    networkNodeIds: ['net-http-tls', 'pj-app'],
    liveLabLinks: [
      { label: { en: 'Open Traffic & Protocols → HTTP & API', ru: 'Открыть лабораторию HTTP и API' }, target: 'traffic-lab:http' }
    ],
    miniPractice: {
      en: 'Open Traffic & Protocols → HTTP & API, send a real GET request to any public HTTPS endpoint, and inspect the DNS / TCP / TLS timing breakdown and response headers.',
      ru: 'Откройте «Трафик и протоколы → HTTP и API», отправьте GET-запрос на любой HTTPS-адрес и разберите заголовки ответа и тайминги.'
    },
    practiceCommand: {
      id: 'lt-cmd-proxy',
      title: { en: 'Inspect WinHTTP system proxy settings', ru: 'Проверить системный прокси WinHTTP' },
      command: 'netsh winhttp show proxy',
      shell: 'cmd',
      explanation: {
        en: 'Shows whether a machine-wide WinHTTP proxy is configured for Windows services.',
        ru: 'Показывает, задан ли системный прокси WinHTTP для служб Windows.'
      }
    }
  },
  {
    id: 'lt-4-network-triage',
    level: 4,
    order: 13,
    title: { en: 'Layer-by-Layer Network Troubleshooting', ru: 'Послойная методика диагностики сети' },
    shortSubtitle: {
      en: '127.0.0.1 → Gateway → External IP → DNS → Port/Firewall → Packet Capture (NDIS vs App)',
      ru: '127.0.0.1 → Шлюз → Внешний IP → DNS → Порт/Firewall → Захват пакетов (NDIS vs приложение)'
    },
    summary: {
      en: 'Stop guessing when a network connection fails. Follow a deterministic isolation ladder from L1 link state up to L7 application sockets, and learn how to combine Packet Analyzer with Connections and Firewall logs.',
      ru: 'Перестаньте гадать при сетевых сбоях: используйте строгую лестницу локализации от L1-линка до L7-сокета и научитесь совмещать Packet Analyzer, Connections и Firewall.'
    },
    clickableTerms: [
      {
        id: 't-ip-vs-name',
        label: 'IP Works, Hostname Fails',
        prompt: {
          en: 'Give a concise 4-step diagnostic checklist when pinging an IP works, but opening a hostname fails on Windows.',
          ru: 'Дай чёткий чек-лист из 4 шагов, когда ping по IP работает, а открытие по доменному имени не работает в Windows.'
        }
      },
      {
        id: 't-rst-vs-drop',
        label: 'TCP RST vs Silent DROP',
        prompt: {
          en: 'How do you distinguish a closed port (TCP RST) from a firewall silent DROP or routing issue in Packet Analyzer and Test-NetConnection?',
          ru: 'Как по поведению пакетов и Test-NetConnection отличить закрытый порт (TCP RST) от тихой блокировки Firewall (DROP) или сбоя маршрута?'
        }
      },
      {
        id: 't-ndis-vs-app',
        label: 'Packet in Npcap, Missing in App',
        prompt: {
          en: 'If an inbound packet appears in Packet Analyzer (Npcap/NDIS) but the application never receives it, what Windows layers sit in between?',
          ru: 'Если входящий пакет виден в Packet Analyzer (Npcap/NDIS), но приложение его не получает — какие слои Windows находятся между ними?'
        }
      }
    ],
    windowsNodeIds: ['networking-stack', 'fw-tcpip', 'fw-wfp'],
    networkNodeIds: ['net-icmp', 'net-routing-nat', 'net-tcp'],
    liveLabLinks: [
      { label: { en: 'Open Network Diagnostics', ru: 'Открыть диагностику сети' }, target: 'network-live:diagnostics' },
      { label: { en: 'Open Packet Analyzer', ru: 'Открыть анализатор пакетов' }, target: 'traffic-lab:packets' }
    ],
    miniPractice: {
      en: 'Run the 4-step ladder in Network Live → Diagnostics: Ping 127.0.0.1 → Ping Gateway → DNS Lookup → Port Check, and use Visual Loupe (Ctrl+Shift+L) on any result to ask AI Mentor.',
      ru: 'Пройдите 4 шага в «Сеть Live → Диагностика»: Ping 127.0.0.1 → Ping шлюза → DNS Lookup → Port Check, а при вопросах выделите результат через Visual Loupe (Ctrl+Shift+L).'
    },
    practiceCommand: {
      id: 'lt-cmd-tnc',
      title: { en: 'Run Test-NetConnection TCP port check', ru: 'Проверить маршрут и TCP-порт через Test-NetConnection' },
      command: 'Test-NetConnection -ComputerName 1.1.1.1 -Port 443 | Select-Object ComputerName, RemotePort, InterfaceAlias, SourceAddress, TcpTestSucceeded',
      shell: 'powershell',
      explanation: {
        en: 'Tests routing, source interface selection, and TCP 443 reachability in one command.',
        ru: 'Проверяет маршрут, выбор исходящего интерфейса и доступность TCP 443 одной командой.'
      }
    }
  },
  {
    id: 'lt-4-windows-triage',
    level: 4,
    order: 14,
    title: { en: 'Layer-by-Layer Windows Incident Triage', ru: 'Послойная диагностика инцидентов Windows' },
    shortSubtitle: {
      en: 'Correlating Event Logs, Memory Commit, Disk Queue, Service dependencies & ACL errors',
      ru: 'Корреляция Event Log, Commit памяти, очереди диска, зависимостей служб и ошибок ACL'
    },
    summary: {
      en: 'Apply a repeatable triage methodology to real desktop/server slowdowns and crashes: separate CPU, Memory Commit, Disk I/O/minifilter, Service/EventLog, and Permission root causes without blind restarts.',
      ru: 'Применяйте воспроизводимую методику при тормозах и сбоях Windows: отделяйте CPU, Commit памяти, очередь диска/минифильтры, сбои служб в Event Log и права доступа вместо слепых перезагрузок.'
    },
    clickableTerms: [
      {
        id: 't-triage-slow',
        label: '4-Resource Bottleneck Triage',
        prompt: {
          en: 'Explain how to quickly isolate whether a slow Windows PC/server is bottlenecked by CPU, Memory Commit, Disk Queue/Minifilter, or Network.',
          ru: 'Объясни, как быстро определить, во что упирается тормозящий ПК/сервер Windows: CPU, Commit памяти, очередь диска/антивирус или сеть.'
        }
      },
      {
        id: 't-access-denied',
        label: 'Diagnosing "Access Denied"',
        prompt: {
          en: 'Walk through the 4 root causes of "Access Denied" in Windows: NTFS DACL, Share ACL, UAC Medium Integrity, and TrustedInstaller/EDR.',
          ru: 'Разбери 4 главные причины ошибки «Отказано в доступе» в Windows: NTFS DACL, Share ACL, отсутствие повышения UAC и TrustedInstaller/EDR.'
        }
      },
      {
        id: 't-event-timeline',
        label: 'Event Log Timeline Correlation',
        prompt: {
          en: 'How do you correlate System, Application, and Service Control Manager events around a crash timestamp?',
          ru: 'Как правильно сопоставлять события System, Application и Service Control Manager по времени вокруг момента сбоя?'
        }
      }
    ],
    windowsNodeIds: ['nt-executive', 'svc-events', 'ev-triage'],
    networkNodeIds: [],
    liveLabLinks: [
      { label: { en: 'Open PowerShell Console', ru: 'Открыть консоль PowerShell' }, target: 'powershell-console' }
    ],
    miniPractice: {
      en: 'Run a diagnostic command in PowerShell Console and click "Explain with AI Mentor" on the output to practice turning raw Windows telemetry into a structured root-cause hypothesis.',
      ru: 'Выполните диагностическую команду в «Консоль PowerShell» и нажмите «Объяснить с AI-ментором», чтобы отработать разбор реального вывода.'
    },
    practiceCommand: {
      id: 'lt-cmd-triage',
      title: { en: 'Quick 1-command host health snapshot', ru: 'Быстрый срез здоровья системы одной командой' },
      command: '$os=Get-CimInstance Win32_OperatingSystem; $m=Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory; [PSCustomObject]@{ UptimeH=[math]::Round(((Get-Date)-$os.LastBootUpTime).TotalHours,1); CommitPct=$m.PercentCommittedBytesInUse; AvailRAM_MB=$m.AvailableMBytes }',
      shell: 'powershell',
      explanation: {
        en: 'Captures Uptime, Commit %, and Available RAM MB in a single instant read-only snapshot.',
        ru: 'Снимает Uptime, процент Commit и доступную RAM в одном мгновенном read-only запросе.'
      }
    }
  },

  // =========================================================================
  // LEVEL 5 — ENTERPRISE INFRASTRUCTURE & BAVANET (3 topics)
  // =========================================================================
  {
    id: 'lt-5-lan-segmentation',
    level: 5,
    order: 15,
    title: { en: 'Internal DNS, DHCP & LAN Security', ru: 'Внутренний DNS, DHCP и безопасность LAN' },
    shortSubtitle: {
      en: 'DHCP reservations, internal DNS zones, VLAN segmentation, LAN topology & port auditing',
      ru: 'Резервации DHCP, внутренние зоны DNS, сегментация VLAN, топология LAN и аудит портов'
    },
    summary: {
      en: 'Move from a single PC to managing a whole local network (office or BavaNET home lab): plan static/reserved server IPs, internal DNS resolution, subnet discovery, and auditing exposed 0.0.0.0 listening ports.',
      ru: 'Перейдите от одного ПК к управлению целой сетью (офис или лаборатория BavaNET): резервации DHCP для серверов, внутренний DNS, карта устройств LAN и аудит открытых портов 0.0.0.0.'
    },
    clickableTerms: [
      {
        id: 't-dhcp-res',
        label: 'Static IP vs DHCP Reservation',
        prompt: {
          en: 'Compare static IP configuration vs DHCP reservations for servers and network gear in an office or home lab.',
          ru: 'Сравни статический IP и резервацию DHCP для серверов и сетевого оборудования в офисе и домашней лаборатории.'
        }
      },
      {
        id: 't-vlan-seg',
        label: '802.1Q VLAN Segmentation',
        prompt: {
          en: 'Explain how 802.1Q VLANs separate workstations, servers, IoT, and management traffic on a single physical switch.',
          ru: 'Объясни, как VLAN 802.1Q разделяют рабочие станции, серверы, IoT и управление на одном физическом коммутаторе.'
        }
      },
      {
        id: 't-0000-listen',
        label: '127.0.0.1 vs 0.0.0.0 Listening',
        prompt: {
          en: 'What is the security difference between a service listening on 127.0.0.1 vs 0.0.0.0, and how should admins audit it?',
          ru: 'В чём разница для безопасности между прослушиванием порта на 127.0.0.1 и на 0.0.0.0 и как это аудировать?'
        }
      }
    ],
    windowsNodeIds: ['net-dns-dhcp', 'sec-firewall'],
    networkNodeIds: ['ent-dns-dhcp', 'ent-firewall-sec'],
    liveLabLinks: [
      { label: { en: 'Open LAN & Security → Scanner', ru: 'Открыть сканер LAN' }, target: 'lan-security:scanner' },
      { label: { en: 'Open LAN & Security → Topology', ru: 'Открыть топологию LAN' }, target: 'lan-security:topology' }
    ],
    miniPractice: {
      en: 'Run a subnet scan in LAN & Security → Network Scanner, import discovered hosts into Topology, and review open security findings in Security & Reports.',
      ru: 'Запустите сканирование подсети в «LAN и безопасность → Сканер сети», импортируйте узлы в «Топологию» и просмотрите отчёт аудита безопасности.'
    },
    practiceCommand: {
      id: 'lt-cmd-0000',
      title: { en: 'Audit TCP ports exposed on 0.0.0.0', ru: 'Аудит TCP-портов, открытых на 0.0.0.0' },
      command: 'Get-NetTCPConnection -State Listen | Where-Object {$_.LocalAddress -eq "0.0.0.0"} | Select-Object LocalPort, OwningProcess, @{N="Process";E={(Get-Process -Id $_.OwningProcess -EA SilentlyContinue).Name}} | Sort-Object LocalPort',
      shell: 'powershell',
      explanation: {
        en: 'Lists every local TCP service accepting connections from the LAN rather than loopback only.',
        ru: 'Показывает все локальные TCP-службы, принимающие подключения из сети (а не только с localhost).'
      }
    }
  },
  {
    id: 'lt-5-ad-kerberos-smb',
    level: 5,
    order: 16,
    title: { en: 'Active Directory, Kerberos & SMB File Shares', ru: 'Active Directory, Kerberos и файловые службы SMB' },
    shortSubtitle: {
      en: 'How DNS SRV, Kerberos (88), LDAP (389), LSASS, GPO & SMB (445) Share ∩ NTFS work together',
      ru: 'Как DNS SRV, Kerberos (88), LDAP (389), LSASS, GPO и SMB (445) Share ∩ NTFS работают вместе'
    },
    summary: {
      en: 'Unite everything you learned about Windows Internals and Networking: see how Active Directory relies on internal DNS SRV records, time-synced Kerberos tickets inside LSASS, and SMB 3.x shares for SYSVOL and corporate data.',
      ru: 'Объедините все знания о Windows и сетях: как Active Directory опирается на DNS SRV, синхронизацию времени для Kerberos в LSASS и протокол SMB 3.x для SYSVOL и корпоративных файловых серверов.'
    },
    clickableTerms: [
      {
        id: 't-kerberos-flow',
        label: 'Kerberos TGT & Service Tickets',
        prompt: {
          en: 'Explain Kerberos authentication in Active Directory simply (AS-REQ, TGT, TGS, Service Ticket) and why DNS + NTP time sync are mandatory.',
          ru: 'Объясни просто, как работает Kerberos в Active Directory (TGT, TGS, сервисный билет) и почему без DNS и точного времени он не работает.'
        }
      },
      {
        id: 't-share-ntfs',
        label: 'Share ACL ∩ NTFS ACL',
        prompt: {
          en: 'Explain how Windows evaluates SMB Share permissions together with NTFS permissions, and the standard best practice.',
          ru: 'Объясни, как Windows совмещает права SMB Share и права NTFS, и как их правильно настраивают на корпоративных серверах.'
        }
      },
      {
        id: 't-ad-dns-rule',
        label: 'Why Never Put 8.8.8.8 on AD Clients',
        prompt: {
          en: 'Why should domain-joined Windows workstations NEVER have 8.8.8.8 configured as their secondary DNS server?',
          ru: 'Почему на рабочих станциях в домене Active Directory НИКОГДА нельзя прописывать 8.8.8.8 вторым DNS-сервером?'
        }
      }
    ],
    windowsNodeIds: ['sec-lsass', 'auth-srm-acl', 'reg-policies'],
    networkNodeIds: ['ent-ad-auth', 'ent-smb-files', 'net-smb'],
    liveLabLinks: [
      { label: { en: 'Open Network Explorer → Enterprise', ru: 'Открыть Карту сетей → Корпоративная сеть' }, target: 'windows-tools' }
    ],
    miniPractice: {
      en: 'Explore Active Directory & SMB in Network Explorer → Enterprise & LAN, then jump directly via the Windows Bridge to LSASS and ACLs in Windows Explorer.',
      ru: 'Изучите блоки Active Directory и SMB в «Карте сетей → Корпоративная сеть», затем перейдите по мосту прямо в LSASS и ACL в «Архитектуре Windows».'
    },
    practiceCommand: {
      id: 'lt-cmd-smb',
      title: { en: 'Check SMB services & local shares', ru: 'Проверить службы SMB и локальные общие ресурсы' },
      command: 'Get-Service LanmanWorkstation,LanmanServer | Format-Table Name,Status,StartType; Get-SmbShare | Select-Object Name, Path, Description | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Verifies SMB client/server services and lists configured shares on this host.',
        ru: 'Проверяет службы клиента/сервера SMB и список общих ресурсов на этом ПК.'
      }
    }
  },
  {
    id: 'lt-5-vpn-server-lab',
    level: 5,
    order: 17,
    title: { en: 'VPN Routing & Windows Server / BavaNET Lab', ru: 'VPN, маршрутизация и практика Windows Server / BavaNET' },
    shortSubtitle: {
      en: 'Virtual NICs, Full vs Split Tunnel, route metrics, multi-NIC servers & Dell PowerEdge lab mindset',
      ru: 'Виртуальные NIC, Full vs Split Tunnel, метрики маршрутов, серверы с несколькими NIC и BavaNET'
    },
    summary: {
      en: 'Bring your Windows & networking knowledge to real server and home-lab infrastructure: understand how VPN tunnels add virtual adapters and routes, how dual-NIC servers choose egress paths, and how to document your own BavaNET lab.',
      ru: 'Перенесите знания на реальные серверы и домашнюю лабораторию BavaNET: как VPN создаёт виртуальный интерфейс и маршруты, как серверы с несколькими NIC выбирают шлюз и как проектировать свою лабораторию.'
    },
    clickableTerms: [
      {
        id: 't-split-full-vpn',
        label: 'Split Tunnel vs Full Tunnel VPN',
        prompt: {
          en: 'Compare Split-Tunnel and Full-Tunnel VPN routing in Windows: how do route metrics and DNS suffixes behave in each?',
          ru: 'Сравни Split-Tunnel и Full-Tunnel VPN в Windows: как ведут себя метрики маршрутов и DNS в обоих режимах?'
        }
      },
      {
        id: 't-virtual-nic',
        label: 'Virtual NICs (VPN / Hyper-V / WSL)',
        prompt: {
          en: 'How do virtual network adapters (WireGuard, OpenVPN, Hyper-V vSwitch, WSL) plug into Windows NDIS and tcpip.sys?',
          ru: 'Как виртуальные сетевые адаптеры (WireGuard, OpenVPN, Hyper-V vSwitch, WSL) встраиваются в Windows NDIS и tcpip.sys?'
        }
      },
      {
        id: 't-bavanet-server',
        label: 'Windows Server Lab Checklist',
        prompt: {
          en: 'Give a practical engineering checklist for deploying and studying Windows Server (AD, DNS, DHCP, SMB, Firewall) on a home lab server like Dell PowerEdge R420.',
          ru: 'Дай практический инженерный чек-лист для развёртывания и изучения Windows Server (AD, DNS, DHCP, SMB, Firewall) на домашнем сервере вроде Dell PowerEdge R420.'
        }
      }
    ],
    windowsNodeIds: ['networking-stack', 'phys-firmware', 'drivers-hal'],
    networkNodeIds: ['ent-vpn-ras', 'net-routing-nat'],
    liveLabLinks: [
      { label: { en: 'Open LAN Topology Map', ru: 'Открыть топологию LAN' }, target: 'lan-security:topology' }
    ],
    miniPractice: {
      en: 'Inspect physical vs virtual adapters on your PC using the PowerShell command below, then ask AI Mentor how to map your BavaNET workstations and server cleanly.',
      ru: 'Сравните физические и виртуальные адаптеры на вашем ПК командой ниже, а затем обсудите с AI-ментором схему вашей лаборатории BavaNET.'
    },
    practiceCommand: {
      id: 'lt-cmd-vnics',
      title: { en: 'Compare physical vs virtual adapters & routes', ru: 'Сравнить физические и виртуальные адаптеры' },
      command: 'Get-NetAdapter | Select-Object Name, Status, Virtual, LinkSpeed, InterfaceDescription | Format-Table -AutoSize',
      shell: 'powershell',
      explanation: {
        en: 'Lists every physical and virtual adapter registered in Windows NDIS.',
        ru: 'Показывает все физические и виртуальные адаптеры, зарегистрированные в NDIS.'
      }
    }
  }
];

export function findLearningTopicById(id: string): LearningTrackTopic | undefined {
  return LEARNING_TRACK_TOPICS.find((t) => t.id === id);
}
