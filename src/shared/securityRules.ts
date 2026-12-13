import type { ActiveConnectionRow } from './connectionTypes';
import type { ApiHistoryRecord } from './httpTypes';
import type { ArpTableEntry } from './networkTypes';
import type { NetworkDeviceRecord, ScanHistoryRecord } from './scannerTypes';
import type {
  ScanComparisonResult,
  ScanHostChange,
  SecurityEventRecord,
  SecurityEventStatus,
  SecurityFindingDraft,
  SecuritySeverity
} from './securityTypes';

const RISKY_PORTS: Record<number, { service: string; severity: SecuritySeverity; advice: string }> = {
  21: {
    service: 'FTP',
    severity: 'high',
    advice: 'Disable plaintext FTP or migrate file transfers to SFTP/FTPS.'
  },
  23: {
    service: 'Telnet',
    severity: 'critical',
    advice: 'Disable Telnet immediately and replace with SSH (port 22).'
  },
  445: {
    service: 'SMB',
    severity: 'medium',
    advice: 'Restrict SMB (445) to trusted LAN segments via host/network firewall.'
  },
  1433: {
    service: 'MSSQL',
    severity: 'high',
    advice: 'Do not expose SQL Server directly across broad LAN/WAN subnets.'
  },
  3306: {
    service: 'MySQL',
    severity: 'high',
    advice: 'Bind MySQL to localhost or isolate behind a dedicated backend VLAN.'
  },
  3389: {
    service: 'RDP',
    severity: 'high',
    advice: 'Protect RDP with NLA, strong MFA/VPN, and strict firewall allowlists.'
  },
  5432: {
    service: 'PostgreSQL',
    severity: 'high',
    advice: 'Restrict PostgreSQL port 5432 to authorized application hosts.'
  },
  5900: {
    service: 'VNC',
    severity: 'high',
    advice: 'Tunnel VNC over SSH/VPN rather than exposing port 5900 directly.'
  },
  6379: {
    service: 'Redis',
    severity: 'critical',
    advice: 'Ensure Redis binds only to loopback with authentication enabled.'
  }
};

export const VALID_SECURITY_STATUSES: readonly SecurityEventStatus[] = [
  'open',
  'acknowledged',
  'resolved'
];

export interface SecurityAuditInput {
  arpEntries: ArpTableEntry[];
  devices: NetworkDeviceRecord[];
  connections: ActiveConnectionRow[];
  apiHistory: ApiHistoryRecord[];
  plaintextPcapHttpCount?: number;
}

/** Runs deterministic, explainable cross-module security anomaly rules. */
export function evaluateSecurityFindings(input: SecurityAuditInput): SecurityFindingDraft[] {
  const findings: SecurityFindingDraft[] = [];
  const seenFingerprints = new Set<string>();

  const push = (draft: SecurityFindingDraft) => {
    if (seenFingerprints.has(draft.fingerprint)) return;
    seenFingerprints.add(draft.fingerprint);
    findings.push(draft);
  };

  // 1. IP Conflict Detection (multiple distinct MACs for the same IP in ARP or Registry)
  const ipToMacs = new Map<string, Set<string>>();
  for (const arp of input.arpEntries) {
    const mac = arp.macAddress.trim().toLowerCase();
    if (!mac || mac === 'ff-ff-ff-ff-ff-ff' || mac === 'ff:ff:ff:ff:ff:ff' || mac === '00-00-00-00-00-00') {
      continue;
    }
    const set = ipToMacs.get(arp.ipAddress) ?? new Set<string>();
    set.add(mac.replace(/-/g, ':'));
    ipToMacs.set(arp.ipAddress, set);
  }
  for (const dev of input.devices) {
    const mac = dev.mac.trim().toLowerCase();
    if (!mac) continue;
    const set = ipToMacs.get(dev.ip) ?? new Set<string>();
    set.add(mac.replace(/-/g, ':'));
    ipToMacs.set(dev.ip, set);
  }

  for (const [ip, macSet] of ipToMacs.entries()) {
    if (macSet.size > 1) {
      const macs = Array.from(macSet).sort();
      push({
        fingerprint: `ip_conflict:${ip}`,
        severity: 'critical',
        category: 'ip_conflict',
        sourceModule: 'Network Scanner / ARP',
        title: `IPv4 address conflict detected on ${ip}`,
        description: `Multiple MAC addresses (${macs.join(', ')}) were observed claiming IPv4 address ${ip}.`,
        recommendation:
          'Inspect DHCP leases and static IP assignments on the subnet; verify no rogue device is spoofing this IP.',
        affectedEntity: ip,
        evidence: { ip, macAddresses: macs }
      });
    }
  }

  // 2. Potential ARP Spoofing (single MAC mapped to 3+ dynamic IPs)
  const macToDynamicIps = new Map<string, Set<string>>();
  for (const arp of input.arpEntries) {
    const typeLower = arp.type.toLowerCase();
    if (!typeLower.includes('dynamic') && !typeLower.includes('динамическ')) continue;
    const mac = arp.macAddress.trim().toLowerCase().replace(/-/g, ':');
    if (!mac || mac === 'ff:ff:ff:ff:ff:ff') continue;
    const set = macToDynamicIps.get(mac) ?? new Set<string>();
    set.add(arp.ipAddress);
    macToDynamicIps.set(mac, set);
  }
  for (const [mac, ipSet] of macToDynamicIps.entries()) {
    if (ipSet.size >= 3) {
      const ips = Array.from(ipSet).sort();
      push({
        fingerprint: `arp_spoof:${mac}`,
        severity: 'high',
        category: 'arp_spoof',
        sourceModule: 'ARP Table',
        title: `Single MAC ${mac} claims ${ips.length} dynamic IPs`,
        description: `Hardware address ${mac} appears in the dynamic ARP cache for multiple IPs (${ips.join(', ')}), which can indicate ARP spoofing or a proxy-ARP device.`,
        recommendation:
          'Verify whether this MAC belongs to a legitimate router/hypervisor; if unexpected, enable Dynamic ARP Inspection (DAI) on managed switches.',
        affectedEntity: mac,
        evidence: { mac, ips }
      });
    }
  }

  // 3. Unknown / Unclassified Online LAN Devices & Risky Open Ports on LAN Devices
  for (const dev of input.devices) {
    if (dev.lastStatus === 'online' && !dev.customName && dev.deviceType === 'unknown') {
      push({
        fingerprint: `unknown_device:${dev.mac || dev.ip}`,
        severity: 'medium',
        category: 'unknown_device',
        sourceModule: 'Network Scanner',
        title: `Unclassified device online: ${dev.ip}`,
        description: `Online host ${dev.ip} (${dev.mac || 'no MAC'}, vendor: ${dev.vendor || 'Unknown'}) is not labeled or categorized in the local registry.`,
        recommendation:
          'Identify this host and assign a device type and custom label in Network Scanner -> Device Registry.',
        affectedEntity: dev.ip,
        evidence: { ip: dev.ip, mac: dev.mac, vendor: dev.vendor, hostname: dev.hostname }
      });
    }

    for (const p of dev.openPorts) {
      const risk = RISKY_PORTS[p.port];
      if (!risk) continue;
      push({
        fingerprint: `risky_port:${dev.ip}:${p.port}`,
        severity: risk.severity,
        category: 'risky_port',
        sourceModule: 'Network Scanner',
        title: `Sensitive port ${p.port} (${risk.service}) open on ${dev.ip}`,
        description: `LAN device ${dev.customName || dev.hostname || dev.ip} responded on sensitive TCP port ${p.port} (${risk.service}).`,
        recommendation: risk.advice,
        affectedEntity: `${dev.ip}:${p.port}`,
        evidence: { ip: dev.ip, port: p.port, service: risk.service, mac: dev.mac }
      });
    }
  }

  // 4. Local Risky All-Interface TCP Listeners (0.0.0.0 / ::)
  for (const conn of input.connections) {
    if (conn.protocol !== 'TCP' || conn.state !== 'LISTENING' || conn.localPort === null) continue;
    if (conn.localAddress !== '0.0.0.0' && conn.localAddress !== '::') continue;
    const risk = RISKY_PORTS[conn.localPort];
    if (!risk) continue;
    push({
      fingerprint: `local_listener:${conn.localPort}:${conn.processName}`,
      severity: risk.severity === 'critical' ? 'critical' : 'medium',
      category: 'risky_port',
      sourceModule: 'Connection Monitor',
      title: `Local process ${conn.processName} listening on ${conn.localAddress}:${conn.localPort} (${risk.service})`,
      description: `Process ${conn.processName} (PID ${conn.pid}) accepts connections on all interfaces on port ${conn.localPort} (${risk.service}).`,
      recommendation: risk.advice,
      affectedEntity: `${conn.processName}:${conn.localPort}`,
      evidence: {
        processName: conn.processName,
        pid: conn.pid,
        localAddress: conn.localAddress,
        localPort: conn.localPort,
        service: risk.service
      }
    });
  }

  // 5. Plaintext Non-Loopback HTTP Traffic (API History & Active PCAP)
  for (const req of input.apiHistory) {
    if (!req.url.toLowerCase().startsWith('http://')) continue;
    try {
      const parsed = new URL(req.url);
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') continue;
      push({
        fingerprint: `plaintext_http:${parsed.origin}`,
        severity: 'low',
        category: 'plaintext_http',
        sourceModule: 'HTTP & API Analyzer',
        title: `Plaintext HTTP request observed to ${parsed.host}`,
        description: `An unencrypted HTTP request (${req.method} ${req.url}) was sent to a non-loopback host.`,
        recommendation: 'Prefer HTTPS (TLS 1.2/1.3) to protect credentials and payloads in transit.',
        affectedEntity: parsed.host,
        evidence: { method: req.method, origin: parsed.origin, statusCode: req.statusCode }
      });
    } catch {
      // ignore malformed URL
    }
  }

  if ((input.plaintextPcapHttpCount ?? 0) > 0) {
    push({
      fingerprint: 'plaintext_http:pcap_capture',
      severity: 'medium',
      category: 'plaintext_http',
      sourceModule: 'Packet Analyzer',
      title: `${input.plaintextPcapHttpCount} plaintext HTTP frame(s) captured`,
      description: `Active packet capture contains ${input.plaintextPcapHttpCount} unencrypted HTTP frames visible on the wire.`,
      recommendation: 'Audit the source endpoints in HTTP & API Analyzer -> Captured HTTP / TLS and migrate services to HTTPS.',
      affectedEntity: 'Active PCAP',
      evidence: { plaintextHttpFrames: input.plaintextPcapHttpCount }
    });
  }

  return findings;
}

/** Computes a bounded 0–100 security score from currently OPEN security events. */
export function computeSecurityScore(events: SecurityEventRecord[]): number {
  let score = 100;
  for (const ev of events) {
    if (ev.status !== 'open') continue;
    switch (ev.severity) {
      case 'critical':
        score -= 25;
        break;
      case 'high':
        score -= 15;
        break;
      case 'medium':
        score -= 7;
        break;
      case 'low':
        score -= 3;
        break;
      default:
        break;
    }
  }
  return Math.max(0, Math.min(100, score));
}

/** Compares two recorded Network Scanner snapshots (Baseline -> Target). */
export function compareScanSnapshots(
  baseline: ScanHistoryRecord,
  target: ScanHistoryRecord
): ScanComparisonResult {
  const baseMap = new Map(baseline.results.map((h) => [h.ip, h]));
  const targetMap = new Map(target.results.map((h) => [h.ip, h]));

  const addedHosts: ScanComparisonResult['addedHosts'] = [];
  const removedHosts: ScanComparisonResult['removedHosts'] = [];
  const changedHosts: ScanHostChange[] = [];
  let unchangedCount = 0;

  for (const [ip, after] of targetMap.entries()) {
    const before = baseMap.get(ip);
    if (!before) {
      addedHosts.push({
        ip: after.ip,
        mac: after.mac,
        vendor: after.vendor,
        hostname: after.hostname
      });
      continue;
    }

    const beforePorts = new Set((before.openPorts ?? []).map((p) => p.port));
    const afterPorts = new Set((after.openPorts ?? []).map((p) => p.port));
    const addedPorts = Array.from(afterPorts)
      .filter((p) => !beforePorts.has(p))
      .sort((a, b) => a - b);
    const removedPorts = Array.from(beforePorts)
      .filter((p) => !afterPorts.has(p))
      .sort((a, b) => a - b);

    const macChanged = before.mac.toLowerCase() !== after.mac.toLowerCase();
    const hostChanged = before.hostname !== after.hostname;

    if (macChanged || hostChanged || addedPorts.length > 0 || removedPorts.length > 0) {
      changedHosts.push({
        ip,
        beforeMac: before.mac,
        afterMac: after.mac,
        beforeHostname: before.hostname,
        afterHostname: after.hostname,
        addedPorts,
        removedPorts
      });
    } else {
      unchangedCount += 1;
    }
  }

  for (const [ip, before] of baseMap.entries()) {
    if (!targetMap.has(ip)) {
      removedHosts.push({
        ip: before.ip,
        mac: before.mac,
        vendor: before.vendor,
        hostname: before.hostname
      });
    }
  }

  return {
    baselineId: baseline.id,
    targetId: target.id,
    baselineDate: baseline.completedAt,
    targetDate: target.completedAt,
    addedHosts,
    removedHosts,
    changedHosts,
    unchangedCount
  };
}
