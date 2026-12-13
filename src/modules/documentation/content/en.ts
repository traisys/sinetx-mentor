import type { DocSection } from '../types';

export const EN_DOC_SECTIONS: DocSection[] = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    articles: [
      {
        id: 'gs-overview',
        title: 'What Is SiNETx & How It Works',
        summary:
          'Overview of SiNETx Network Analysis Studio, its offline-first architecture, and how local storage and security work.',
        level: 'basics',
        keywords: ['overview', 'architecture', 'sqlite', 'offline', 'privacy', 'bavanet', 'intro'],
        targetPage: 'dashboard',
        blocks: [
          {
            kind: 'paragraph',
            text: 'SiNETx is an all-in-one Windows desktop studio for network engineers, system administrators, and learners. Instead of switching between Wireshark, TCPView, IP scanners, curl, and spreadsheets, SiNETx brings packet capture, LAN inventory, process sockets, Wi-Fi inspection, topology diagrams, API testing, and security auditing into one unified interface.'
          },
          { kind: 'heading', text: 'Core Principles' },
          {
            kind: 'bullets',
            items: [
              {
                term: 'Offline-first & private',
                text: 'Every tool runs locally on your PC. SiNETx never uploads packets, IP lists, or credentials to external servers.'
              },
              {
                term: 'Single SQLite database',
                text: 'Settings, LAN device registry, scan history, connection logs, topology maps, API history (with secrets redacted), and security events live in a single local file: %APPDATA%\\sinetx\\sinetx.sqlite.'
              },
              {
                term: 'Standard-user friendly',
                text: 'Designed to work without automatic UAC prompts. External binaries (dumpcap, tshark, ping, netstat) are executed safely without shell injection and terminated cleanly on exit.'
              }
            ]
          },
          {
            kind: 'callout',
            severity: 'tip',
            title: 'Using Contextual Help (?)',
            text: 'Click the ? button in the top title bar from any workspace module to jump straight to the documentation chapter for that exact tool.'
          }
        ]
      },
      {
        id: 'gs-capture-tools',
        title: 'Npcap, Dumpcap & TShark Explained',
        summary:
          'Why live packet capture requires Npcap and Wireshark CLI tools, how SiNETx orchestrates them, and how to enable admin-free capture.',
        level: 'guide',
        keywords: ['npcap', 'wireshark', 'tshark', 'dumpcap', 'driver', 'uac', 'capture'],
        targetPage: 'settings',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Windows does not let regular applications read raw Ethernet frames directly. To inspect live packets at Layer 2–7, Windows relies on a kernel capture driver (Npcap) paired with Wireshark CLI utilities.'
          },
          {
            kind: 'table',
            columns: ['Component', 'Role in SiNETx', 'Bundled?'],
            rows: [
              ['Npcap Driver', 'Kernel driver that mirrors network frames safely from your NIC', 'Detected locally'],
              ['dumpcap.exe', 'High-speed capture engine writing lossless .pcapng session files', 'Detected locally'],
              ['tshark.exe', 'Protocol dissector decoding 3,000+ protocols & evaluating -Y filters', 'Detected locally']
            ]
          },
          { kind: 'heading', text: 'Recommended Setup Steps' },
          {
            kind: 'steps',
            items: [
              'Install Wireshark (which includes Npcap, dumpcap.exe, and tshark.exe) on Windows.',
              'During Npcap setup, keep standard-user capture enabled (leave "Restrict Npcap driver access to Administrators only" unchecked) so SiNETx can capture without UAC prompts.',
              'Open Settings -> Capture Engine in SiNETx and confirm all three badges show Ready / Running.',
              'If Wireshark is installed in a custom directory, enter that folder path in Settings and click Save Path.'
            ]
          },
          {
            kind: 'callout',
            severity: 'info',
            title: 'Other Modules Work Without Npcap',
            text: 'Dashboard, Network Scanner, Connection Monitor, Wireless Analyzer, Topology, HTTP/API Client, Network Diagnostics, and Security Audits work even if Wireshark is not installed.'
          }
        ]
      }
    ]
  },
  {
    id: 'dashboard',
    title: 'Dashboard (Overview)',
    modulePageId: 'dashboard',
    articles: [
      {
        id: 'dash-metrics',
        title: 'Reading Live Throughput, TCP & Health Metrics',
        summary:
          'How to interpret Download/Upload bitrate, interface counters, TCP states, ARP neighbors, and top network applications.',
        level: 'basics',
        keywords: ['dashboard', 'throughput', 'rx', 'tx', 'errors', 'discards', 'gateway', 'kpi'],
        targetPage: 'dashboard',
        blocks: [
          {
            kind: 'paragraph',
            text: 'The Dashboard gives you an instant pulse check of your PC and local network segment. It polls Windows interface counters and socket tables every 2.5 seconds (pausable with the Live polling switch).'
          },
          {
            kind: 'table',
            columns: ['Metric', 'What It Measures', 'What to Watch For'],
            rows: [
              ['Download / Upload (Mb/s)', 'Real-time delta of received (Rx) and sent (Tx) bytes across active NICs', 'Unexpected sustained uploads when idle may indicate background sync or unwanted traffic'],
              ['Errors / Discards', 'Physical/driver-level packet errors and dropped buffer frames', 'Non-zero rising counters often point to a bad Ethernet cable, duplex mismatch, or overloaded NIC'],
              ['TCP Connections', 'Total sockets split into Established vs Listening', 'Sudden spikes in Established connections can explain bandwidth saturation'],
              ['LAN ARP Neighbors', 'Dynamic IP-to-MAC entries currently cached on your local subnet', 'Shows how many local hosts your PC recently communicated with'],
              ['Top Network Applications', 'Windows executables ranked by active sockets', 'Click any app to jump straight into Connection Monitor and inspect its remote IPs']
            ]
          },
          {
            kind: 'callout',
            severity: 'tip',
            title: 'Security Posture Badge',
            text: 'In Workspace Status you can see your latest Security Score (0–100) and open findings count. Clicking the badge takes you straight to Security & Reports.'
          }
        ]
      }
    ]
  },
  {
    id: 'packet-analyzer',
    title: 'Packet Analyzer',
    modulePageId: 'packet-analyzer',
    articles: [
      {
        id: 'pkt-layers',
        title: '3-Pane Inspection & Protocol Layers (L2–L7)',
        summary:
          'Learn how the Packet List, Packet Details tree, and HEX/ASCII pane work together and what each OSI/TCP-IP layer tells you.',
        level: 'basics',
        keywords: ['osi', 'ethernet', 'ipv4', 'tcp', 'udp', 'tls', 'hex', 'ascii', 'dissection'],
        targetPage: 'packet-analyzer',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Every network packet is like a nested envelope (encapsulation). When you click any row in the Packet List, SiNETx decodes that exact frame via TShark PDML and renders three synchronized views: Packet List (top), Protocol Details tree (bottom-left), and Raw HEX/ASCII Bytes (bottom-right).'
          },
          {
            kind: 'table',
            columns: ['Layer', 'Example Protocol', 'Key Information Found Here'],
            rows: [
              ['L2 — Data Link', 'Ethernet II, ARP', 'Source & Destination MAC addresses, EtherType (IPv4/IPv6/ARP), VLAN tags'],
              ['L3 — Network', 'IPv4, IPv6, ICMP', 'Source & Destination IP addresses, TTL (hops remaining), fragmentation flags'],
              ['L4 — Transport', 'TCP, UDP', 'Source & Destination ports, TCP flags (SYN, ACK, FIN, RST), sequence numbers, window size'],
              ['L5–L7 — Application', 'DNS, HTTP, TLS, DHCP', 'Queried domain names, HTTP URLs & status codes, TLS SNI server names, cipher suites']
            ]
          },
          {
            kind: 'steps',
            items: [
              'Choose an active adapter marked Up and click Start.',
              'Click any packet row to inspect its protocol layers below.',
              'Click any field inside Packet Details — its exact byte offset automatically highlights in the HEX/ASCII pane.',
              'Toggle Statistics to view protocol share and Top Talkers (heaviest endpoints).'
            ]
          },
          {
            kind: 'callout',
            severity: 'info',
            title: 'Ring Buffer Protection',
            text: 'To keep RAM usage stable during heavy traffic, SiNETx keeps the latest N packets in memory (default 20,000, configurable in Settings), while dumpcap writes the full lossless stream to a temporary session .pcapng file.'
          }
        ]
      },
      {
        id: 'pkt-filters',
        title: 'Wireshark Display Filters (-Y) Cheat Sheet',
        summary:
          'Practical display filter expressions for isolating DNS, TLS handshakes, TCP resets, specific hosts, and exporting PCAP files.',
        level: 'deep-dive',
        keywords: ['filter', 'wireshark', 'tshark', 'pcap', 'pcapng', 'tcp.port', 'dns', 'tls', 'rst'],
        targetPage: 'packet-analyzer',
        blocks: [
          {
            kind: 'paragraph',
            text: 'SiNETx evaluates real Wireshark display filters (-Y) directly against your captured or opened PCAPNG file. Unlike simple text search, display filters inspect actual decoded protocol fields.'
          },
          { kind: 'code', label: 'Traffic to or from a specific IP', code: 'ip.addr == 192.168.0.1' },
          { kind: 'code', label: 'HTTPS / TLS traffic or DNS queries', code: 'tls || dns' },
          {
            kind: 'code',
            label: 'Find broken connections (TCP Resets & Retransmissions)',
            code: 'tcp.flags.reset == 1 || tcp.analysis.retransmission'
          },
          {
            kind: 'code',
            label: 'Inspect TLS SNI hostnames (which domains are contacted)',
            code: 'tls.handshake.extensions_server_name'
          },
          {
            kind: 'code',
            label: 'Plaintext HTTP requests only',
            code: 'http.request'
          },
          {
            kind: 'callout',
            severity: 'tip',
            title: 'Save & Share Captures',
            text: 'Click Save PCAP to export your capture as .pcapng or legacy .pcap — fully compatible with desktop Wireshark, tcpdump, and other analysis suites.'
          }
        ]
      }
    ]
  },
  {
    id: 'network-scanner',
    title: 'Network Scanner',
    modulePageId: 'network-scanner',
    articles: [
      {
        id: 'scan-discovery',
        title: 'How LAN Discovery, OUI Vendors & Random MACs Work',
        summary:
          'How SiNETx finds active devices on your subnet using ARP, ICMP, and TCP probes, and why some mobile devices show "Locally Administered".',
        level: 'basics',
        keywords: ['scanner', 'cidr', 'subnet', 'arp', 'oui', 'mac', 'vendor', 'ports'],
        targetPage: 'network-scanner',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Many modern devices block ICMP ping by default (for example Windows Firewall on public profiles). That is why SiNETx combines multiple discovery signals: ICMP echo, OS ARP neighbor table lookup (L2 frames cannot be ignored on the local LAN!), reverse DNS lookup, and optional TCP port probes.'
          },
          {
            kind: 'bullets',
            items: [
              {
                term: 'CIDR notation (e.g. 192.168.0.0/24)',
                text: 'A /24 subnet covers 254 usable host addresses (.1 through .254). You can also scan smaller custom ranges like 192.168.0.1-50 for faster checks.'
              },
              {
                term: 'OUI Vendor Lookup',
                text: 'The first 3 bytes (24 bits) of a MAC address identify the hardware manufacturer (Organizationally Unique Identifier), e.g., 14:CC:20 = TP-Link, B8:27:EB = Raspberry Pi. SiNETx resolves OUI offline.'
              },
              {
                term: 'Locally Administered (Randomized) MAC',
                text: 'Modern iOS, Android, and Windows Wi-Fi clients randomize their MAC address for privacy (bit 1 of the first byte is set, e.g. x2:, x6:, xA:, xE:). SiNETx flags these clearly so you do not mistake them for broken OUI lookups.'
              }
            ]
          },
          {
            kind: 'callout',
            severity: 'warning',
            title: 'Scan Only Authorized Networks',
            text: 'Use Network Scanner only on local networks you own or administer (such as your home LAN or BavaNET lab).'
          }
        ]
      },
      {
        id: 'scan-registry',
        title: 'Device Registry & Change Detection (New / Missing)',
        summary:
          'How to turn one-time scans into a persistent asset inventory in SQLite and spot rogue or offline devices immediately.',
        level: 'guide',
        keywords: ['registry', 'inventory', 'diff', 'new', 'missing', 'sqlite', 'devices'],
        targetPage: 'network-scanner',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Every scan automatically updates the local SQLite Device Registry (network_devices) and saves a timestamped snapshot in Scan History. Matching is performed by MAC address first (so a device that receives a new DHCP IP keeps its custom name and notes) and by IP second.'
          },
          {
            kind: 'steps',
            items: [
              'Run an initial baseline scan of your subnet.',
              'Open the Device Registry tab and click Edit on known hosts (Router, NAS, Switch, Workstations) to assign Custom Names, Device Types, and Notes.',
              'On future scans, watch for New badges (unseen hosts) and Missing badges (previously online hosts that stopped responding).',
              'Use Security & Reports -> Scan History Diff to compare any two historical snapshots side by side.'
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'connections',
    title: 'Connection Monitor',
    modulePageId: 'connections',
    articles: [
      {
        id: 'conn-states',
        title: 'Understanding TCP States & UDP Endpoints',
        summary:
          'Clear guide to ESTABLISHED, LISTENING, TIME_WAIT, CLOSE_WAIT, SYN_SENT, and UDP sockets in Connection Monitor.',
        level: 'basics',
        keywords: ['tcp', 'udp', 'established', 'listening', 'time_wait', 'close_wait', 'netstat', 'tcpview'],
        targetPage: 'connections',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Every network-capable program on Windows opens sockets managed by the OS kernel. Connection Monitor reads live sockets via netstat -ano and maps every PID to its Windows executable name.'
          },
          {
            kind: 'table',
            columns: ['State', 'Plain-English Meaning', 'Normal or Warning?'],
            rows: [
              ['ESTABLISHED', 'Active two-way TCP data session currently open', 'Normal for browsers, chat apps, SSH, DB clients'],
              ['LISTENING', 'Local service waiting for incoming connections on a port', 'Audit 0.0.0.0 / :: listeners — they accept LAN connections'],
              ['SYN_SENT', 'Client sent connection request, waiting for server reply', 'Many stuck SYN_SENT sockets mean a blocked firewall or dead server'],
              ['TIME_WAIT', 'Connection closed cleanly; OS holds port briefly for late packets', 'Normal (usually lasts 30–120s); thousands at once signals high churn'],
              ['CLOSE_WAIT', 'Remote side closed, waiting for local app to close its socket', 'Growing CLOSE_WAIT count often indicates a socket leak in the local app'],
              ['UDP', 'Connectionless datagram endpoint (DNS, QUIC/HTTP3, gaming, mDNS)', 'No handshake state — shows bound local port']
            ]
          }
        ]
      },
      {
        id: 'conn-process',
        title: 'Tracking Processes & External Connection History',
        summary:
          'How to group sockets by application, use the New badge, and audit historical external destinations.',
        level: 'guide',
        keywords: ['pid', 'process', 'application', 'history', 'loopback', 'filter'],
        targetPage: 'connections',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Enable Hide loopback when auditing internet/LAN traffic so internal 127.0.0.1 IPC sockets do not clutter the view.',
              'Watch for Magenta "New" badges — they highlight sockets that opened since the previous 2.5-second poll.',
              'Switch to By Application to see which executable holds the most established connections or contacts the most distinct remote hosts. Click any application row to filter Active Connections by that process.',
              'Open Connection History to review external established TCP endpoints logged in SQLite (with hit counters), or click Clear History to reset.'
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'wireless',
    title: 'Wireless Analyzer',
    modulePageId: 'wireless',
    articles: [
      {
        id: 'wifi-signal',
        title: 'Wi-Fi Signal (RSSI dBm), Bands, Channels & Security',
        summary:
          'How to interpret signal strength in dBm, choose non-overlapping 2.4/5 GHz channels, and evaluate Wi-Fi encryption.',
        level: 'guide',
        keywords: ['wifi', 'wlan', 'rssi', 'dbm', 'channel', '2.4 ghz', '5 ghz', 'wpa3', 'wpa2', 'bssid'],
        targetPage: 'wireless',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Wireless Analyzer queries Windows WLAN (netsh wlan) to inspect active Wi-Fi adapters and surrounding BSSIDs (each radio on an access point has its own MAC/BSSID). Note: Desktop PCs with Ethernet only will honestly display "No Wi-Fi adapter detected".'
          },
          {
            kind: 'table',
            columns: ['RSSI (dBm)', 'Signal %', 'Quality', 'Typical Experience'],
            rows: [
              ['-30 to -50 dBm', '90–100%', 'Excellent', 'Maximum link rate, ideal for VoIP & high throughput'],
              ['-51 to -65 dBm', '70–89%', 'Good', 'Reliable everyday work, video calls, streaming'],
              ['-66 to -75 dBm', '50–69%', 'Fair', 'Noticeable speed drop; consider moving closer or switching to 2.4 GHz'],
              ['Below -78 dBm', '< 45%', 'Weak', 'Packet loss, retransmissions, and frequent disconnects']
            ]
          },
          {
            kind: 'bullets',
            items: [
              {
                term: '2.4 GHz Channels (1, 6, 11)',
                text: 'In 2.4 GHz, only channels 1, 6, and 11 do not overlap. Check the Channel Occupancy tab and place your router on the least crowded of these three.'
              },
              {
                term: '5 GHz & 6 GHz Bands',
                text: 'Offer much higher speed and far more non-overlapping channels, with shorter wall penetration range than 2.4 GHz.'
              },
              {
                term: 'Security Levels',
                text: 'WPA3-Personal and WPA2-Personal (CCMP/AES) are marked green (Secure). Legacy WPA/TKIP or WEP are amber, and Open networks are flagged red.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'topology',
    title: 'Network Topology',
    modulePageId: 'topology',
    articles: [
      {
        id: 'topo-mapping',
        title: 'Interactive LAN Diagrams, Subnets/VLANs & SVG Export',
        summary:
          'Turn discovered Scanner devices into a visual network diagram, organize subnets/VLANs, and export vector SVG or JSON backups.',
        level: 'guide',
        keywords: ['topology', 'map', 'diagram', 'svg', 'json', 'vlan', 'subnet', 'layout'],
        targetPage: 'topology',
        blocks: [
          {
            kind: 'paragraph',
            text: 'A clear visual diagram helps you onboard teammates, document lab racks (like BavaNET), and understand how switches, routers, and servers connect.'
          },
          {
            kind: 'steps',
            items: [
              'Click Auto-Import from Scanner — SiNETx pulls your SQLite device registry, local PC interfaces, and default gateway, groups them by /24 subnet, and connects endpoints to their router/switch hub.',
              'Drag any node to arrange it manually (coordinates auto-save to SQLite). Scroll to zoom, drag the empty background to pan, or click Fit view.',
              'Try Layout presets: By Subnet (grouped hulls), Radial (core routers in center), or Grid.',
              'Click any node to edit its Label, Device Type, Subnet Group, VLAN Tag, or Notes, or click Add Link to document Uplink, Ethernet, Wi-Fi, Fiber, or VPN links.',
              'Click Export SVG for a crisp vector diagram ready for documentation/slides, or Export JSON for structured backups.'
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'http-analyzer',
    title: 'HTTP & API Analyzer',
    modulePageId: 'http-analyzer',
    articles: [
      {
        id: 'http-timing-tls',
        title: 'API Testing, Latency Breakdown & TLS Certificates',
        summary:
          'Understand DNS, TCP, TLS, and TTFB timings, inspect HTTPS certificates, test GraphQL APIs, and keep secrets redacted.',
        level: 'deep-dive',
        keywords: ['http', 'https', 'api', 'rest', 'graphql', 'ttfb', 'tls', 'certificate', 'redacted'],
        targetPage: 'http-analyzer',
        blocks: [
          {
            kind: 'paragraph',
            text: 'When a web service or REST/GraphQL API feels slow, looking only at total response time is not enough. SiNETx breaks every HTTP/HTTPS request into exact network phases so you immediately know whether the delay is DNS, network distance, TLS handshake, or backend application processing.'
          },
          {
            kind: 'table',
            columns: ['Phase', 'What Happens', 'If This Number Is High...'],
            rows: [
              ['DNS (ms)', 'Resolving hostname to IP address', 'Slow or misconfigured DNS resolver'],
              ['TCP (ms)', '3-way SYN / SYN-ACK / ACK handshake', 'High network RTT, congestion, or distant server'],
              ['TLS (ms)', 'Cipher negotiation & certificate exchange', 'Slow crypto handshake or multiple round trips (TLS 1.2 vs 1.3)'],
              ['TTFB (ms)', 'Time To First Byte from server after request sent', 'Backend database query, cold start, or slow server code']
            ]
          },
          {
            kind: 'callout',
            severity: 'info',
            title: 'Automatic Secret Redaction',
            text: 'When requests are saved to local SQLite history, sensitive headers (Authorization, Cookie, X-Api-Key, Proxy-Authorization) are automatically replaced with [REDACTED].'
          }
        ]
      },
      {
        id: 'http-pcap-proxy',
        title: 'PCAP HTTP/TLS Extraction & Opt-In Local Proxy',
        summary:
          'Extract plaintext HTTP and TLS SNI domains from captures, and safely route local CLI/test traffic through the 127.0.0.1 proxy.',
        level: 'guide',
        keywords: ['proxy', 'loopback', '127.0.0.1', 'connect', 'sni', 'pcap', 'curl'],
        targetPage: 'http-analyzer',
        blocks: [
          {
            kind: 'bullets',
            items: [
              {
                term: 'Captured HTTP / TLS tab',
                text: 'Click Analyze Active Capture after capturing or opening a PCAP file in Packet Analyzer. SiNETx uses TShark to list plaintext HTTP exchanges and TLS ClientHello SNI hostnames.'
              },
              {
                term: 'Local Proxy (Opt-In)',
                text: 'Stopped by default and bound strictly to 127.0.0.1 (never 0.0.0.0). SiNETx never edits Windows system proxy settings and never installs untrusted root CA certificates. HTTPS traffic passes through transparently via CONNECT tunnels (logging host, port, duration, and bytes).'
              }
            ]
          },
          {
            kind: 'code',
            label: 'Test the local loopback proxy with curl',
            code: 'curl.exe -x http://127.0.0.1:8888 http://httpbin.org/get'
          }
        ]
      }
    ]
  },
  {
    id: 'security-reports',
    title: 'Security & Reports',
    modulePageId: 'security-reports',
    articles: [
      {
        id: 'sec-anomalies',
        title: 'Network Anomalies, Risky Ports & Security Score',
        summary:
          'How SiNETx detects IP conflicts, ARP spoofing signals, unclassified hosts, sensitive ports, and plaintext HTTP.',
        level: 'deep-dive',
        keywords: ['security', 'audit', 'arp spoof', 'ip conflict', 'ports', 'score', 'rdp', 'smb', 'telnet'],
        targetPage: 'security-reports',
        blocks: [
          {
            kind: 'paragraph',
            text: 'The Security Audit engine correlates live ARP tables, Scanner devices, active local TCP listeners, API history, and active PCAP frames into deterministic, explainable findings — zero black-box guesswork.'
          },
          {
            kind: 'table',
            columns: ['Rule', 'Severity', 'Why It Matters'],
            rows: [
              ['IP Conflict', 'Critical (-25)', 'Two different MAC addresses claiming the same IPv4 break connectivity or indicate spoofing'],
              ['ARP Spoofing Signal', 'High (-15)', 'One MAC claiming 3+ dynamic IPs can signal a LAN Man-in-the-Middle attack (or a proxy-ARP router)'],
              ['Risky Ports (23 Telnet, 6379 Redis, 21 FTP, 3389 RDP, 445 SMB, DBs)', 'Critical–Medium', 'Unencrypted or high-value management/DB ports exposed on LAN interfaces are prime attack targets'],
              ['Unclassified Online Device', 'Medium (-7)', 'An unlabeled device with unknown category should be verified and documented in Device Registry'],
              ['Plaintext External HTTP', 'Low–Medium', 'Unencrypted HTTP outside localhost exposes tokens and payloads on the wire']
            ]
          },
          {
            kind: 'callout',
            severity: 'tip',
            title: 'Managing Findings',
            text: 'Mark intentional lab services as Acknowledged or Resolved to keep your Security Score accurate. Re-running the audit deduplicates known issues by fingerprint and increments their occurrence counter.'
          }
        ]
      },
      {
        id: 'sec-reports-ai',
        title: 'Historical Scan Diff, PDF/HTML/CSV Reports & AI Dataset',
        summary:
          'Compare network changes over time and export executive A4 PDFs, HTML/CSV/JSON reports, or AI-ready incident datasets.',
        level: 'guide',
        keywords: ['pdf', 'html', 'csv', 'json', 'report', 'diff', 'dataset', 'ai', 'ollama'],
        targetPage: 'security-reports',
        blocks: [
          {
            kind: 'bullets',
            items: [
              {
                term: 'Scan History Diff',
                text: 'Select any Baseline and Target snapshot from SQLite Scan History to list Added hosts, Missing hosts, and Modified hosts (MAC change, hostname change, +Ports / -Ports).'
              },
              {
                term: 'PDF (A4) & HTML Reports',
                text: 'Self-contained technical reports showing Security Score, findings with remediation advice, LAN device inventory, and topology summary. PDF is rendered locally via sandboxed Chromium printToPDF.'
              },
              {
                term: 'AI Incident Dataset (sinetx/incident-dataset v1)',
                text: 'Exports structured JSON incidents (severity, category, observations, evidence, remediation, zero secrets) ready for local LLM / RAG analysis or fine-tuning corpora.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'network-diagnostics',
    title: 'Network Diagnostics',
    modulePageId: 'network-diagnostics',
    articles: [
      {
        id: 'diag-ping-trace',
        title: 'Interpreting Ping Latency, TTL & Traceroute Hops',
        summary:
          'What normal RTT looks like, what TTL reveals about the target OS, and why Traceroute often prints * * * on healthy networks.',
        level: 'basics',
        keywords: ['ping', 'rtt', 'jitter', 'ttl', 'traceroute', 'tracert', 'hops', 'packet loss'],
        targetPage: 'network-diagnostics',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Ping measures round-trip time (RTT) and packet loss via ICMP Echo. Traceroute increments the IP TTL (Time To Live) from 1 upward so each router along the path reports itself.'
          },
          {
            kind: 'table',
            columns: ['Indicator', 'Typical Healthy Range / Meaning'],
            rows: [
              ['LAN Gateway Ping', '< 1–3 ms wired Ethernet, 2–10 ms Wi-Fi, 0% packet loss'],
              ['Internet Ping (e.g. 1.1.1.1)', '5–40 ms regional, 0% loss; rising spikes indicate bufferbloat or Wi-Fi interference'],
              ['TTL ≈ 64 / 128 / 255', 'Initial TTL hints at target OS: Linux/macOS/Android (~64), Windows (~128), Cisco/network gear (~255)'],
              ['Traceroute * * * on middle hop', 'Usually normal! Many ISP routers drop or deprioritize ICMP Time Exceeded while still forwarding real traffic fine if later hops respond']
            ]
          }
        ]
      },
      {
        id: 'diag-dns-routes',
        title: 'DNS Lookup, TCP Port Check, ARP & Routing Tables',
        summary:
          'How to verify domain records (A, AAAA, MX, TXT, Reverse PTR), test TCP reachability, and inspect Windows routing metrics.',
        level: 'guide',
        keywords: ['dns', 'ptr', 'mx', 'txt', 'port check', 'arp', 'routing', 'metric', '0.0.0.0'],
        targetPage: 'network-diagnostics',
        blocks: [
          {
            kind: 'bullets',
            items: [
              {
                term: 'Forward DNS vs Reverse PTR',
                text: 'Enter a domain (e.g. cloudflare.com) to query A, AAAA, MX, NS, TXT, and CNAME records. Enter an IP (e.g. 1.1.1.1) to automatically run a Reverse PTR lookup.'
              },
              {
                term: 'TCP Port Check',
                text: 'Tests whether a specific TCP port is Open (SYN-ACK received), Closed (RST received — host is reachable, service stopped), or Timeout (firewall silently dropping packets).'
              },
              {
                term: 'Routing Table (0.0.0.0/0)',
                text: 'The 0.0.0.0/0 entry is your Default Route (gateway to the Internet). When multiple interfaces exist (Ethernet + VPN/WSL), Windows prefers the route with the lowest Metric.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'settings',
    title: 'Settings & Self-Test',
    modulePageId: 'settings',
    articles: [
      {
        id: 'settings-guide',
        title: 'Themes, Language, Buffer Limits & Self-Test',
        summary:
          'Configure Light/Dark/System themes, EN/RU language, capture ring buffer size, custom Wireshark path, and diagnostic reports.',
        level: 'basics',
        keywords: ['settings', 'theme', 'language', 'buffer', 'self-test', 'diagnostics', 'report'],
        targetPage: 'settings',
        blocks: [
          {
            kind: 'bullets',
            items: [
              {
                term: 'Appearance & Language',
                text: 'Switch between Light, Dark, or Windows System theme and English / Русский at any time without restarting. Preferences persist in SQLite.'
              },
              {
                term: 'Packet Ring Buffer Limit',
                text: 'Default is 20,000 packets (range 1,000–100,000). Lower it on memory-constrained laptops or raise it for deeper live capture sessions.'
              },
              {
                term: 'Application Self-Test (6 checks)',
                text: 'Verifies Electron runtime, IPC round-trip, SQLite write/read, read-only PowerShell, JSON serialization, and Capture Engine readiness. Save/Load JSON self-test reports for support.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'playbooks',
    title: 'Practical Playbooks',
    articles: [
      {
        id: 'pb-slow-network',
        title: 'Playbook 1: "The Network Feels Slow"',
        summary:
          'A fast 4-step triage workflow to separate local PC bottlenecks, Wi-Fi/LAN issues, DNS delays, and ISP problems.',
        level: 'playbook',
        keywords: ['playbook', 'slow', 'latency', 'troubleshoot', 'triage', 'lag'],
        targetPage: 'network-diagnostics',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open Dashboard: check if Upload/Download is saturated (and which app in Top Network Applications is causing it) and check Errors/Discards.',
              'Open Network Diagnostics -> Ping: run Continuous Ping to your local Default Gateway. High RTT (>10 ms) or loss here means a local cable, switch, or Wi-Fi problem.',
              'Ping an external IP like 1.1.1.1. If gateway ping is clean (<2 ms) but 1.1.1.1 has loss/spikes, the issue is upstream (modem/ISP).',
              'Test DNS Lookup for a domain. If IP ping is fast but DNS takes seconds, switch to a faster DNS server.'
            ]
          }
        ]
      },
      {
        id: 'pb-unknown-host',
        title: 'Playbook 2: Investigating an Unknown LAN Device',
        summary:
          'How to identify a surprise IP/MAC on your network safely using Scanner, OUI lookup, port probes, and Security Audits.',
        level: 'playbook',
        keywords: ['playbook', 'unknown', 'rogue', 'mac', 'device', 'scanner', 'security'],
        targetPage: 'network-scanner',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Run Network Scanner with Quick port scan on your subnet and locate the host marked New.',
              'Inspect its OUI Vendor (e.g. Apple, Espressif/IoT, TP-Link) and check whether the MAC is Locally Administered (likely a phone or tablet).',
              'Look at Open Ports: port 80/443 suggests a web admin UI or printer/IoT, port 445/3389 suggests Windows, port 22 suggests Linux/NAS/Raspberry Pi.',
              'Once identified, label it in Device Registry and update your Topology map; if unexpected, check DHCP leases on your router.'
            ]
          }
        ]
      },
      {
        id: 'pb-slow-api',
        title: 'Playbook 3: Pinpointing a Slow Web API',
        summary:
          'Determine whether a sluggish API is caused by DNS, TLS handshake, server TTFB, or payload size.',
        level: 'playbook',
        keywords: ['playbook', 'api', 'slow', 'ttfb', 'tls', 'http'],
        targetPage: 'http-analyzer',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open HTTP & API Analyzer -> API Client, enter the endpoint URL, and click Send.',
              'Open the TLS & Timing tab: compare DNS, TCP, TLS, and TTFB milliseconds.',
              'If DNS/TCP/TLS are fast (<50 ms) but TTFB is 1,200 ms, the bottleneck is backend server processing or database queries — not your network.',
              'Inspect the TLS certificate expiration days and protocol version (TLSv1.3 preferred) to catch expiring certificates early.'
            ]
          }
        ]
      },
      {
        id: 'pb-audit-report',
        title: 'Playbook 4: Running a Full LAN Health & PDF Audit',
        summary:
          'End-to-end workflow to inventory a network, update its diagram, audit anomalies, and export an A4 PDF report.',
        level: 'playbook',
        keywords: ['playbook', 'audit', 'pdf', 'report', 'inventory', 'bavanet'],
        targetPage: 'security-reports',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Run Network Scanner on your target subnet (Quick or Extended port profile) so the SQLite registry is fresh.',
              'Open Network Topology -> Auto-Import from Scanner to refresh the visual diagram and export an SVG if needed.',
              'Open Security & Reports -> Run Security Audit to inspect IP conflicts, risky ports, unclassified devices, and Security Score.',
              'Review/Acknowledge intentional services, then open Technical Reports -> Export PDF (A4) for a clean deliverable report.'
            ]
          }
        ]
      }
    ]
  }
];
