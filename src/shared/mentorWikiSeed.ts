import type { MentorWikiCategory, MentorWikiEntry } from './aiTypes';

const SEED_TS = '2026-12-14T00:00:00.000Z';

function wiki(
  entry: Omit<MentorWikiEntry, 'sourceType' | 'isFavorite' | 'createdAt' | 'updatedAt'>
): MentorWikiEntry {
  return {
    ...entry,
    sourceType: 'builtin',
    isFavorite: false,
    createdAt: SEED_TS,
    updatedAt: SEED_TS
  };
}

export const VALID_MENTOR_WIKI_CATEGORIES: readonly MentorWikiCategory[] = [
  'protocols',
  'tcpip-routing',
  'dns-dhcp-ad',
  'windows-tools',
  'security',
  'saved'
];

export function sanitizeMentorWikiCategory(raw: unknown): MentorWikiCategory {
  if (typeof raw === 'string' && VALID_MENTOR_WIKI_CATEGORIES.includes(raw as MentorWikiCategory)) {
    return raw as MentorWikiCategory;
  }
  return 'saved';
}

/**
 * Offline starter Wiki glossary of core networking, Windows & Active Directory concepts
 * where sysadmins frequently encounter look-alike acronyms (0 tokens, instant search).
 */
export const BUILTIN_MENTOR_WIKI_ENTRIES: readonly MentorWikiEntry[] = [
  wiki({
    id: 'wiki-nat-pat',
    category: 'tcpip-routing',
    title: 'NAT / PAT (Network & Port Address Translation)',
    summary: 'Translates private LAN IPs (192.168.x.x / 10.x.x.x) into a public WAN IP on the router.',
    confusedWith: 'Routing vs NAT (Routing forwards between subnets without changing IPs; NAT rewrites source/destination IP & port).',
    tags: ['nat', 'pat', 'router', 'wan', 'lan', 'port-forwarding'],
    contentMarkdown: `### Что такое NAT и PAT?
**NAT (Network Address Translation)** — подмена IP-адресов в заголовках пакетов на границе сети (обычно на роутере).
**PAT (Port Address Translation / NAPT)** — самый частый вид NAT («один внешний IP на весь офис»), когда роутер различает сессии разных ПК по **номеру исходного TCP/UDP-порта**.

### Зачем это сисадмину
- Позволяет десяткам устройств в локальной сети (RFC 1918: \`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`) выходить в интернет через один публичный IP.
- **Port Forwarding (DNAT)** пробрасывает входящий порт снаружи на внутренний сервер.

\`\`\`powershell
Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4Address, IPv4DefaultGateway
\`\`\``
  }),
  wiki({
    id: 'wiki-arp-ndp',
    category: 'protocols',
    title: 'ARP & NDP (IP → MAC Resolution)',
    summary: 'Maps Layer 3 IP addresses to Layer 2 physical MAC addresses inside the local broadcast domain.',
    confusedWith: 'ARP (IPv4 broadcast) vs NDP (IPv6 ICMPv6 multicast) vs DNS (Hostname → IP).',
    tags: ['arp', 'ndp', 'mac', 'l2', 'broadcast', 'neighbor'],
    contentMarkdown: `### Суть ARP и NDP
**ARP (Address Resolution Protocol)** работает в IPv4: когда ПК знает IP соседа в своей подсети (или IP шлюза), но не знает его MAC-адрес, он кричит в локалку broadcast-запрос: *«У кого 192.168.0.1? Скажи свой MAC!»*.
В IPv6 вместо ARP работает **NDP (Neighbor Discovery Protocol)** поверх ICMPv6.

### Типичные проблемы
- Нет записи шлюза в ARP → проблема на уровне кабеля/VLAN/коммутатора (L1–L2).
- Два разных MAC отвечают на один IP → **конфликт IP** или **ARP-спуфинг**.

\`\`\`powershell
Get-NetNeighbor -AddressFamily IPv4 | Sort-Object State, IPAddress
\`\`\``
  }),
  wiki({
    id: 'wiki-dhcp-apipa',
    category: 'dns-dhcp-ad',
    title: 'DHCP & APIPA (169.254.x.x)',
    summary: 'Automatic IP/Mask/Gateway/DNS lease assignment (DORA) and Windows fallback when DHCP fails.',
    confusedWith: 'DHCP (issues IP leases, UDP 67/68) vs DNS (resolves names to IPs, UDP/TCP 53).',
    tags: ['dhcp', 'apipa', 'dora', '169.254', 'lease', 'udp-67'],
    contentMarkdown: `### Как работает DHCP (цикл DORA)
1. **Discover** — клиент ищет DHCP-сервер (broadcast).
2. **Offer** — сервер предлагает свободный IP.
3. **Request** — клиент просит закрепить этот IP.
4. **Acknowledge** — сервер подтверждает аренду (Lease) + выдаёт маску, шлюз и DNS.

### Что такое APIPA (\`169.254.0.0/16\`)
Если DHCP-сервер не ответил, Windows сама назначает временный адрес из \`169.254.x.x\`. Увидел такой адрес — **DHCP недоступен или нет связи с сегментом**.

\`\`\`powershell
ipconfig /all
\`\`\``
  }),
  wiki({
    id: 'wiki-dns-mdns-llmnr',
    category: 'dns-dhcp-ad',
    title: 'DNS vs mDNS vs LLMNR',
    summary: 'Name resolution hierarchy: central DNS server (port 53) vs local multicast discovery (mDNS 5353, LLMNR 5355).',
    confusedWith: 'DNS (central server / AD DC) vs mDNS (Bonjour/.local, UDP 5353) vs LLMNR (Windows fallback, UDP 5355).',
    tags: ['dns', 'mdns', 'llmnr', 'ptr', 'a-record', 'port-53'],
    contentMarkdown: `### В чём разница?
- **DNS (UDP/TCP 53)** — основной сервер имён (в домене AD это почти всегда твой **Domain Controller**).
- **mDNS (UDP 5353)** — Multicast DNS для локальных устройств (\`*.local\`, принтеры, Apple/Linux).
- **LLMNR (UDP 5355)** — резервный широковещательный поиск Windows, если DNS не ответил (в корпоративных сетях его часто отключают через GPO ради безопасности).

### Диагностика
Если по IP сервер пингуется, а по имени нет — **99% проблема в DNS**.

\`\`\`powershell
Resolve-DnsName google.com
Get-DnsClientServerAddress -AddressFamily IPv4
\`\`\``
  }),
  wiki({
    id: 'wiki-tcp-udp-flags',
    category: 'protocols',
    title: 'TCP vs UDP & TCP Flags (SYN, ACK, RST, FIN)',
    summary: 'Reliable connection-oriented TCP (3-way handshake) vs fast connectionless UDP.',
    confusedWith: 'RST (abrupt reset / port closed or firewall block) vs FIN (graceful connection close).',
    tags: ['tcp', 'udp', 'syn', 'ack', 'rst', 'fin', 'handshake', 'l4'],
    contentMarkdown: `### TCP vs UDP
- **TCP** гарантирует доставку и порядок пакетов через **3-way handshake**: \`SYN → SYN-ACK → ACK\`. Используется для HTTP/HTTPS, SMB, RDP, SSH, LDAP.
- **UDP** просто отправляет датаграммы без установки соединения (быстрее, меньше накладных расходов). Используется для DNS, DHCP, NTP, VoIP, QUIC.

### Как читать флаги в Packet Analyzer
- Много \`SYN\` без ответа → порт закрыт (Silent Drop файрволом) или хост недоступен.
- Пришёл \`RST\` → порт закрыт или соединение жёстко сброшено.
- \`Retransmission\` → потери пакетов на линии.

\`\`\`powershell
Test-NetConnection -ComputerName 1.1.1.1 -Port 443
\`\`\``
  }),
  wiki({
    id: 'wiki-tcp-states',
    category: 'protocols',
    title: 'TCP States (LISTEN, ESTABLISHED, TIME_WAIT, CLOSE_WAIT)',
    summary: 'Meaning of socket states shown in Connection Monitor and Get-NetTCPConnection.',
    confusedWith: 'TIME_WAIT (normal 2-min cooldown after local close) vs CLOSE_WAIT (remote closed, local app has not closed socket yet).',
    tags: ['tcp', 'listen', 'established', 'time_wait', 'close_wait', 'sockets'],
    contentMarkdown: `### Основные состояния сокетов
- **LISTEN** — служба на твоём ПК ждёт входящих подключений на этом порту.
- **ESTABLISHED** — активный обмен данными прямо сейчас.
- **SYN_SENT** — ПК пытается подключиться, но ответа пока нет (часто признак блокировки или недоступного хоста).
- **TIME_WAIT** — соединение закрыто корректно, ОС держит порт пару минут, чтобы отбросить запоздавшие пакеты (это норма).
- **CLOSE_WAIT** — удалённая сторона закрыла соединение, а локальное приложение ещё не освободило сокет (если их сотни — утечка в программе).

\`\`\`powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess | Sort-Object LocalPort
\`\`\``
  }),
  wiki({
    id: 'wiki-cidr-subnet',
    category: 'tcpip-routing',
    title: 'CIDR & Subnet Masks (/24, /16, /26)',
    summary: 'Defines which IP addresses belong to the same local network and which require the Default Gateway.',
    confusedWith: '/24 (255.255.255.0 — 254 hosts) vs /25 (126 hosts) vs /32 (single host route).',
    tags: ['cidr', 'subnet', 'mask', 'ipv4', 'broadcast', 'gateway'],
    contentMarkdown: `### Зачем нужна маска подсети
Маска делит IPv4-адрес на **часть сети** и **часть хоста**:
- \`/24\` (\`255.255.255.0\`) — 254 хоста (\`.1\`–\`.254\`, \`.0\` — сеть, \`.255\` — broadcast).
- \`/25\` (\`255.255.255.128\`) — 126 хостов.
- \`/26\` (\`255.255.255.192\`) — 62 хоста.
- \`/16\` (\`255.255.0.0\`) — 65 534 хоста.

Если целевой IP **внутри твоей маски** — пакет идёт напрямую по MAC (ARP). Если **снаружи** — уходит на **Default Gateway**.

\`\`\`powershell
Get-NetIPAddress -AddressFamily IPv4 | Format-Table InterfaceAlias, IPAddress, PrefixLength -AutoSize
\`\`\``
  }),
  wiki({
    id: 'wiki-gateway-metric',
    category: 'tcpip-routing',
    title: 'Default Gateway & Route Metric (0.0.0.0/0)',
    summary: 'How Windows chooses which adapter and router to use when multiple interfaces are active.',
    confusedWith: 'Higher metric vs Lower metric (in Windows/TCP-IP, LOWER metric = HIGHER priority!).',
    tags: ['route', 'gateway', 'metric', '0.0.0.0', 'routing-table'],
    contentMarkdown: `### Таблица маршрутизации и метрика
Запись **\`0.0.0.0/0\`** — это **маршрут по умолчанию (Default Route)**: туда уходит весь трафик, для которого нет более точного маршрута.

### Золотое правило метрики
Если у ПК одновременно активны Ethernet, Wi-Fi и VPN, у каждого может быть свой маршрут. Windows складывает **RouteMetric + InterfaceMetric** и выбирает маршрут с **НАИМЕНЬШЕЙ суммарной метрикой**.

\`\`\`powershell
Get-NetRoute -AddressFamily IPv4 | Sort-Object RouteMetric | Format-Table DestinationPrefix, NextHop, InterfaceAlias, RouteMetric -AutoSize
\`\`\``
  }),
  wiki({
    id: 'wiki-vlan',
    category: 'tcpip-routing',
    title: 'VLAN (802.1Q Virtual LAN)',
    summary: 'Logical segmentation of a physical switch into isolated Layer 2 broadcast domains.',
    confusedWith: 'Access port (single untagged VLAN for PCs) vs Trunk port (multiple tagged 802.1Q VLANs between switches/routers).',
    tags: ['vlan', '802.1q', 'switch', 'trunk', 'access', 'l2'],
    contentMarkdown: `### Что такое VLAN
**VLAN (Virtual Local Area Network)** позволяет на одном физическом коммутаторе разделить сеть на изолированные сегменты (например, VLAN 10 — Офис, VLAN 20 — Серверы, VLAN 30 — Гостевой Wi-Fi).

### Access vs Trunk
- **Access-порт** — подключается обычный ПК/принтер (трафик без тега).
- **Trunk-порт** — соединяет свитч со свитчом или роутером, помечая кадры 4-байтным тегом **IEEE 802.1Q**.
- Чтобы устройства из разных VLAN общались, нужен маршрутизатор (**Inter-VLAN Routing**).`
  }),
  wiki({
    id: 'wiki-icmp-ttl',
    category: 'protocols',
    title: 'ICMP, Ping, Traceroute & TTL',
    summary: 'Network reachability diagnostics and Time-To-Live hop counter.',
    confusedWith: 'IP TTL (hop count decrement per router, e.g. 64 Linux / 128 Windows) vs DNS TTL (cache lifetime in seconds).',
    tags: ['icmp', 'ping', 'traceroute', 'ttl', 'hops', 'latency'],
    contentMarkdown: `### Что показывает TTL в Ping
**TTL (Time To Live)** — защита от бесконечных петель маршрутизации. Каждый роутер на пути уменьшает TTL на 1; когда TTL достигает 0, пакет уничтожается и возвращается ICMP *Time Exceeded* (именно на этом работает **Traceroute**!).

### Быстрый лайфхак по стартовому TTL
- \`TTL ≈ 64\` → обычно **Linux / macOS / роутер / MikroTik**;
- \`TTL ≈ 128\` → **Windows / Windows Server**;
- \`TTL ≈ 255\` → сетевое оборудование (**Cisco** и др.).

\`\`\`powershell
Test-Connection -ComputerName 8.8.8.8 -Count 4
\`\`\``
  }),
  wiki({
    id: 'wiki-smb-cifs',
    category: 'dns-dhcp-ad',
    title: 'SMB / CIFS (Port 445 — Windows File Shares)',
    summary: 'Server Message Block protocol used for shared folders, printers, and SYSVOL/NETLOGON in Active Directory.',
    confusedWith: 'SMB v2/v3 (modern, encrypted, TCP 445) vs SMBv1/CIFS (legacy, insecure, disabled in modern Windows).',
    tags: ['smb', 'cifs', 'port-445', 'shares', 'sysvol', 'windows-server'],
    contentMarkdown: `### Суть SMB
**SMB (Server Message Block)** — главный протокол Windows для доступа к сетевым папкам (\`\\\\server\\share\`), принтерам и доменным политикам (\`SYSVOL\`). Работает по **TCP 445**.

### Почему не открывается шара?
1. Закрыт порт **TCP 445** в Windows Firewall;
2. Не совпадают **Share Permissions** или **NTFS-права**;
3. Проблемы с DNS / Kerberos / учётными данными.

\`\`\`powershell
Get-SmbConnection
Get-SmbShare
\`\`\``
  }),
  wiki({
    id: 'wiki-ldap-ad',
    category: 'dns-dhcp-ad',
    title: 'Active Directory, LDAP (389) & LDAPS (636)',
    summary: 'Directory service storing domain users, computers, groups, and GPOs.',
    confusedWith: 'LDAP (TCP/UDP 389, plaintext unless signed/sealed) vs LDAPS (TCP 636, encrypted over TLS) vs Global Catalog (3268/3269).',
    tags: ['ad', 'active-directory', 'ldap', 'ldaps', 'dc', 'gpo', 'port-389'],
    contentMarkdown: `### Как ПК в домене общается с Active Directory
- **DNS (53)** — находит контроллер домена (SRV-записи \`_ldap._tcp.dc._msdcs\`);
- **Kerberos (88)** — выдаёт билеты аутентификации (TGT/TGS);
- **LDAP / LDAPS (389 / 636)** — читает и ищет объекты в каталоге (пользователи, группы, OU);
- **SMB (445)** — забирает файлы групповых политик (GPO) из \`SYSVOL\`.

\`\`\`powershell
nltest /dsgetdc:
gpresult /r
\`\`\``
  }),
  wiki({
    id: 'wiki-kerberos-ntlm',
    category: 'security',
    title: 'Kerberos (Port 88) vs NTLM Authentication',
    summary: 'Ticket-based domain authentication (Kerberos) vs legacy challenge-response (NTLM).',
    confusedWith: 'Kerberos (requires accurate time sync <= 5 min & DNS/SPN) vs NTLM (fallback when connecting by IP instead of hostname).',
    tags: ['kerberos', 'ntlm', 'ad', 'port-88', 'tickets', 'auth', 'security'],
    contentMarkdown: `### Главное отличие
- **Kerberos (TCP/UDP 88)** — стандарт Active Directory. Пароль не гоняется по сети; клиент получает билет у KDC (контроллера домена). **Критично:** разница часов между ПК и DC не должна превышать **5 минут**, и обращаться нужно по **имени (FQDN)**, а не по IP!
- **NTLM** — устаревший запасной механизм (часто включается автоматически, если заходишь на сервер по IP-адресу).

\`\`\`powershell
klist
\`\`\``
  }),
  wiki({
    id: 'wiki-tls-sni',
    category: 'security',
    title: 'TLS / SSL / HTTPS & SNI',
    summary: 'Transport encryption, X.509 certificates, and Server Name Indication.',
    confusedWith: 'SSL (deprecated & insecure) vs TLS 1.2/1.3 (modern encryption).',
    tags: ['tls', 'ssl', 'https', 'sni', 'certificates', 'port-443'],
    contentMarkdown: `### Что видно в трафике HTTPS (TCP 443)
Даже при шифровании TLS в самом первом пакете **ClientHello** открытым текстом передаётся **SNI (Server Name Indication)** — имя домена, к которому подключается клиент (чтобы сервер знал, какой сертификат отдать). Именно SNI извлекает наш **HTTP & API Analyzer** из \`.pcapng\`!

### Типичные причины ошибок TLS
- Истёк срок сертификата или неверное время на ПК;
- Самоподписанный сертификат не добавлен в доверенные корневые ЦС;
- Несовпадение домена в поле SAN сертификата.`
  }),
  wiki({
    id: 'wiki-ncpa-cpl',
    category: 'windows-tools',
    title: 'ncpa.cpl vs ipconfig vs Get-NetAdapter',
    summary: 'Classic Windows Network Connections GUI vs CLI/PowerShell inspection.',
    confusedWith: 'ncpa.cpl (GUI for changing adapter properties & bindings) vs ipconfig / Get-NetIPConfiguration (fast CLI inspection).',
    tags: ['ncpa.cpl', 'cpl', 'ipconfig', 'get-netadapter', 'windows'],
    contentMarkdown: `### Быстрая шпаргалка по адаптерам Windows
- **\`ncpa.cpl\`** — классическое окно сетевых подключений (Control Panel Item): быстро посмотреть скорость, статус, IPv4/DNS, привязки и включить/отключить карту.
- **\`ipconfig /all\`** — классическая CMD-утилита: DHCP-аренда, DNS-суффиксы, MAC-адреса.
- **\`Get-NetAdapter\` / \`Get-NetIPConfiguration\`** — современный PowerShell (возвращает структурированные объекты, удобно фильтровать).

\`\`\`powershell
Get-NetAdapter | Format-Table Name, Status, LinkSpeed, MacAddress -AutoSize
\`\`\``
  }),
  wiki({
    id: 'wiki-winrm-remoting',
    category: 'windows-tools',
    title: 'WinRM & PowerShell Remoting (5985 / 5986)',
    summary: 'Remote Windows Server management over HTTP/HTTPS using Invoke-Command and Enter-PSSession.',
    confusedWith: 'RDP (3389 — full remote desktop GUI) vs WinRM (5985/5986 — lightweight PowerShell CLI management).',
    tags: ['winrm', 'powershell', 'remoting', 'windows-server', 'port-5985'],
    contentMarkdown: `### Как сисадмины управляют Windows Server удалённо
**WinRM (Windows Remote Management)** — основа PowerShell Remoting (TCP **5985** HTTP с Kerberos-шифрованием в домене, или **5986** HTTPS). Позволяет запускать команды на сервере Dell прямо со своего ПК без открытия RDP!

\`\`\`powershell
Test-WSMan -ComputerName localhost
\`\`\``
  }),
  wiki({
    id: 'wiki-windows-firewall',
    category: 'security',
    title: 'Windows Defender Firewall Profiles (Domain / Private / Public)',
    summary: 'How Windows selects firewall rules based on Network Location Awareness (NLA).',
    confusedWith: 'Domain Profile (active when PC reaches AD DC) vs Private (home/trusted) vs Public (strictest — blocks SMB/ping/WinRM).',
    tags: ['firewall', 'wf.msc', 'profiles', 'nla', 'security', 'ports'],
    contentMarkdown: `### Почему «вчера работало, а сегодня порт закрыт»?
Частая причина в Windows — сеть сбилась с профиля **Domain/Private** на **Public** (самый строгий профиль, режет пинг, SMB 445 и удалённое управление).

\`\`\`powershell
Get-NetConnectionProfile
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction
\`\`\``
  }),
  wiki({
    id: 'wiki-event-viewer',
    category: 'windows-tools',
    title: 'Event Viewer (eventvwr.msc) — Key Logs for Sysadmins',
    summary: 'Where Windows and Windows Server record authentication, DNS, service, and network errors.',
    confusedWith: 'System log (drivers, NIC link drops, services, DHCP) vs Security log (logons, Kerberos/NTLM, firewall drops) vs Application log.',
    tags: ['eventvwr', 'logs', 'events', 'troubleshooting', 'windows-server'],
    contentMarkdown: `### Куда смотреть первым делом в Event Viewer
- **System** — падения служб, отвалы сетевой карты, ошибки DHCP/DNS-клиента.
- **Security** — входы в систему (Event ID \`4624\` успех / \`4625\` ошибка), блокировки учётных записей (\`4740\`).
- **Applications and Services Logs → Microsoft → Windows** — детальные журналы (DNS-Client, GroupPolicy, SMBClient, WinRM).

\`\`\`powershell
Get-WinEvent -LogName System -MaxEvents 15 | Format-Table TimeCreated, Id, LevelDisplayName, ProviderName -AutoSize
\`\`\``
  })
];
