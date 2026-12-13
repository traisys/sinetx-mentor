/**
 * Offline MAC OUI (first 3 octets) vendor lookup table for SiNETx Network Scanner.
 * Covers major enterprise, networking, server, workstation, and lab hardware
 * vendors with zero external network calls.
 */
const OUI_VENDOR_MAP: Record<string, string> = {
  '00:00:5E': 'IANA / VRRP',
  '00:05:69': 'VMware',
  '00:0C:29': 'VMware',
  '00:15:5D': 'Microsoft Hyper-V',
  '00:1A:A0': 'Dell',
  '00:1B:21': 'Intel',
  '00:1C:42': 'Parallels',
  '00:1D:09': 'Dell',
  '00:1E:67': 'Intel',
  '00:21:9B': 'Dell',
  '00:22:19': 'Dell',
  '00:24:E8': 'Dell',
  '00:25:90': 'Supermicro',
  '00:26:B9': 'Dell',
  '00:50:56': 'VMware',
  '00:E0:4C': 'Realtek',
  '04:92:26': 'ASUSTek',
  '08:00:27': 'Oracle VirtualBox',
  '0C:8B:FD': 'Intel',
  '10:5A:95': 'Realtek',
  '14:18:77': 'Dell',
  '14:CC:20': 'TP-Link',
  '14:EB:B6': 'TP-Link',
  '18:03:73': 'Dell',
  '18:66:DA': 'Dell',
  '18:D6:C7': 'TP-Link',
  '1C:3B:F3': 'TP-Link',
  '20:47:47': 'Dell',
  '24:4B:FE': 'ASUSTek',
  '28:D2:44': 'Lenovo',
  '2C:56:DC': 'ASUSTek',
  '2C:F0:5D': 'Micro-Star (MSI)',
  '30:9C:23': 'Micro-Star (MSI)',
  '30:B5:C2': 'TP-Link',
  '34:97:F6': 'ASUSTek',
  '38:D5:47': 'ASUSTek',
  '3C:52:82': 'HP / HPE',
  '3C:7C:3F': 'ASUSTek',
  '3C:D9:2B': 'HP / HPE',
  '40:8D:5C': 'Gigabyte',
  '44:37:E6': 'Hon Hai / Foxconn',
  '44:8A:5B': 'Micro-Star (MSI)',
  '48:2A:E3': 'Lenovo',
  '4C:CC:6A': 'Micro-Star (MSI)',
  '4C:ED:FB': 'ASUSTek',
  '50:C7:BF': 'TP-Link',
  '50:EB:F6': 'ASUSTek',
  '52:54:00': 'QEMU / KVM',
  '54:04:A6': 'ASUSTek',
  '54:AB:3A': 'Quanta / Lenovo',
  '54:BF:64': 'Dell',
  '58:11:22': 'ASUSTek',
  '5C:F9:DD': 'Dell',
  '60:45:CB': 'ASUSTek',
  '64:00:6A': 'Dell',
  '64:70:02': 'TP-Link',
  '68:05:CA': 'Intel',
  '6C:2B:59': 'Dell',
  '6C:4B:90': 'Lenovo',
  '70:4D:7B': 'ASUSTek',
  '70:85:C2': 'ASRock',
  '74:DA:38': 'Edimax',
  '74:D4:35': 'Gigabyte',
  '78:2B:CB': 'Dell',
  '78:AC:C0': 'HP / HPE',
  '7C:10:C9': 'ASUSTek',
  '80:EE:73': 'Shuttle',
  '84:2B:2B': 'Dell',
  '88:D7:F6': 'ASUSTek',
  '8C:EC:4B': 'Dell',
  '90:1B:0E': 'Fujitsu',
  '90:2B:34': 'Gigabyte',
  '90:5C:44': 'Compal Broadband',
  '90:B1:1C': 'Dell',
  '94:C6:91': 'Intel',
  '98:90:96': 'Dell',
  '98:DE:D0': 'TP-Link',
  '9C:5C:8E': 'ASUSTek',
  'A0:36:9F': 'Intel',
  'A4:4C:C8': 'Dell',
  'A8:A1:59': 'ASRock',
  'AC:1F:6B': 'Supermicro',
  'AC:22:0B': 'ASUSTek',
  'AC:9E:17': 'ASUSTek',
  'B0:6E:BF': 'ASUSTek',
  'B0:83:FE': 'Dell',
  'B4:2E:99': 'Gigabyte',
  'B4:99:BA': 'HP / HPE',
  'B8:27:EB': 'Raspberry Pi',
  'B8:AC:6F': 'Dell',
  'B8:CA:3A': 'Dell',
  'BC:30:5B': 'Dell',
  'BC:5F:F4': 'ASRock',
  'C0:25:E9': 'TP-Link',
  'C0:4A:00': 'TP-Link',
  'C4:6E:1F': 'TP-Link',
  'C8:3A:35': 'Tenda',
  'C8:7F:54': 'ASUSTek',
  'CC:2D:E0': 'MikroTik',
  'D0:50:99': 'ASRock',
  'D4:3D:7E': 'Micro-Star (MSI)',
  'D4:6E:0E': 'TP-Link',
  'D4:81:D7': 'Dell',
  'D4:AE:52': 'Dell',
  'D4:BE:D9': 'Dell',
  'D8:50:E6': 'ASUSTek',
  'D8:CB:8A': 'Micro-Star (MSI)',
  'DC:A6:32': 'Raspberry Pi',
  'E0:3F:49': 'ASUSTek',
  'E0:D5:5E': 'Gigabyte',
  'E4:5F:01': 'Raspberry Pi',
  'E4:F0:42': 'Google',
  'E8:48:B8': 'TP-Link',
  'E8:94:F6': 'TP-Link',
  'EC:08:6B': 'TP-Link',
  'EC:F4:BB': 'Dell',
  'F0:1F:AF': 'Dell',
  'F0:2F:74': 'ASUSTek',
  'F0:4D:A2': 'Dell',
  'F4:6D:04': 'ASUSTek',
  'F4:F2:6D': 'TP-Link',
  'F8:1A:67': 'TP-Link',
  'F8:32:E4': 'ASUSTek',
  'F8:B1:56': 'Dell',
  'FC:AA:14': 'Gigabyte',
  'FC:EC:DA': 'Ubiquiti'
};

export function normalizeMac(raw: string): string {
  const clean = raw.trim().replace(/-/g, ':').toLowerCase();
  if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(clean)) return '';
  return clean;
}

/**
 * Resolves a hardware vendor offline from a MAC address.
 * Falls back to flagging locally administered (randomized/virtual) MACs.
 */
export function lookupOuiVendor(mac: string): string {
  const normalized = normalizeMac(mac);
  if (!normalized) return '';
  const prefix = normalized.slice(0, 8).toUpperCase();
  if (OUI_VENDOR_MAP[prefix]) {
    return OUI_VENDOR_MAP[prefix];
  }
  const firstOctet = Number.parseInt(normalized.slice(0, 2), 16);
  if (Number.isFinite(firstOctet) && (firstOctet & 0x02) !== 0) {
    return 'Private / Locally Administered';
  }
  return 'Unknown';
}
