import type {
  DeviceCategory,
  NetworkDeviceRecord,
  ScanPortProfile,
  ScannedHostResult
} from './scannerTypes';

export const MAX_SCAN_HOSTS = 1022;

export const SCAN_PROFILE_PORTS: Record<ScanPortProfile, number[]> = {
  none: [],
  quick: [22, 80, 443, 445, 3389],
  extended: [21, 22, 53, 80, 135, 139, 443, 445, 1433, 3306, 3389, 5432, 5985, 8080, 8443, 11434]
};

export const VALID_DEVICE_CATEGORIES: DeviceCategory[] = [
  'server',
  'router',
  'switch',
  'workstation',
  'printer',
  'mobile',
  'iot',
  'unknown'
];

export function ipv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const oct = Number.parseInt(part, 10);
    if (oct < 0 || oct > 255) return null;
    num = (num << 8) | oct;
  }
  return num >>> 0;
}

export function intToIpv4(value: number): string {
  const u = value >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function cidrFromIpAndMask(ip: string, netmask: string): { cidr: string; hostCount: number } | null {
  const ipInt = ipv4ToInt(ip);
  const maskInt = ipv4ToInt(netmask);
  if (ipInt === null || maskInt === null) return null;

  let prefix = 0;
  let seenZero = false;
  for (let bit = 31; bit >= 0; bit -= 1) {
    const isOne = ((maskInt >>> bit) & 1) === 1;
    if (isOne) {
      if (seenZero) return null;
      prefix += 1;
    } else {
      seenZero = true;
    }
  }

  // Clamp very large LAN masks (e.g. /16) to a safe /24 local neighborhood suggestion.
  const effectivePrefix = prefix < 22 ? 24 : prefix;
  const effectiveMask = effectivePrefix === 0 ? 0 : (0xffffffff << (32 - effectivePrefix)) >>> 0;
  const network = (ipInt & effectiveMask) >>> 0;
  const hostCount =
    effectivePrefix >= 31 ? Math.pow(2, 32 - effectivePrefix) : Math.pow(2, 32 - effectivePrefix) - 2;

  return {
    cidr: `${intToIpv4(network)}/${effectivePrefix}`,
    hostCount
  };
}

/**
 * Parses and validates an IPv4 scan target specification:
 *  - Single IP: `192.168.0.1`
 *  - CIDR: `192.168.0.0/24` (prefix `/22`..`/32`)
 *  - Full range: `192.168.0.1-192.168.0.50`
 *  - Short range: `192.168.0.1-50`
 */
export function parseScanTargetRange(
  rawSpec: unknown
): { ok: true; ips: string[]; normalizedRange: string } | { ok: false; error: string } {
  if (typeof rawSpec !== 'string') {
    return { ok: false, error: 'Target range must be a string.' };
  }
  const spec = rawSpec.trim();
  if (!spec) {
    return { ok: false, error: 'Enter an IPv4 subnet or range (e.g. 192.168.0.0/24).' };
  }

  // 1. CIDR
  if (spec.includes('/')) {
    const [baseIp, prefixStr, extra] = spec.split('/');
    if (extra !== undefined || !/^\d{1,2}$/.test(prefixStr ?? '')) {
      return { ok: false, error: `Invalid CIDR syntax: ${spec}` };
    }
    const ipInt = ipv4ToInt(baseIp);
    const prefix = Number.parseInt(prefixStr, 10);
    if (ipInt === null || prefix < 1 || prefix > 32) {
      return { ok: false, error: `Invalid CIDR subnet: ${spec}` };
    }
    if (prefix < 22) {
      return {
        ok: false,
        error: `Subnet /${prefix} is too large. Maximum supported prefix is /22 (${MAX_SCAN_HOSTS} hosts).`
      };
    }

    if (prefix === 32) {
      return { ok: true, ips: [intToIpv4(ipInt)], normalizedRange: `${intToIpv4(ipInt)}/32` };
    }

    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const first = prefix === 31 ? network : network + 1;
    const last = prefix === 31 ? broadcast : broadcast - 1;
    const count = last - first + 1;
    if (count > MAX_SCAN_HOSTS) {
      return {
        ok: false,
        error: `Target range exceeds maximum of ${MAX_SCAN_HOSTS} hosts.`
      };
    }

    const ips: string[] = [];
    for (let current = first; current <= last; current += 1) {
      ips.push(intToIpv4(current));
    }
    return { ok: true, ips, normalizedRange: `${intToIpv4(network)}/${prefix}` };
  }

  // 2. Range: a.b.c.d-e or a.b.c.d-a.b.c.e
  if (spec.includes('-')) {
    const parts = spec.split('-').map((s) => s.trim());
    if (parts.length !== 2) {
      return { ok: false, error: `Invalid IP range: ${spec}` };
    }
    const startInt = ipv4ToInt(parts[0]);
    if (startInt === null) {
      return { ok: false, error: `Invalid start IP: ${parts[0]}` };
    }

    let endInt: number | null = null;
    if (/^\d{1,3}$/.test(parts[1])) {
      const endOctet = Number.parseInt(parts[1], 10);
      if (endOctet < 0 || endOctet > 255) {
        return { ok: false, error: `Invalid end octet: ${parts[1]}` };
      }
      endInt = ((startInt & 0xffffff00) | endOctet) >>> 0;
    } else {
      endInt = ipv4ToInt(parts[1]);
    }

    if (endInt === null || endInt < startInt) {
      return { ok: false, error: `Invalid end IP in range: ${spec}` };
    }
    const count = endInt - startInt + 1;
    if (count > MAX_SCAN_HOSTS) {
      return {
        ok: false,
        error: `Range has ${count} hosts (maximum ${MAX_SCAN_HOSTS} per scan).`
      };
    }

    const ips: string[] = [];
    for (let current = startInt; current <= endInt; current += 1) {
      ips.push(intToIpv4(current));
    }
    return {
      ok: true,
      ips,
      normalizedRange: `${intToIpv4(startInt)}-${intToIpv4(endInt)}`
    };
  }

  // 3. Single IPv4
  const single = ipv4ToInt(spec);
  if (single === null) {
    return { ok: false, error: `Invalid IPv4 address or range: ${spec}` };
  }
  const normalized = intToIpv4(single);
  return { ok: true, ips: [normalized], normalizedRange: normalized };
}

/**
 * Classifies newly scanned hosts as `new` or `online` and finds previously
 * online registry devices within the scanned IP set that are now `missing`.
 */
export function computeScanDiff(
  scannedHosts: ScannedHostResult[],
  scannedIpSet: Set<string>,
  previousRegistry: NetworkDeviceRecord[]
): {
  annotatedHosts: ScannedHostResult[];
  missingHosts: ScannedHostResult[];
  newCount: number;
  missingCount: number;
} {
  const prevByMac = new Map<string, NetworkDeviceRecord>();
  const prevByIp = new Map<string, NetworkDeviceRecord>();
  for (const dev of previousRegistry) {
    if (dev.mac) prevByMac.set(dev.mac.toLowerCase(), dev);
    prevByIp.set(dev.ip, dev);
  }

  const seenMacs = new Set<string>();
  const seenIps = new Set<string>();
  let newCount = 0;

  const annotatedHosts: ScannedHostResult[] = scannedHosts.map((host) => {
    const macKey = host.mac ? host.mac.toLowerCase() : '';
    if (macKey) seenMacs.add(macKey);
    seenIps.add(host.ip);

    const existed = (macKey ? prevByMac.has(macKey) : false) || prevByIp.has(host.ip);
    const diffState = existed ? 'online' : 'new';
    if (diffState === 'new') newCount += 1;

    return { ...host, diffState };
  });

  const missingHosts: ScannedHostResult[] = [];
  for (const dev of previousRegistry) {
    if (!scannedIpSet.has(dev.ip)) continue;
    const macKey = dev.mac ? dev.mac.toLowerCase() : '';
    const stillHere = (macKey && seenMacs.has(macKey)) || seenIps.has(dev.ip);
    if (!stillHere && dev.lastStatus === 'online') {
      missingHosts.push({
        ip: dev.ip,
        mac: dev.mac,
        vendor: dev.vendor,
        hostname: dev.customName || dev.hostname,
        rttMs: null,
        openPorts: dev.openPorts,
        isLocalHost: false,
        diffState: 'missing'
      });
    }
  }

  return {
    annotatedHosts,
    missingHosts,
    newCount,
    missingCount: missingHosts.length
  };
}
