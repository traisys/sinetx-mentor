import type {
  NetworkExplorerNode,
  NetworkExplorerViewMode,
  NetworkLayerMeta
} from './networkExplorerTypes';

export const NETWORK_STACK_LAYERS: NetworkLayerMeta[] = [
  {
    id: 'l7-application',
    title: { en: 'Application Layer (L7)', ru: 'Прикладной уровень (L7 / Application)' },
    subtitle: {
      en: 'Protocols used directly by apps & services — HTTP/TLS, DNS, DHCP, SMB',
      ru: 'Протоколы приложений и служб — HTTP/TLS, DNS, DHCP, SMB'
    },
    accent: 'primary'
  },
  {
    id: 'l4-transport',
    title: { en: 'Transport Layer (L4)', ru: 'Транспортный уровень (L4 / Transport)' },
    subtitle: {
      en: 'Process-to-process delivery via ports — TCP streams & UDP datagrams',
      ru: 'Доставка между процессами по портам — потоки TCP и дейтаграммы UDP'
    },
    accent: 'secondary'
  },
  {
    id: 'l3-internet',
    title: { en: 'Internet / Network Layer (L3)', ru: 'Сетевой уровень (L3 / Internet)' },
    subtitle: {
      en: 'Logical addressing, routing across networks, NAT & ICMP diagnostics',
      ru: 'Логическая адресация IP, маршрутизация между сетями, NAT и диагностика ICMP'
    },
    accent: 'info'
  },
  {
    id: 'l2-link',
    title: { en: 'Link & Physical Layer (L2 / L1)', ru: 'Канальный и физический уровни (L2 / L1)' },
    subtitle: {
      en: 'Local frame delivery on Ethernet/Wi-Fi, MAC addresses & ARP resolution',
      ru: 'Передача кадров в локальной сети Ethernet/Wi-Fi, MAC-адреса и ARP'
    },
    accent: 'warning'
  }
];

export const NETWORK_EXPLORER_NODES: NetworkExplorerNode[] = [
  // =========================================================================
  // VIEW 1: TCP/IP & OSI STACK
  // =========================================================================
  {
    id: 'net-http-tls',
    view: 'stack',
    layer: 'l7-application',
    badge: 'TCP 80 / 443',
    title: { en: 'HTTP / HTTPS & TLS', ru: 'HTTP / HTTPS и шифрование TLS' },
    shortSubtitle: {
      en: 'Web & REST API request/response protocol secured by TLS certificates',
      ru: 'Протокол веб-запросов и REST API, защищённый сертификатами TLS'
    },
    purpose: {
      en: 'Carries web pages, REST/GraphQL APIs, and cloud traffic between clients and servers; TLS encrypts the transport channel and verifies server identity.',
      ru: 'Передаёт веб-страницы, REST/GraphQL API и облачный трафик; TLS шифрует канал и подтверждает подлинность сервера по сертификату.'
    },
    protocolDetails: ['Ports: 80 (HTTP), 443 (HTTPS)', 'TLS 1.2 / 1.3 Handshake & SNI', 'HTTP Methods (GET/POST) & Status Codes (2xx/4xx/5xx)', 'Windows Schannel / WinHTTP'],
    commonConfusions: {
      en: 'TLS is not a replacement for TCP — HTTPS still performs a TCP 3-way handshake first, then negotiates TLS before sending HTTP headers.',
      ru: 'TLS не заменяет TCP: при HTTPS сначала устанавливается TCP-соединение (3-way handshake), затем TLS-рукопожатие и только потом идут HTTP-заголовки.'
    },
    relatedNodeIds: ['net-tcp', 'net-dns', 'pj-app'],
    windowsBridgeIds: ['user-apps', 'win-api', 'net-winsock'],
    liveLabLinks: [
      { label: { en: 'Open HTTP & API Lab', ru: 'Открыть лабораторию HTTP и API' }, target: 'traffic-lab:http' },
      { label: { en: 'Inspect TLS in Packet Analyzer', ru: 'Смотреть TLS в Packet Analyzer' }, target: 'traffic-lab:packets' }
    ],
    practiceCommands: [
      {
        id: 'net-http-probe',
        title: { en: 'Test HTTPS port 443 connectivity', ru: 'Проверить доступность порта HTTPS 443' },
        command: 'Test-NetConnection -ComputerName learn.microsoft.com -Port 443 | Select-Object ComputerName, RemoteAddress, RemotePort, TcpTestSucceeded',
        shell: 'powershell',
        explanation: {
          en: 'Verifies DNS resolution and TCP 443 reachability to an HTTPS endpoint.',
          ru: 'Проверяет разрешение DNS и доступность TCP-порта 443 до внешнего HTTPS-узла.'
        }
      }
    ],
    troubleshooting: {
      en: 'Distinguish DNS failure vs TCP timeout (firewall/route) vs TLS certificate error (clock skew, untrusted root CA, proxy MITM) vs HTTP 4xx/5xx app errors.',
      ru: 'Разделяйте: сбой DNS, таймаут TCP (маршрут/Firewall), ошибку сертификата TLS (время/корневой CA/прокси) и прикладную ошибку HTTP 4xx/5xx.'
    },
    enterpriseContext: {
      en: 'Core daily workflow in Application Support: inspecting API latency, reverse proxies, corporate SSL inspection, and expired certificates.',
      ru: 'Ежедневная задача Application Support: анализ задержек API, обратных прокси, корпоративного SSL-инспектирования и истёкших сертификатов.'
    }
  },
  {
    id: 'net-dns',
    view: 'stack',
    layer: 'l7-application',
    badge: 'UDP/TCP 53',
    title: { en: 'DNS (Domain Name System)', ru: 'DNS (Система доменных имён)' },
    shortSubtitle: {
      en: 'Translates human hostnames into IP addresses and locates AD services (SRV)',
      ru: 'Преобразует доменные имена в IP-адреса и находит службы Active Directory (SRV)'
    },
    purpose: {
      en: 'Maps domain names to IPv4/IPv6 addresses (A/AAAA), mail servers (MX), aliases (CNAME), and Active Directory controllers (SRV).',
      ru: 'Сопоставляет имена с IPv4/IPv6 (A/AAAA), почтовыми серверами (MX), псевдонимами (CNAME) и контроллерами домена AD (SRV).'
    },
    protocolDetails: ['UDP 53 (standard queries), TCP 53 (large replies / zone transfer)', 'Record types: A, AAAA, CNAME, PTR, MX, SRV', 'Local cache + hosts file + Recursive Resolver'],
    commonConfusions: {
      en: 'DNS vs mDNS/LLMNR: DNS queries a configured DNS server (port 53), whereas mDNS (UDP 5353) broadcasts on the local subnet without a DNS server.',
      ru: 'DNS и mDNS: обычный DNS обращается к DNS-серверу (порт 53), а mDNS (UDP 5353) работает широковещательно только внутри локальной подсети.'
    },
    relatedNodeIds: ['net-udp', 'net-dhcp', 'pj-dns', 'ent-dns-dhcp'],
    windowsBridgeIds: ['net-dns-dhcp', 'system-services', 'fs-drivers'],
    liveLabLinks: [
      { label: { en: 'Run DNS Lookup in Diagnostics', ru: 'Проверить DNS в диагностике' }, target: 'network-live:diagnostics' },
      { label: { en: 'Capture DNS packets', ru: 'Перехватить DNS-пакеты' }, target: 'traffic-lab:packets' }
    ],
    practiceCommands: [
      {
        id: 'net-dns-resolve',
        title: { en: 'Resolve hostname via PowerShell DNS client', ru: 'Разрешить имя через Resolve-DnsName' },
        command: 'Resolve-DnsName learn.microsoft.com -Type A | Select-Object Name, Type, TTL, IPAddress',
        shell: 'powershell',
        explanation: {
          en: 'Performs a real DNS A-record query and displays TTL and resolved IP addresses.',
          ru: 'Выполняет DNS-запрос A-записи и показывает TTL и полученные IP-адреса.'
        }
      }
    ],
    troubleshooting: {
      en: 'Classic rule: "If IP works but name fails — it is DNS." Check configured DNS servers, `etc\\hosts`, and stale cache entries.',
      ru: 'Золотое правило: «Если по IP работает, а по имени нет — проблема в DNS». Проверяйте список DNS-серверов, файл `hosts` и кэш.'
    },
    enterpriseContext: {
      en: 'Internal DNS is the backbone of Active Directory; broken AD DNS immediately breaks domain logons, GPO, and Kerberos.',
      ru: 'Внутренний DNS — фундамент Active Directory: сбой DNS мгновенно ломает вход в домен, групповые политики и Kerberos.'
    }
  },
  {
    id: 'net-dhcp',
    view: 'stack',
    layer: 'l7-application',
    badge: 'UDP 67 / 68',
    title: { en: 'DHCP (Dynamic Host Configuration)', ru: 'DHCP (Автоматическая настройка IP)' },
    shortSubtitle: {
      en: 'DORA lease lifecycle — automatically assigns IP, subnet mask, gateway & DNS',
      ru: 'Цикл DORA — автоматически выдаёт IP-адрес, маску, шлюз и DNS-серверы'
    },
    purpose: {
      en: 'Eliminates manual IP configuration by leasing IPv4 parameters (IP, mask, default gateway, DNS servers, lease time) when a host joins a network.',
      ru: 'Избавляет от ручной настройки IP, выдавая узлу в аренду IP-адрес, маску подсети, шлюз по умолчанию и адреса DNS.'
    },
    protocolDetails: ['4-step DORA: Discover → Offer → Request → Acknowledge', 'UDP 68 (Client) ↔ UDP 67 (Server)', 'APIPA fallback (169.254.x.x) when no DHCP server responds'],
    commonConfusions: {
      en: 'A `169.254.x.x` address is NOT assigned by your router — it is Windows APIPA self-assigning because DHCP Discover got no answer.',
      ru: 'Адрес `169.254.x.x` выдан НЕ роутером — это Windows (APIPA) назначила его сама, когда DHCP-сервер не ответил.'
    },
    relatedNodeIds: ['net-dns', 'net-ip', 'ent-dns-dhcp'],
    windowsBridgeIds: ['net-dns-dhcp', 'system-services'],
    liveLabLinks: [
      { label: { en: 'Inspect IP Config in Diagnostics', ru: 'Смотреть IP-конфигурацию' }, target: 'network-live:diagnostics' },
      { label: { en: 'Open Network Live Overview', ru: 'Открыть обзор адаптеров' }, target: 'network-live:overview' }
    ],
    practiceCommands: [
      {
        id: 'net-dhcp-check',
        title: { en: 'Check DHCP status & lease on adapters', ru: 'Статус DHCP на сетевых адаптерах' },
        command: 'Get-NetIPInterface -AddressFamily IPv4 | Where-Object {$_.ConnectionState -eq "Connected"} | Select-Object InterfaceAlias, Dhcp, InterfaceMetric',
        shell: 'powershell',
        explanation: {
          en: 'Shows whether each connected IPv4 interface obtains its address via DHCP or static configuration.',
          ru: 'Показывает, получает ли каждый подключённый интерфейс IPv4-адрес по DHCP или задан статически.'
        }
      }
    ],
    troubleshooting: {
      en: 'Exhausted DHCP scopes, rogue DHCP servers on the LAN, or blocked UDP 67/68 prevent new clients from getting valid IPs.',
      ru: 'Переполнение пула DHCP, посторонний DHCP-сервер в сети или блокировка UDP 67/68 не дают устройствам получить рабочий IP.'
    },
    enterpriseContext: {
      en: 'In enterprise networks, DHCP relays (IP Helper) forward broadcasts across VLANs to central Windows Server DHCP clusters.',
      ru: 'В корпоративных сетях DHCP Relay (IP Helper) пересылает запросы между VLAN на центральные серверы DHCP.'
    }
  },
  {
    id: 'net-smb',
    view: 'stack',
    layer: 'l7-application',
    badge: 'TCP 445',
    title: { en: 'SMB (Server Message Block)', ru: 'SMB (Сетевой доступ к файлам)' },
    shortSubtitle: {
      en: 'Windows file sharing, shared folders (\\\\server\\share), printers & SYSVOL',
      ru: 'Общие папки Windows (\\\\server\\share), сетевые диски, принтеры и SYSVOL'
    },
    purpose: {
      en: 'Enables authenticated access to shared folders, printers, and named pipes across Windows workstations and servers.',
      ru: 'Обеспечивает аутентифицированный доступ к общим папкам, принтерам и именованным каналам между Windows-машинами и серверами.'
    },
    protocolDetails: ['TCP 445 (Direct SMB over TCP)', 'SMB 3.x supports encryption & signing', 'Windows Workstation (LanmanWorkstation) & Server (LanmanServer) services'],
    commonConfusions: {
      en: 'SMB Share permissions and NTFS permissions are evaluated TOGETHER — the most restrictive combination wins.',
      ru: 'Права общего ресурса (Share) и права NTFS действуют СОВМЕСТНО — итогом всегда становится наиболее строгое ограничение.'
    },
    relatedNodeIds: ['net-tcp', 'ent-smb-files', 'ent-ad-auth'],
    windowsBridgeIds: ['system-services', 'sec-uac-acl', 'sec-firewall'],
    liveLabLinks: [
      { label: { en: 'Check active SMB connections', ru: 'Проверить соединения TCP 445' }, target: 'network-live:connections' }
    ],
    practiceCommands: [
      {
        id: 'net-smb-check',
        title: { en: 'Inspect SMB client/server services & shares', ru: 'Службы SMB и локальные общие ресурсы' },
        command: 'Get-Service LanmanWorkstation,LanmanServer | Format-Table Name, Status, StartType; Get-SmbConnection -ErrorAction SilentlyContinue',
        shell: 'powershell',
        explanation: {
          en: 'Checks the Windows Workstation and Server services and lists any active outbound SMB sessions.',
          ru: 'Проверяет службы LanmanWorkstation и LanmanServer и показывает активные исходящие SMB-подключения.'
        }
      }
    ],
    troubleshooting: {
      en: 'Blocked TCP 445 on Public firewall profile, disabled SMBv1 on legacy NAS, or wrong NTFS/Share ACLs cause access failures.',
      ru: 'Блокировка TCP 445 в профиле Public, несовпадение версий SMB или ошибки в правах NTFS/Share — главные причины отказов доступа.'
    },
    enterpriseContext: {
      en: 'Active Directory Group Policies (SYSVOL/NETLOGON) and corporate file servers rely directly on SMB 3.x over TCP 445.',
      ru: 'Групповые политики Active Directory (SYSVOL/NETLOGON) и корпоративные файловые серверы работают напрямую поверх SMB 3.x.'
    }
  },
  {
    id: 'net-tcp',
    view: 'stack',
    layer: 'l4-transport',
    badge: 'Stateful · L4',
    title: { en: 'TCP (Transmission Control Protocol)', ru: 'TCP (Надёжный транспорт с установкой соединения)' },
    shortSubtitle: {
      en: '3-way handshake, sequence numbers, retransmissions, ports & socket states',
      ru: 'Тройное рукопожатие, нумерация байтов, повторы потерь, порты и состояния сокетов'
    },
    purpose: {
      en: 'Guarantees ordered, reliable, congestion-controlled byte streams between application sockets (HTTP, SMB, SSH, RDP, SQL).',
      ru: 'Гарантирует упорядоченную и надёжную доставку данных между сокетами приложений (HTTP, SMB, SSH, RDP, SQL).'
    },
    protocolDetails: ['3-Way Handshake: SYN → SYN-ACK → ACK', 'Key states: LISTEN, SYN_SENT, ESTABLISHED, TIME_WAIT, CLOSE_WAIT', 'Source Port (ephemeral) ↔ Destination Port (well-known)'],
    commonConfusions: {
      en: 'A TCP RST (Reset) means the remote host actively rejected the port (nothing listening or firewall reject), whereas repeated SYN with no reply usually means a silent firewall DROP or routing black hole.',
      ru: 'TCP RST означает активный отказ (порт закрыт), а повторяющиеся SYN без ответа — обычно тихую блокировку (DROP) на Firewall или потерю маршрута.'
    },
    relatedNodeIds: ['net-udp', 'net-ip', 'pj-socket'],
    windowsBridgeIds: ['net-tcpip', 'net-winsock', 'fw-tcpip'],
    liveLabLinks: [
      { label: { en: 'Inspect live TCP states & PIDs', ru: 'Смотреть живые TCP-состояния' }, target: 'network-live:connections' },
      { label: { en: 'Dissect TCP handshakes in Packet Analyzer', ru: 'Разобрать TCP-пакеты' }, target: 'traffic-lab:packets' }
    ],
    practiceCommands: [
      {
        id: 'net-tcp-states',
        title: { en: 'Count TCP connections grouped by State', ru: 'Сводка TCP-соединений по состояниям' },
        command: 'Get-NetTCPConnection | Group-Object State | Select-Object Name, Count | Sort-Object Count -Descending',
        shell: 'powershell',
        explanation: {
          en: 'Summarizes how many TCP sockets on this host are in Listen, Established, TimeWait, or CloseWait.',
          ru: 'Показывает распределение текущих TCP-сокетов на этом ПК по состояниям (Listen, Established, TimeWait и др.).'
        }
      }
    ],
    troubleshooting: {
      en: 'Growing `CLOSE_WAIT` sockets point to an app not closing connections properly; high retransmissions point to packet loss or congestion.',
      ru: 'Рост сокетов `CLOSE_WAIT` указывает на утечку соединений в приложении; частые ретрансмиссии — на потери пакетов в сети.'
    },
    enterpriseContext: {
      en: 'Reading TCP flags (SYN, ACK, RST, FIN) in Packet Analyzer is the fastest way to prove whether a bug is in the app, firewall, or network.',
      ru: 'Умение читать флаги TCP (SYN, ACK, RST, FIN) — самый быстрый способ доказать, где именно проблема: в коде, Firewall или сети.'
    }
  },
  {
    id: 'net-udp',
    view: 'stack',
    layer: 'l4-transport',
    badge: 'Stateless · L4',
    title: { en: 'UDP (User Datagram Protocol)', ru: 'UDP (Быстрая доставка дейтаграмм)' },
    shortSubtitle: {
      en: 'Connectionless low-overhead packets for DNS, DHCP, VoIP, QUIC & NTP',
      ru: 'Передача без установки соединения для DNS, DHCP, VoIP, QUIC и NTP'
    },
    purpose: {
      en: 'Sends lightweight datagrams without handshake or retransmission overhead when speed or simple request/reply matters more than guaranteed streams.',
      ru: 'Отправляет лёгкие пакеты без рукопожатия и накладных расходов, когда критична минимальная задержка (DNS, DHCP, VoIP, HTTP/3 QUIC).'
    },
    protocolDetails: ['8-byte header (Source Port, Dest Port, Length, Checksum)', 'No connection state or built-in retries', 'Used by DNS (53), DHCP (67/68), NTP (123), WireGuard, QUIC (443)'],
    commonConfusions: {
      en: 'Unlike TCP, UDP has no "ESTABLISHED" handshake — a port scan showing no reply cannot tell whether UDP is open or silently dropped.',
      ru: 'В отличие от TCP, у UDP нет рукопожатия — отсутствие ответа на UDP-пакет не позволяет сразу отличить открытый порт от тихого DROP.'
    },
    relatedNodeIds: ['net-tcp', 'net-dns', 'net-dhcp'],
    windowsBridgeIds: ['net-tcpip', 'net-winsock'],
    liveLabLinks: [
      { label: { en: 'View active UDP endpoints', ru: 'Смотреть активные UDP-порты' }, target: 'network-live:connections' }
    ],
    practiceCommands: [
      {
        id: 'net-udp-list',
        title: { en: 'List active UDP endpoints with PID', ru: 'Активные UDP-порты и PID процессов' },
        command: 'Get-NetUDPEndpoint | Select-Object -First 15 LocalAddress, LocalPort, OwningProcess | Sort-Object LocalPort',
        shell: 'powershell',
        explanation: {
          en: 'Lists processes currently bound to local UDP ports on Windows.',
          ru: 'Показывает процессы, слушающие локальные UDP-порты в Windows.'
        }
      }
    ],
    troubleshooting: {
      en: 'Check UDP packet loss or blocked return traffic when VoIP/video stutters, VPN tunnels stall, or DNS/NTP queries time out.',
      ru: 'При сбоях VoIP, подвисании VPN или таймаутах DNS/NTP проверяйте потери UDP и правила Firewall для обратного трафика.'
    },
    enterpriseContext: {
      en: 'Modern web (HTTP/3 QUIC on UDP 443) and VPNs (WireGuard, IPsec IKEv2 UDP 500/4500) make UDP troubleshooting essential.',
      ru: 'Современный веб (HTTP/3 QUIC на UDP 443) и VPN (WireGuard, IPsec UDP 500/4500) делают диагностику UDP обязательным навыком.'
    }
  },
  {
    id: 'net-ip',
    view: 'stack',
    layer: 'l3-internet',
    badge: 'IPv4 / IPv6',
    title: { en: 'IPv4 / IPv6 & Subnetting', ru: 'IPv4 / IPv6 и подсети (CIDR)' },
    shortSubtitle: {
      en: 'Logical host addressing, subnet masks (/24), private ranges (RFC 1918)',
      ru: 'Логическая адресация узлов, маски подсетей (/24) и приватные диапазоны'
    },
    purpose: {
      en: 'Identifies hosts logically across interconnected networks and determines whether a destination is on the local LAN or requires a router.',
      ru: 'Задаёт логические адреса узлов между сетями и определяет, находится ли получатель в локальной подсети или за маршрутизатором.'
    },
    protocolDetails: ['CIDR notation (e.g. 192.168.0.0/24)', 'Private RFC 1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16', 'Loopback: 127.0.0.1 / ::1'],
    commonConfusions: {
      en: 'Your IP address identifies the logical destination across the internet, while the MAC address changes at EVERY router hop.',
      ru: 'IP-адрес определяет конечного получателя сквозь все сети, тогда как MAC-адрес перезаписывается на КАЖДОМ маршрутизаторе.'
    },
    relatedNodeIds: ['net-routing-nat', 'net-arp', 'pj-route-arp'],
    windowsBridgeIds: ['net-tcpip', 'networking-stack'],
    liveLabLinks: [
      { label: { en: 'Scan local subnet in LAN & Security', ru: 'Сканировать подсеть в LAN' }, target: 'lan-security:scanner' },
      { label: { en: 'View interfaces in Network Live', ru: 'Открыть обзор интерфейсов' }, target: 'network-live:overview' }
    ],
    practiceCommands: [
      {
        id: 'net-ip-list',
        title: { en: 'Inspect IPv4 addresses & prefix lengths', ru: 'IPv4-адреса и маски подсетей' },
        command: 'Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress, PrefixLength, AddressState | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Displays all IPv4 addresses and CIDR prefix lengths configured on this computer.',
          ru: 'Выводит все IPv4-адреса и длину префикса CIDR на этом компьютере.'
        }
      }
    ],
    troubleshooting: {
      en: 'Wrong subnet mask or duplicate IP conflict causes intermittent drops only to specific hosts in the same LAN.',
      ru: 'Неверная маска подсети или конфликт одинаковых IP-адресов вызывает хаотичные обрывы связи внутри локальной сети.'
    },
    enterpriseContext: {
      en: 'VLAN segmentation in offices and home labs (like BavaNET) relies on clean CIDR subnet planning.',
      ru: 'Сегментация VLAN в офисах и домашней лаборатории BavaNET строится на грамотном планировании подсетей CIDR.'
    }
  },
  {
    id: 'net-routing-nat',
    view: 'stack',
    layer: 'l3-internet',
    badge: 'Gateway / NAT',
    title: { en: 'Routing, Default Gateway & NAT', ru: 'Маршрутизация, шлюз и NAT' },
    shortSubtitle: {
      en: 'Longest-prefix route lookup, Default Gateway (0.0.0.0/0) & LAN-to-WAN NAT',
      ru: 'Выбор маршрута по длине префикса, шлюз 0.0.0.0/0 и трансляция адресов NAT'
    },
    purpose: {
      en: 'Determines the next-hop router for every outgoing IP packet; NAT translates private LAN IPs to a shared public WAN IP on the edge router.',
      ru: 'Определяет следующий маршрутизатор (Next Hop) для каждого пакета; NAT транслирует приватные адреса LAN в публичный адрес WAN.'
    },
    protocolDetails: ['Longest Prefix Match + Route Metric', 'Default route: 0.0.0.0/0 → Default Gateway', 'NAT / PAT (Port Address Translation)'],
    commonConfusions: {
      en: 'NAT is NOT a security firewall by itself — it is an address/port translation mechanism that happens to block unsolicited inbound connections unless port-forwarded.',
      ru: 'NAT сам по себе — не брандмауэр, а механизм подмены IP/портов, который просто не знает, куда направить неожиданный входящий пакет без проброса.'
    },
    relatedNodeIds: ['net-ip', 'net-icmp', 'pj-router-nat'],
    windowsBridgeIds: ['net-tcpip', 'fw-tcpip'],
    liveLabLinks: [
      { label: { en: 'Inspect Routing Table in Diagnostics', ru: 'Открыть таблицу маршрутов' }, target: 'network-live:diagnostics' },
      { label: { en: 'View LAN Topology', ru: 'Открыть топологию LAN' }, target: 'lan-security:topology' }
    ],
    practiceCommands: [
      {
        id: 'net-route-default',
        title: { en: 'Inspect default & local IPv4 routes', ru: 'Шлюз по умолчанию и маршруты IPv4' },
        command: 'Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric | Select-Object -First 12 DestinationPrefix, NextHop, InterfaceAlias, RouteMetric | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows which gateway and interface Windows chooses first for outbound traffic.',
          ru: 'Показывает, какой шлюз и интерфейс Windows выбирает в первую очередь для исходящего трафика.'
        }
      }
    ],
    troubleshooting: {
      en: 'When VPN or a second NIC is active, route metrics decide which interface wins `0.0.0.0/0` — a common cause of "connected but no internet".',
      ru: 'При подключении VPN или второй сетевой карты метрика маршрута решает, куда уйдёт `0.0.0.0/0` — частая причина «подключено без интернета».'
    },
    enterpriseContext: {
      en: 'Core skill for multi-VLAN networks, site-to-site VPNs, and dual-homed Windows Servers.',
      ru: 'Базовый навык для сетей с несколькими VLAN, site-to-site VPN и серверов с несколькими сетевыми интерфейсами.'
    }
  },
  {
    id: 'net-icmp',
    view: 'stack',
    layer: 'l3-internet',
    badge: 'Ping / Trace',
    title: { en: 'ICMP (Ping & Traceroute)', ru: 'ICMP (Ping и Traceroute)' },
    shortSubtitle: {
      en: 'Network control & diagnostic messages — Echo Request/Reply, TTL Exceeded',
      ru: 'Служебные сообщения сети — Echo Request/Reply, истечение TTL, недоступность'
    },
    purpose: {
      en: 'Reports reachability, round-trip latency (Ping), hop-by-hop paths (Traceroute via TTL expiration), and routing/MTU errors.',
      ru: 'Проверяет доступность и задержку (Ping), строит путь по узлам (Traceroute через TTL) и сообщает об ошибках маршрутизации/MTU.'
    },
    protocolDetails: ['Echo Request (Type 8) / Echo Reply (Type 0)', 'Time Exceeded (Type 11) powers Traceroute', 'Destination Unreachable (Type 3)'],
    commonConfusions: {
      en: 'A failed Ping does NOT always mean the server is down — many hosts and Windows Public Firewall profiles block ICMP Echo while TCP 443 works fine.',
      ru: 'Отсутствие ответа на Ping НЕ всегда означает, что сервер выключен — Windows в профиле Public и многие серверы блокируют ICMP при работающем TCP 443.'
    },
    relatedNodeIds: ['net-routing-nat', 'net-ip'],
    windowsBridgeIds: ['net-tcpip', 'sec-firewall'],
    liveLabLinks: [
      { label: { en: 'Run Ping & Traceroute', ru: 'Запустить Ping и Traceroute' }, target: 'network-live:diagnostics' }
    ],
    practiceCommands: [
      {
        id: 'net-icmp-ping',
        title: { en: 'Ping loopback to verify local TCP/IP stack', ru: 'Проверка локального стека TCP/IP (Ping)' },
        command: 'Test-Connection -ComputerName 127.0.0.1 -Count 2',
        shell: 'powershell',
        explanation: {
          en: 'Verifies that the local Windows tcpip.sys stack responds to ICMP Echo.',
          ru: 'Проверяет, что локальный стек tcpip.sys в Windows отвечает на ICMP Echo.'
        }
      }
    ],
    troubleshooting: {
      en: 'Stepwise diagnostic order: Ping `127.0.0.1` (local stack) → Ping Default Gateway (LAN) → Ping `1.1.1.1` (WAN routing) → Ping hostname (DNS).',
      ru: 'Пошаговая диагностика: Ping `127.0.0.1` (стек) → Ping шлюза (LAN) → Ping `1.1.1.1` (маршрут WAN) → Ping по имени (DNS).'
    },
    enterpriseContext: {
      en: 'Blocking all ICMP blindly breaks Path MTU Discovery (PMTUD), causing mysterious hanging HTTPS/VPN transfers.',
      ru: 'Полная блокировка ICMP ломает Path MTU Discovery (PMTUD), из-за чего «зависают» крупные HTTPS- или VPN-передачи.'
    }
  },
  {
    id: 'net-ethernet',
    view: 'stack',
    layer: 'l2-link',
    badge: 'L2 / L1 · NIC',
    title: { en: 'Ethernet & Wi-Fi (802.3 / 802.11)', ru: 'Ethernet и Wi-Fi (802.3 / 802.11)' },
    shortSubtitle: {
      en: 'Physical link, L2 frames, VLAN tags (802.1Q), link speed & wireless channels',
      ru: 'Физический линк, L2-кадры, теги VLAN (802.1Q), скорость линка и каналы Wi-Fi'
    },
    purpose: {
      en: 'Transmits encapsulated L2 frames across copper/fiber Ethernet switches or Wi-Fi access points within the local broadcast domain.',
      ru: 'Передаёт L2-кадры по кабелю Ethernet через коммутаторы или по радиоканалу Wi-Fi внутри локального широковещательного домена.'
    },
    protocolDetails: ['Ethernet MTU: 1500 bytes payload', 'Link speed negotiation (100 Mbps / 1 Gbps / 2.5 Gbps)', 'Wi-Fi 2.4 / 5 / 6 GHz channels & RSSI'],
    commonConfusions: {
      en: 'A 1 Gbps Ethernet link speed shows only the local PC-to-switch cable rate, NOT your ISP internet bandwidth.',
      ru: 'Скорость линка 1 Gbps показывает только скорость кабеля между ПК и коммутатором/роутером, а НЕ скорость вашего интернета.'
    },
    relatedNodeIds: ['net-arp', 'pj-nic'],
    windowsBridgeIds: ['net-ndis', 'fw-nic', 'drivers-hal'],
    liveLabLinks: [
      { label: { en: 'Check Wi-Fi channels & signal', ru: 'Открыть Wi-Fi анализ' }, target: 'network-live:wireless' },
      { label: { en: 'Inspect NIC throughput', ru: 'Смотреть трафик адаптеров' }, target: 'network-live:overview' }
    ],
    practiceCommands: [
      {
        id: 'net-eth-link',
        title: { en: 'Inspect NIC link status, speed & MAC', ru: 'Статус линка, скорость и MAC адаптеров' },
        command: 'Get-NetAdapter | Select-Object Name, Status, LinkSpeed, MacAddress, InterfaceDescription | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Verifies physical/virtual adapter link state and negotiated link speed.',
          ru: 'Показывает статус подключения и согласованную скорость каждого сетевого адаптера.'
        }
      }
    ],
    troubleshooting: {
      en: 'Bad cables, 100 Mbps fallback, Wi-Fi channel overlap, or rising NIC Discards appear first at Layer 1/2.',
      ru: 'Плохой кабель, падение до 100 Мбит/с, пересечение каналов Wi-Fi или рост Discards видны именно на уровнях L1/L2.'
    },
    enterpriseContext: {
      en: 'Enterprise switches segment traffic with 802.1Q VLANs and enforce port security (802.1X) at Layer 2.',
      ru: 'Корпоративные коммутаторы разделяют трафик с помощью VLAN 802.1Q и контролируют доступ на портах (802.1X).'
    }
  },
  {
    id: 'net-arp',
    view: 'stack',
    layer: 'l2-link',
    badge: 'IP → MAC',
    title: { en: 'ARP & MAC Addressing', ru: 'ARP и MAC-адресация' },
    shortSubtitle: {
      en: 'Resolves local IPv4 addresses into physical L2 MAC addresses (NDP for IPv6)',
      ru: 'Находит физический MAC-адрес устройства по его локальному IPv4-адресу'
    },
    purpose: {
      en: 'Bridges Layer 3 (IP) and Layer 2 (Ethernet) on the local subnet so your NIC knows which hardware MAC address to stamp onto outgoing frames.',
      ru: 'Связывает L3 (IP) и L2 (Ethernet) в локальной сети, чтобы сетевая карта знала MAC-адрес получателя или шлюза.'
    },
    protocolDetails: ['ARP Request (Broadcast FF:FF:FF:FF:FF:FF) → ARP Reply (Unicast)', 'Cached in Windows Neighbor/ARP table', 'IPv6 uses NDP (Neighbor Discovery Protocol) instead of ARP'],
    commonConfusions: {
      en: 'ARP ONLY works inside your local subnet — for remote internet IPs, Windows ARPs for the Default Gateway’s MAC address, never the remote server’s MAC.',
      ru: 'ARP работает ТОЛЬКО внутри локальной подсети: для внешних IP Windows узнаёт по ARP MAC-адрес шлюза, а не удалённого сервера.'
    },
    relatedNodeIds: ['net-ethernet', 'net-ip', 'pj-route-arp'],
    windowsBridgeIds: ['net-tcpip', 'net-ndis'],
    liveLabLinks: [
      { label: { en: 'Inspect live ARP Table in Diagnostics', ru: 'Смотреть таблицу ARP' }, target: 'network-live:diagnostics' },
      { label: { en: 'Discover LAN MAC vendors in Scanner', ru: 'Сканер устройств LAN' }, target: 'lan-security:scanner' }
    ],
    practiceCommands: [
      {
        id: 'net-arp-table',
        title: { en: 'Inspect Windows IPv4 ARP / Neighbor Cache', ru: 'Таблица ARP (Neighbor Cache) Windows' },
        command: 'Get-NetNeighbor -AddressFamily IPv4 | Where-Object {$_.State -in "Reachable","Stale","Permanent"} | Select-Object -First 15 InterfaceAlias, IPAddress, LinkLayerAddress, State | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Displays live IP-to-MAC mappings cached by Windows tcpip.sys.',
          ru: 'Показывает живые сопоставления IP → MAC в кэше Windows tcpip.sys.'
        }
      }
    ],
    troubleshooting: {
      en: 'Missing gateway entry in ARP cache means Layer 2 communication with your router/switch is broken.',
      ru: 'Отсутствие MAC-адреса шлюза в таблице ARP означает разрыв связи на уровне L2 с роутером или коммутатором.'
    },
    enterpriseContext: {
      en: 'ARP spoofing / gratuitous ARP monitoring is a classic LAN security check (and also powers Mentorium LAN Scanner).',
      ru: 'Контроль ARP-подмены (ARP Spoofing) и обнаружение узлов в подсети — базовый инструмент безопасности LAN.'
    }
  },

  // =========================================================================
  // VIEW 2: PACKET JOURNEY (7-Step End-to-End Flow)
  // =========================================================================
  {
    id: 'pj-app',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 1 · User Mode',
    title: { en: '1. Application Request (Browser / App)', ru: '1. Запрос приложения (Браузер / Клиент)' },
    shortSubtitle: {
      en: 'User opens https://example.com — app prepares an HTTP/API request',
      ru: 'Пользователь открывает https://example.com — приложение формирует HTTP-запрос'
    },
    purpose: {
      en: 'Initiates network communication from User Mode without touching hardware directly.',
      ru: 'Инициирует сетевой запрос в User Mode, не имея прямого доступа к сетевой карте.'
    },
    protocolDetails: ['URL parsing (scheme, host, port 443, path)', 'Calls Windows API / Winsock / WinHTTP'],
    commonConfusions: {
      en: 'Applications talk to hostnames and logical sockets — they do not construct Ethernet frames or ARP packets.',
      ru: 'Приложения работают с именами и сокетами — они не собирают Ethernet-кадры и ARP-запросы вручную.'
    },
    relatedNodeIds: ['pj-dns', 'net-http-tls'],
    windowsBridgeIds: ['user-apps', 'win-api'],
    liveLabLinks: [
      { label: { en: 'Test requests in HTTP & API Lab', ru: 'Тест в HTTP и API Lab' }, target: 'traffic-lab:http' }
    ],
    practiceCommands: [
      {
        id: 'pj-app-procs',
        title: { en: 'Top processes with active TCP connections', ru: 'Процессы с активными TCP-соединениями' },
        command: 'Get-NetTCPConnection -State Established | Group-Object OwningProcess | Sort-Object Count -Descending | Select-Object -First 8 @{N="PID";E={$_.Name}}, @{N="Process";E={(Get-Process -Id $_.Name -EA SilentlyContinue).Name}}, Count',
        shell: 'powershell',
        explanation: {
          en: 'Shows which running apps currently hold the most established TCP connections.',
          ru: 'Показывает, какие работающие приложения держат больше всего установленных TCP-соединений.'
        }
      }
    ],
    troubleshooting: {
      en: 'Check proxy settings (`netsh winhttp show proxy`) and browser DevTools Network tab first when only one app fails.',
      ru: 'Если не работает только одно приложение, сначала проверяйте настройки прокси и ошибки на уровне приложения.'
    },
    enterpriseContext: {
      en: 'Separating app-layer failures (auth/proxy/TLS) from OS/network failures is the core of Application Support triage.',
      ru: 'Быстрое разделение прикладных сбоев (прокси/авторизация/TLS) и сетевых — основа работы Application Support.'
    }
  },
  {
    id: 'pj-dns',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 2 · Name → IP',
    title: { en: '2. DNS Name Resolution', ru: '2. Разрешение имени через DNS' },
    shortSubtitle: {
      en: 'Windows Dnscache checks local cache → hosts file → configured DNS server',
      ru: 'Служба Dnscache проверяет локальный кэш → файл hosts → DNS-сервер'
    },
    purpose: {
      en: 'Converts the target domain name into a routable IPv4/IPv6 address before any TCP packet can be sent.',
      ru: 'Преобразует доменное имя в IP-адрес, прежде чем стек сможет отправить первый TCP-пакет.'
    },
    protocolDetails: ['Order: Process cache → Dnscache → etc\\hosts → DNS Server (UDP 53)'],
    commonConfusions: {
      en: 'Even if you type a URL in HTTPS, the DNS lookup happens FIRST (and unless DoH is enabled, DNS queries travel in plain UDP 53).',
      ru: 'Даже при открытии HTTPS-сайта DNS-запрос выполняется ПЕРВЫМ (и без DoH идёт открыто по UDP 53).'
    },
    relatedNodeIds: ['pj-app', 'pj-socket', 'net-dns'],
    windowsBridgeIds: ['net-dns-dhcp', 'fs-drivers'],
    liveLabLinks: [
      { label: { en: 'Run DNS Lookup', ru: 'Проверить DNS' }, target: 'network-live:diagnostics' }
    ],
    practiceCommands: [
      {
        id: 'pj-dns-cache',
        title: { en: 'Inspect Windows DNS Resolver Cache (sample)', ru: 'Записи кэша DNS Windows (пример)' },
        command: 'Get-DnsClientCache | Select-Object -First 12 Entry, Type, Status, Data, TimeToLive | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows real cached DNS records currently held by the Windows Dnscache service.',
          ru: 'Показывает реальные кэшированные DNS-записи в службе Windows Dnscache.'
        }
      }
    ],
    troubleshooting: {
      en: 'Stale cache or `hosts` overrides cause connections to go to an old server IP.',
      ru: 'Устаревший кэш или запись в `hosts` отправляют запросы на старый IP-адрес.'
    },
    enterpriseContext: {
      en: 'Split-horizon DNS resolves internal corporate domains to private LAN IPs while public users resolve external IPs.',
      ru: 'Split-horizon DNS отдаёт внутренние IP внутри компании и внешние IP снаружи.'
    }
  },
  {
    id: 'pj-socket',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 3 · Ring 3 → 0',
    title: { en: '3. Winsock, AFD.sys & TCP Handshake', ru: '3. Winsock, AFD.sys и TCP-рукопожатие' },
    shortSubtitle: {
      en: 'ws2_32.dll opens a socket → syscall into afd.sys → tcpip.sys initiates SYN',
      ru: 'ws2_32.dll открывает сокет → syscall в afd.sys → tcpip.sys отправляет SYN'
    },
    purpose: {
      en: 'Transitions the connection request across the User/Kernel boundary and allocates an ephemeral local TCP port.',
      ru: 'Переводит запрос через границу User/Kernel Mode и выделяет локальный эфемерный TCP-порт.'
    },
    protocolDetails: ['ws2_32.dll → ntdll.dll (syscall) → afd.sys → tcpip.sys', 'TCP SYN → SYN-ACK → ACK, then TLS Handshake'],
    commonConfusions: {
      en: 'Your client uses a high random Source Port (e.g. 54120) while connecting to Destination Port 443.',
      ru: 'Клиент использует случайный высокий исходный порт (напр. 54120) для подключения к порту назначения 443.'
    },
    relatedNodeIds: ['pj-dns', 'pj-firewall', 'net-tcp'],
    windowsBridgeIds: ['net-winsock', 'syscall-boundary', 'net-tcpip'],
    liveLabLinks: [
      { label: { en: 'Inspect live sockets', ru: 'Живые сокеты в Connections' }, target: 'network-live:connections' }
    ],
    practiceCommands: [
      {
        id: 'pj-sock-est',
        title: { en: 'Inspect active outbound HTTPS (443) sockets', ru: 'Активные исходящие HTTPS (443) сокеты' },
        command: 'Get-NetTCPConnection -RemotePort 443 -State Established | Select-Object -First 12 LocalPort, RemoteAddress, RemotePort, OwningProcess | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Shows live ephemeral local ports connected to remote port 443.',
          ru: 'Показывает локальные эфемерные порты, соединённые с удалённым портом 443.'
        }
      }
    ],
    troubleshooting: {
      en: 'If sockets stick in `SYN_SENT`, packets are being dropped downstream or blocked by a firewall.',
      ru: 'Если сокеты зависают в `SYN_SENT`, пакеты блокируются брандмауэром или теряются по пути.'
    },
    enterpriseContext: {
      en: 'High-traffic proxies/APIs must monitor ephemeral port ranges to avoid SNAT/port exhaustion.',
      ru: 'На нагруженных серверах и прокси важно контролировать диапазон эфемерных портов, чтобы избежать их исчерпания.'
    }
  },
  {
    id: 'pj-firewall',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 4 · Kernel Filter',
    title: { en: '4. Windows Firewall & WFP Inspection', ru: '4. Проверка в Windows Firewall / WFP' },
    shortSubtitle: {
      en: 'WFP evaluates compiled MpsSvc/BFE & EDR rules at kernel speed before sending',
      ru: 'Ядерный движок WFP проверяет правила MpsSvc/BFE и EDR до отправки пакета'
    },
    purpose: {
      en: 'Enforces process, port, IP, and network-profile security rules inside Kernel Mode.',
      ru: 'Проверяет политики безопасности по процессу, порту, IP и сетевому профилю внутри режима ядра.'
    },
    protocolDetails: ['Management → MpsSvc → BFE → WFP (ALE & Transport layers)', 'Can Permit, Block, or Audit (Event ID 5156/5157)'],
    commonConfusions: {
      en: 'Outbound connections are allowed by default in standard Windows profiles, while unsolicited inbound connections are blocked unless an Allow rule matches.',
      ru: 'По умолчанию в Windows исходящие соединения разрешены, а неожиданные входящие — заблокированы без явного разрешающего правила.'
    },
    relatedNodeIds: ['pj-socket', 'pj-route-arp', 'ent-firewall-sec'],
    windowsBridgeIds: ['sec-firewall', 'fw-wfp', 'fw-bfe', 'fw-mpssvc'],
    liveLabLinks: [
      { label: { en: 'Open LAN & Security Audit', ru: 'Открыть аудит безопасности' }, target: 'lan-security:security' }
    ],
    practiceCommands: [
      {
        id: 'pj-fw-check',
        title: { en: 'Check MpsSvc, BFE & active profiles', ru: 'Проверить MpsSvc, BFE и профили' },
        command: 'Get-Service MpsSvc,BFE | Format-Table Name, Status; Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction',
        shell: 'powershell',
        explanation: {
          en: 'Verifies live firewall service health and default actions.',
          ru: 'Проверяет статус служб брандмауэра и действия по умолчанию.'
        }
      }
    ],
    troubleshooting: {
      en: 'Jump to Windows Explorer → Windows Firewall (Level 3) to run the full on-demand Live Check.',
      ru: 'Перейдите в Windows Explorer → Windows Firewall (Level 3) для запуска полной живой проверки Live Check.'
    },
    enterpriseContext: {
      en: 'Zero-trust endpoints restrict even outbound traffic on critical servers via WFP/GPO.',
      ru: 'На защищённых серверах политики WFP/GPO ограничивают даже исходящие подключения.'
    }
  },
  {
    id: 'pj-route-arp',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 5 · Route & ARP',
    title: { en: '5. Routing Table & ARP Next-Hop', ru: '5. Таблица маршрутов и ARP до шлюза' },
    shortSubtitle: {
      en: 'tcpip.sys selects egress NIC & gateway IP, then resolves gateway MAC via ARP',
      ru: 'tcpip.sys выбирает интерфейс и шлюз, затем узнаёт MAC шлюза через ARP'
    },
    purpose: {
      en: 'Decides which local interface sends the packet and stamps the next-hop router’s L2 MAC address.',
      ru: 'Определяет исходящий интерфейс и подставляет L2 MAC-адрес следующего узла (или шлюза).'
    },
    protocolDetails: ['Route lookup in tcpip.sys', 'ARP lookup for local target or Default Gateway'],
    commonConfusions: {
      en: 'Destination IP stays set to the final remote server; Destination MAC is set to your local router.',
      ru: 'IP получателя остаётся адресом конечного сервера, а MAC получателя — это MAC вашего локального роутера.'
    },
    relatedNodeIds: ['pj-firewall', 'pj-nic', 'net-routing-nat', 'net-arp'],
    windowsBridgeIds: ['net-tcpip', 'fw-tcpip'],
    liveLabLinks: [
      { label: { en: 'Inspect Routes & ARP Table', ru: 'Смотреть маршруты и ARP' }, target: 'network-live:diagnostics' }
    ],
    practiceCommands: [
      {
        id: 'pj-route-find',
        title: { en: 'Find exact route Windows picks for 1.1.1.1', ru: 'Какой маршрут Windows выберет до 1.1.1.1' },
        command: 'Find-NetRoute -RemoteIPAddress 1.1.1.1 | Select-Object InterfaceAlias, NextHop, DestinationPrefix, RouteMetric',
        shell: 'powershell',
        explanation: {
          en: 'Asks Windows tcpip.sys directly which interface and next-hop gateway it selects for an external IP.',
          ru: 'Напрямую спрашивает tcpip.sys, какой интерфейс и шлюз он выберет для внешнего IP.'
        }
      }
    ],
    troubleshooting: {
      en: '`Find-NetRoute` immediately exposes VPN split-tunnel or dual-NIC routing mistakes.',
      ru: '`Find-NetRoute` мгновенно выявляет ошибки маршрутизации при активном VPN или нескольких адаптерах.'
    },
    enterpriseContext: {
      en: 'Fastest built-in Windows command to verify asymmetric or unexpected routing paths.',
      ru: 'Самая быстрая встроенная команда Windows для проверки маршрута до конкретного узла.'
    }
  },
  {
    id: 'pj-nic',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 6 · Wire / Radio',
    title: { en: '6. NDIS, Npcap & Network Adapter', ru: '6. NDIS, Npcap и сетевой адаптер' },
    shortSubtitle: {
      en: 'ndis.sys hands frame to NIC miniport; Npcap taps packets here for Packet Analyzer',
      ru: 'ndis.sys передаёт кадр драйверу NIC; здесь же Npcap перехватывает пакеты'
    },
    purpose: {
      en: 'Serializes the L2 Ethernet/Wi-Fi frame onto the physical network medium.',
      ru: 'Преобразует L2-кадр в электрические, оптические или радиосигналы в локальной сети.'
    },
    protocolDetails: ['tcpip.sys → ndis.sys → Npcap LWF → NIC Miniport → Cable/Wi-Fi'],
    commonConfusions: {
      en: 'Npcap captures packets at the NDIS layer — which is why Packet Analyzer sees raw Ethernet + IP + TCP headers.',
      ru: 'Npcap работает на уровне NDIS — поэтому Packet Analyzer видит полные заголовки Ethernet + IP + TCP.'
    },
    relatedNodeIds: ['pj-route-arp', 'pj-router-nat', 'net-ethernet'],
    windowsBridgeIds: ['net-ndis', 'fw-nic', 'drivers-hal'],
    liveLabLinks: [
      { label: { en: 'Capture live frames in Packet Analyzer', ru: 'Открыть Packet Analyzer' }, target: 'traffic-lab:packets' }
    ],
    practiceCommands: [
      {
        id: 'pj-nic-counters',
        title: { en: 'Check live NIC packet counters', ru: 'Счётчики кадров и ошибок NIC' },
        command: 'Get-NetAdapterStatistics | Select-Object Name, SentUnicastPackets, ReceivedUnicastPackets, ReceivedDiscardedPackets',
        shell: 'powershell',
        explanation: {
          en: 'Inspects sent/received frames and hardware discards at the adapter level.',
          ru: 'Показывает переданные/принятые кадры и отбросы на уровне сетевого адаптера.'
        }
      }
    ],
    troubleshooting: {
      en: 'If packets leave Npcap/NIC cleanly but never get replies, the problem is outside your PC (switch, router, ISP, or remote host).',
      ru: 'Если пакеты уходят с NIC в Packet Analyzer, но ответа нет — причина уже за пределами ПК (свитч, роутер, провайдер).'
    },
    enterpriseContext: {
      en: 'NIC driver updates and offloading settings (RSS/LSO/Checksum) are frequent server tuning items.',
      ru: 'Настройка драйверов NIC и аппаратного offloading — частая задача оптимизации серверов.'
    }
  },
  {
    id: 'pj-router-nat',
    view: 'journey',
    layer: 'packet-journey',
    badge: 'Step 7 · LAN → WAN',
    title: { en: '7. Router, NAT & Remote Server', ru: '7. Роутер, NAT и удалённый сервер' },
    shortSubtitle: {
      en: 'Gateway strips LAN MAC, rewrites private IP via NAT, forwards across ISP hops',
      ru: 'Шлюз меняет MAC, подменяет приватный IP через NAT и отправляет пакет в Интернет'
    },
    purpose: {
      en: 'Connects your private LAN subnet to external networks and tracks NAT sessions so return packets reach your exact PC.',
      ru: 'Выводит трафик из частной локальной сети во внешнюю сеть и хранит таблицу NAT для доставки ответов обратно на ваш ПК.'
    },
    protocolDetails: ['Gateway strips L2 header, decrements IP TTL by 1', 'NAT rewrites Private Source IP:Port → Public WAN IP:Port'],
    commonConfusions: {
      en: 'Traceroute reveals every Layer 3 router hop along this path by sending packets with TTL = 1, 2, 3...',
      ru: 'Traceroute показывает каждый L3-маршрутизатор на этом пути, отправляя пакеты с TTL = 1, 2, 3...'
    },
    relatedNodeIds: ['pj-nic', 'net-routing-nat', 'net-icmp'],
    windowsBridgeIds: ['net-tcpip'],
    liveLabLinks: [
      { label: { en: 'Run Traceroute in Diagnostics', ru: 'Запустить Traceroute' }, target: 'network-live:diagnostics' },
      { label: { en: 'Map LAN & Gateway in Topology', ru: 'Открыть топологию LAN' }, target: 'lan-security:topology' }
    ],
    practiceCommands: [
      {
        id: 'pj-trace-cmd',
        title: { en: 'Quick 3-hop traceroute preview', ru: 'Быстрый Traceroute (первые 3 узла)' },
        command: 'tracert -d -h 3 1.1.1.1',
        shell: 'cmd',
        explanation: {
          en: 'Shows the first 3 Layer 3 router hops leaving your LAN without slow reverse-DNS lookups.',
          ru: 'Показывает первые 3 маршрутизатора на выходе из вашей сети без задержек на обратный DNS.'
        }
      }
    ],
    troubleshooting: {
      en: 'Double-NAT (ISP router + home router) or ISP CGNAT affects inbound port forwarding and VPN hosting.',
      ru: 'Двойной NAT или провайдерский CGNAT мешают пробросу портов и входящим VPN-подключениям.'
    },
    enterpriseContext: {
      en: 'In corporate & BavaNET setups, edge routers/firewalls manage VLAN inter-routing, VPN tunnels, and WAN failover.',
      ru: 'В корпоративных сетях и BavaNET пограничный маршрутизатор управляет маршрутизацией между VLAN, VPN и резервированием WAN.'
    }
  },

  // =========================================================================
  // VIEW 3: ENTERPRISE & BAVANET INFRASTRUCTURE
  // =========================================================================
  {
    id: 'ent-dns-dhcp',
    view: 'enterprise',
    layer: 'enterprise',
    badge: 'Core Infra',
    title: { en: 'Internal DNS & DHCP Infrastructure', ru: 'Внутренний DNS и DHCP в сети' },
    shortSubtitle: {
      en: 'How workstations obtain leases, register hostnames & resolve internal servers',
      ru: 'Как станции получают адреса, регистрируют имена и находят внутренние серверы'
    },
    purpose: {
      en: 'Provides zero-touch IP onboarding and consistent internal hostname resolution for workstations, servers, and lab gear.',
      ru: 'Обеспечивает автоматическую выдачу адресов и единое разрешение имён для станций, серверов и лабораторных узлов.'
    },
    protocolDetails: ['DHCP Scope + Reservations for servers/printers', 'Internal DNS zones + Forwarders to upstream DNS'],
    commonConfusions: {
      en: 'Servers should use static IPs or DHCP reservations (never random leases) so DNS records and firewall rules stay stable.',
      ru: 'Серверам назначают статические IP или резервации DHCP, чтобы их адреса и DNS-записи не менялись.'
    },
    relatedNodeIds: ['net-dns', 'net-dhcp', 'ent-ad-auth'],
    windowsBridgeIds: ['net-dns-dhcp', 'system-services'],
    liveLabLinks: [
      { label: { en: 'Scan active LAN devices', ru: 'Сканировать устройства LAN' }, target: 'lan-security:scanner' },
      { label: { en: 'Open Network Diagnostics', ru: 'Открыть диагностику сети' }, target: 'network-live:diagnostics' }
    ],
    practiceCommands: [
      {
        id: 'ent-ip-all',
        title: { en: 'Full ipconfig /all (DHCP, Lease, DNS)', ru: 'Полный ipconfig /all (DHCP, аренда, DNS)' },
        command: 'ipconfig /all',
        shell: 'cmd',
        explanation: {
          en: 'Shows DHCP server IP, lease timestamps, gateway, and DNS servers for every adapter.',
          ru: 'Показывает адрес DHCP-сервера, срок аренды, шлюз и DNS-серверы для всех адаптеров.'
        }
      }
    ],
    troubleshooting: {
      en: 'Always verify that domain-joined machines point ONLY to internal AD DNS servers — mixing `8.8.8.8` as secondary breaks AD lookups.',
      ru: 'В домене AD клиентам нельзя указывать `8.8.8.8` вторым DNS — это ломает разрешение внутренних доменных имён.'
    },
    enterpriseContext: {
      en: 'Foundation of both corporate offices and home lab servers (e.g. Windows Server on Dell PowerEdge R420).',
      ru: 'Основа как корпоративных сетей, так и домашней серверной инфраструктуры (например, Windows Server в BavaNET).'
    }
  },
  {
    id: 'ent-ad-auth',
    view: 'enterprise',
    layer: 'enterprise',
    badge: 'AD / Kerberos',
    title: { en: 'Active Directory, Kerberos & LSASS', ru: 'Active Directory, Kerberos и LSASS' },
    shortSubtitle: {
      en: 'Domain authentication uniting DNS SRV records, Kerberos (88), LDAP (389) & LSASS',
      ru: 'Доменная аутентификация: DNS SRV, Kerberos (88), LDAP (389) и процесс LSASS'
    },
    purpose: {
      en: 'Centralizes identity, Single Sign-On (Kerberos tickets), computer policies (GPO), and resource authorization across Windows networks.',
      ru: 'Централизует учётные записи, единый вход (билеты Kerberos), групповые политики (GPO) и права доступа в сети Windows.'
    },
    protocolDetails: ['Kerberos: TCP/UDP 88', 'LDAP/LDAPS: TCP 389 / 636', 'Windows LSASS + Netlogon + DNS SRV records'],
    commonConfusions: {
      en: 'Active Directory is not just a user database — it tightly depends on DNS (to find DCs), NTP time sync (Kerberos), and SMB (for GPO SYSVOL).',
      ru: 'Active Directory — это не просто база пользователей: она жёстко зависит от DNS, точного времени (Kerberos) и SMB (для SYSVOL).'
    },
    relatedNodeIds: ['ent-dns-dhcp', 'ent-smb-files'],
    windowsBridgeIds: ['sec-lsass', 'sec-uac-acl', 'net-dns-dhcp'],
    liveLabLinks: [
      { label: { en: 'Open Windows Tools Hub', ru: 'Открыть инструменты Windows' }, target: 'windows-tools' }
    ],
    practiceCommands: [
      {
        id: 'ent-ad-whoami',
        title: { en: 'Inspect machine domain/workgroup & logon identity', ru: 'Домен/рабочая группа и текущая учётная запись' },
        command: 'Get-CimInstance Win32_ComputerSystem | Select-Object Name, Domain, PartOfDomain, UserName',
        shell: 'powershell',
        explanation: {
          en: 'Checks whether this workstation is in a Workgroup or joined to an Active Directory domain.',
          ru: 'Показывает, находится ли этот ПК в рабочей группе (Workgroup) или в домене Active Directory.'
        }
      }
    ],
    troubleshooting: {
      en: 'Top 3 AD failures: (1) wrong DNS server, (2) clock drift > 5 minutes, (3) blocked Kerberos/SMB ports.',
      ru: 'Топ-3 причины сбоев AD: (1) неверный DNS, (2) расхождение времени > 5 минут, (3) закрытые порты Kerberos/SMB.'
    },
    enterpriseContext: {
      en: 'Directly connects Windows Internals (`LSASS`, tokens, SIDs) with networking (`DNS`, `TCP 88/389/445`).',
      ru: 'Наглядно связывает Windows Internals (`LSASS`, токены, SID) с сетевыми протоколами (`DNS`, `TCP 88/389/445`).'
    }
  },
  {
    id: 'ent-smb-files',
    view: 'enterprise',
    layer: 'enterprise',
    badge: 'File Access',
    title: { en: 'SMB File Services & Permissions', ru: 'Файловые службы SMB и права доступа' },
    shortSubtitle: {
      en: 'Workstation/Server services, TCP 445, Share ACL + NTFS ACL evaluation',
      ru: 'Службы Workstation/Server, TCP 445 и совместная проверка прав Share + NTFS'
    },
    purpose: {
      en: 'Delivers shared folders, departmental storage, and server deployment shares across the LAN.',
      ru: 'Обеспечивает доступ к сетевым папкам, общим хранилищам и ресурсам серверов в локальной сети.'
    },
    protocolDetails: ['TCP 445', 'LanmanWorkstation (client) & LanmanServer (host)', 'Effective permission = Share ACL ∩ NTFS ACL'],
    commonConfusions: {
      en: 'Giving "Everyone: Full Control" on the Share while tightening NTFS ACLs is standard Microsoft practice — NTFS enforces the real security.',
      ru: 'В корпоративной практике на уровне Share часто ставят широкие права (Authenticated Users), а реальный доступ тонко ограничивают через NTFS ACL.'
    },
    relatedNodeIds: ['net-smb', 'ent-ad-auth', 'ent-firewall-sec'],
    windowsBridgeIds: ['sec-uac-acl', 'system-services', 'exec-io'],
    liveLabLinks: [
      { label: { en: 'Check SMB connections', ru: 'Смотреть соединения' }, target: 'network-live:connections' }
    ],
    practiceCommands: [
      {
        id: 'ent-smb-shares',
        title: { en: 'List local Windows SMB shares (read-only)', ru: 'Список локальных общих ресурсов SMB' },
        command: 'Get-SmbShare | Select-Object Name, Path, Description | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Lists administrative (C$, ADMIN$) and user-defined SMB shares on this machine.',
          ru: 'Показывает системные (C$, ADMIN$) и пользовательские общие папки SMB на этом ПК.'
        }
      }
    ],
    troubleshooting: {
      en: 'Verify TCP 445 reachability (`Test-NetConnection`), active credentials, and both Share + NTFS permissions.',
      ru: 'Проверяйте доступность TCP 445, используемые учётные данные и оба уровня прав (Share и NTFS).'
    },
    enterpriseContext: {
      en: 'Understanding SMB + NTFS + Kerberos solves 80% of corporate file-server support tickets.',
      ru: 'Понимание связки SMB + NTFS + Kerberos решает большинство заявок по корпоративным файловым серверам.'
    }
  },
  {
    id: 'ent-vpn-ras',
    view: 'enterprise',
    layer: 'enterprise',
    badge: 'Tunnel / RAS',
    title: { en: 'VPN, Virtual NICs & Routing', ru: 'VPN, виртуальные интерфейсы и маршрутизация' },
    shortSubtitle: {
      en: 'Encrypted tunnels (WireGuard/IPsec/OpenVPN), virtual adapters & split vs full tunnel',
      ru: 'Шифрованные туннели (WireGuard/IPsec/OpenVPN), виртуальные адаптеры и маршруты'
    },
    purpose: {
      en: 'Extends a private corporate or home-lab network securely over untrusted public networks by encapsulating packets inside an encrypted tunnel.',
      ru: 'Безопасно соединяет удалённый компьютер с корпоративной или домашней сетью, инкапсулируя пакеты в шифрованный туннель.'
    },
    protocolDetails: ['Virtual TUN/TAP adapter in Windows', 'Full Tunnel (all 0.0.0.0/0 via VPN) vs Split Tunnel (only internal subnets)', 'DNS suffix & NRPT rules'],
    commonConfusions: {
      en: 'A VPN does not magically replace your physical NIC — it adds a virtual interface that wraps inner IP packets inside outer encrypted UDP/TCP packets sent through your physical NIC.',
      ru: 'VPN не заменяет физическую сетевую карту: он создаёт виртуальный интерфейс, который упаковывает внутренние пакеты в шифрованный трафик поверх обычного адаптера.'
    },
    relatedNodeIds: ['net-routing-nat', 'net-udp', 'ent-firewall-sec'],
    windowsBridgeIds: ['net-tcpip', 'net-ndis', 'fw-nic'],
    liveLabLinks: [
      { label: { en: 'Inspect all adapters & routes', ru: 'Проверить адаптеры и маршруты' }, target: 'network-live:diagnostics' }
    ],
    practiceCommands: [
      {
        id: 'ent-vpn-nics',
        title: { en: 'Inspect physical & virtual adapters', ru: 'Физические и виртуальные адаптеры' },
        command: 'Get-NetAdapter | Select-Object Name, Status, Virtual, InterfaceDescription, LinkSpeed | Format-Table -AutoSize',
        shell: 'powershell',
        explanation: {
          en: 'Distinguishes hardware NICs from virtual VPN/Hyper-V/WSL network adapters.',
          ru: 'Отделяет физические сетевые карты от виртуальных адаптеров VPN/Hyper-V/WSL.'
        }
      }
    ],
    troubleshooting: {
      en: 'When VPN connects but internal names fail to open, check VPN DNS servers and route table metrics.',
      ru: 'Если VPN подключён, но внутренние сайты не открываются — проверяйте DNS внутри туннеля и таблицу маршрутов.'
    },
    enterpriseContext: {
      en: 'Remote access VPNs and site-to-site tunnels are daily realities for sysadmins and remote engineers.',
      ru: 'Удалённый доступ по VPN и межсетевые туннели — ежедневная практика системных администраторов.'
    }
  },
  {
    id: 'ent-firewall-sec',
    view: 'enterprise',
    layer: 'enterprise',
    badge: 'Defense in Depth',
    title: { en: 'Host Firewall & Network Segmentation', ru: 'Хостовый Firewall и сегментация сети' },
    shortSubtitle: {
      en: 'Combining perimeter router rules with Windows Firewall (MpsSvc → BFE → WFP)',
      ru: 'Сочетание правил роутера с хостовым Windows Firewall (MpsSvc → BFE → WFP)'
    },
    purpose: {
      en: 'Limits lateral movement inside the LAN and restricts exposed listening ports on every Windows workstation and server.',
      ru: 'Ограничивает боковое перемещение внутри LAN и закрывает лишние открытые порты на рабочих станциях и серверах.'
    },
    protocolDetails: ['Perimeter Firewall (Router/VLAN) + Host Firewall (WFP)', 'Profiles: Domain, Private, Public', 'Audit exposed listening sockets regularly'],
    commonConfusions: {
      en: 'Even behind a home or corporate router, host Windows Firewall protects you from compromised devices inside the same LAN.',
      ru: 'Даже за роутером хостовый Windows Firewall защищает ПК от скомпрометированных устройств внутри той же локальной сети.'
    },
    relatedNodeIds: ['pj-firewall', 'ent-smb-files', 'ent-vpn-ras'],
    windowsBridgeIds: ['sec-firewall', 'fw-mpssvc', 'fw-bfe', 'fw-wfp'],
    liveLabLinks: [
      { label: { en: 'Open Security Audit & Reports', ru: 'Открыть аудит безопасности' }, target: 'lan-security:security' },
      { label: { en: 'Inspect exposed listening ports', ru: 'Проверить открытые порты' }, target: 'network-live:connections' }
    ],
    practiceCommands: [
      {
        id: 'ent-fw-listen',
        title: { en: 'Audit externally reachable listening TCP ports', ru: 'Аудит слушающих TCP-портов (0.0.0.0)' },
        command: 'Get-NetTCPConnection -State Listen | Where-Object {$_.LocalAddress -eq "0.0.0.0"} | Select-Object LocalPort, OwningProcess, @{N="Process";E={(Get-Process -Id $_.OwningProcess -EA SilentlyContinue).Name}} | Sort-Object LocalPort',
        shell: 'powershell',
        explanation: {
          en: 'Lists TCP services listening on all network interfaces (0.0.0.0) rather than localhost only.',
          ru: 'Показывает службы, слушающие на всех сетевых интерфейсах (0.0.0.0), а не только на localhost.'
        }
      }
    ],
    troubleshooting: {
      en: 'Use the Windows Firewall Level 3 Live Check inside Windows Explorer to inspect MpsSvc, BFE, and active profiles on this PC.',
      ru: 'Используйте Live Check в Windows Explorer → Windows Firewall (Level 3), чтобы сразу проверить MpsSvc, BFE и профили на этом ПК.'
    },
    enterpriseContext: {
      en: 'Defense in depth: never rely solely on the perimeter router when Windows WFP provides granular per-process filtering.',
      ru: 'Эшелонированная защита: периметровый роутер дополняется точной фильтрацией по процессам через Windows WFP.'
    }
  }
];

export function getNetworkNodesForView(view: NetworkExplorerViewMode): NetworkExplorerNode[] {
  return NETWORK_EXPLORER_NODES.filter((node) => node.view === view);
}

export function findNetworkNodeById(id: string): NetworkExplorerNode | undefined {
  return NETWORK_EXPLORER_NODES.find((node) => node.id === id);
}

/**
 * Reverse bridge: given a Windows Architecture node ID, returns related Network Explorer node IDs.
 */
export function findNetworkNodesBridgingWindowsId(windowsNodeId: string): NetworkExplorerNode[] {
  return NETWORK_EXPLORER_NODES.filter((node) => node.windowsBridgeIds.includes(windowsNodeId));
}
