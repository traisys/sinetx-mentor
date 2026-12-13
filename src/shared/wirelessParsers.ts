import { lookupOuiVendor, normalizeMac } from './ouiVendors';
import type {
  WifiBand,
  WifiBssidEntry,
  WifiChannelOccupancy,
  WifiInterfaceInfo,
  WifiSecurityLevel,
  WirelessStatus
} from './wirelessTypes';

/** Converts Windows netsh signal quality percentage (0..100) to approximate RSSI in dBm. */
export function signalPercentToDbm(percent: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return Math.max(-100, Math.min(-30, Math.round(clamped / 2 - 100)));
}

/** Classifies Wi-Fi channel / band label into 2.4 GHz, 5 GHz, or 6 GHz. */
export function classifyWifiBand(channel: number | null, bandHint?: string): WifiBand {
  const hint = (bandHint ?? '').toLowerCase();
  if (hint.includes('6 ghz') || hint.includes('6 ггц')) return '6 GHz';
  if (hint.includes('5 ghz') || hint.includes('5 ггц')) return '5 GHz';
  if (hint.includes('2.4 ghz') || hint.includes('2,4 ггц') || hint.includes('2.4 ггц')) {
    return '2.4 GHz';
  }
  if (channel !== null && Number.isFinite(channel)) {
    if (channel >= 1 && channel <= 14) return '2.4 GHz';
    if (channel >= 32 && channel <= 177) return '5 GHz';
    if (channel > 177) return '6 GHz';
  }
  return 'Unknown';
}

/** Categorizes Wi-Fi authentication/encryption into secure (WPA2/WPA3), legacy (WPA/WEP), or open. */
export function classifyWifiSecurity(authentication: string, encryption: string): WifiSecurityLevel {
  const auth = authentication.toLowerCase();
  const enc = encryption.toLowerCase();
  if (
    auth.includes('open') ||
    auth.includes('открыт') ||
    enc === 'none' ||
    enc === 'нет' ||
    enc === 'отсутствует'
  ) {
    return 'open';
  }
  if (auth.includes('wpa3') || auth.includes('wpa2')) {
    return 'secure';
  }
  return 'legacy';
}

/** Detects non-ready Windows WLAN status messages across EN and RU locales. */
export function detectWlanFailureStatus(combinedOutput: string): WirelessStatus | null {
  const lower = combinedOutput.toLowerCase();
  if (
    lower.includes('no wireless interface') ||
    lower.includes('отсутствует беспроводной интерфейс') ||
    lower.includes('нет беспроводных интерфейсов') ||
    lower.includes('нет беспроводного интерфейса')
  ) {
    return 'no_adapter';
  }
  if (
    lower.includes('wlansvc') ||
    lower.includes('wireless autoconfig service') ||
    lower.includes('служба автонастройки wlan')
  ) {
    return 'service_stopped';
  }
  if (
    lower.includes('location permission') ||
    lower.includes('access is denied') ||
    lower.includes('разрешение на определение местоположения') ||
    lower.includes('отказано в доступе')
  ) {
    return 'location_denied';
  }
  return null;
}

function splitKeyValue(line: string): { key: string; value: string } | null {
  const idx = line.indexOf(':');
  if (idx === -1) return null;
  return {
    key: line.slice(0, idx).trim().toLowerCase(),
    value: line.slice(idx + 1).trim()
  };
}

function parseFirstNumber(raw: string): number | null {
  const match = /(\d+(?:[.,]\d+)?)/.exec(raw);
  if (!match) return null;
  const num = Number.parseFloat(match[1].replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

/** Parses English or Russian `netsh wlan show interfaces` output. */
export function parseNetshWlanInterfaces(stdout: string): WifiInterfaceInfo[] {
  const interfaces: WifiInterfaceInfo[] = [];
  let current: WifiInterfaceInfo | null = null;
  let bandHint = '';

  const flush = () => {
    if (!current || !current.name) return;
    current.band = classifyWifiBand(current.channel, bandHint);
    if (current.signalPercent !== null) {
      current.rssiDbm = signalPercentToDbm(current.signalPercent);
    }
    interfaces.push(current);
    current = null;
    bandHint = '';
  };

  for (const rawLine of stdout.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const kv = splitKeyValue(trimmed);
    if (!kv) continue;
    const { key, value } = kv;

    if (key === 'name' || key === 'имя') {
      flush();
      current = {
        name: value,
        description: '',
        mac: '',
        state: '',
        ssid: '',
        bssid: '',
        radioType: '',
        authentication: '',
        cipher: '',
        channel: null,
        band: 'Unknown',
        receiveRateMbps: null,
        transmitRateMbps: null,
        signalPercent: null,
        rssiDbm: null
      };
      continue;
    }

    if (!current) continue;

    if (key === 'description' || key === 'описание') {
      current.description = value;
    } else if (key.includes('physical address') || key.includes('физический адрес')) {
      current.mac = normalizeMac(value);
    } else if (key === 'state' || key === 'состояние') {
      current.state = value;
    } else if (key === 'ssid') {
      current.ssid = value;
    } else if (key === 'bssid' || key === 'ap bssid' || key.includes('bssid')) {
      current.bssid = normalizeMac(value);
    } else if (key.includes('radio type') || key.includes('тип радио')) {
      current.radioType = value;
    } else if (key === 'band' || key === 'диапазон') {
      bandHint = value;
    } else if (key.includes('authentication') || key.includes('проверка подлинности')) {
      current.authentication = value;
    } else if (key === 'cipher' || key === 'шифр') {
      current.cipher = value;
    } else if (key === 'channel' || key === 'канал') {
      const ch = parseFirstNumber(value);
      current.channel = ch !== null ? Math.round(ch) : null;
    } else if (key.includes('receive rate') || key.includes('скорость приема') || key.includes('скорость приёма')) {
      current.receiveRateMbps = parseFirstNumber(value);
    } else if (key.includes('transmit rate') || key.includes('скорость передачи')) {
      current.transmitRateMbps = parseFirstNumber(value);
    } else if (key === 'signal' || key === 'сигнал') {
      const pct = parseFirstNumber(value);
      current.signalPercent = pct !== null ? Math.round(pct) : null;
    }
  }

  flush();
  return interfaces;
}

/** Parses English or Russian `netsh wlan show networks mode=bssid` output. */
export function parseNetshWlanNetworks(
  stdout: string,
  connectedBssids: Set<string> = new Set()
): WifiBssidEntry[] {
  const entries: WifiBssidEntry[] = [];

  let currentSsid = '';
  let currentNetworkType = '';
  let currentAuth = '';
  let currentEncryption = '';

  let activeBssid: {
    bssid: string;
    signalPercent: number;
    radioType: string;
    bandHint: string;
    channel: number | null;
  } | null = null;

  const flushBssid = () => {
    if (!activeBssid || !activeBssid.bssid) return;
    const normalized = normalizeMac(activeBssid.bssid);
    const band = classifyWifiBand(activeBssid.channel, activeBssid.bandHint);
    const securityLevel = classifyWifiSecurity(currentAuth, currentEncryption);
    entries.push({
      ssid: currentSsid,
      isHidden: currentSsid.length === 0,
      bssid: normalized,
      vendor: lookupOuiVendor(normalized),
      networkType: currentNetworkType || 'Infrastructure',
      authentication: currentAuth || 'Unknown',
      encryption: currentEncryption || 'Unknown',
      securityLevel,
      signalPercent: activeBssid.signalPercent,
      rssiDbm: signalPercentToDbm(activeBssid.signalPercent),
      radioType: activeBssid.radioType || '802.11',
      band,
      channel: activeBssid.channel,
      connected: connectedBssids.has(normalized.toLowerCase())
    });
    activeBssid = null;
  };

  for (const rawLine of stdout.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Match `SSID 1 : MyWiFi` (avoid matching `BSSID 1 : ...`)
    const ssidMatch = /^SSID\s+\d+\s*:\s*(.*)$/i.exec(trimmed);
    if (ssidMatch) {
      flushBssid();
      currentSsid = ssidMatch[1].trim();
      currentNetworkType = '';
      currentAuth = '';
      currentEncryption = '';
      continue;
    }

    // Match `BSSID 1 : aa:bb:cc:dd:ee:ff`
    const bssidMatch = /^BSSID\s+\d+\s*:\s*(.*)$/i.exec(trimmed);
    if (bssidMatch) {
      flushBssid();
      activeBssid = {
        bssid: bssidMatch[1].trim(),
        signalPercent: 0,
        radioType: '',
        bandHint: '',
        channel: null
      };
      continue;
    }

    const kv = splitKeyValue(trimmed);
    if (!kv) continue;
    const { key, value } = kv;

    if (!activeBssid) {
      if (key.includes('network type') || key.includes('тип сети')) {
        currentNetworkType = value;
      } else if (key.includes('authentication') || key.includes('проверка подлинности')) {
        currentAuth = value;
      } else if (key.includes('encryption') || key.includes('шифрование')) {
        currentEncryption = value;
      }
    } else {
      if (key === 'signal' || key === 'сигнал') {
        const pct = parseFirstNumber(value);
        activeBssid.signalPercent = pct !== null ? Math.round(pct) : 0;
      } else if (key.includes('radio type') || key.includes('тип радио')) {
        activeBssid.radioType = value;
      } else if (key === 'band' || key === 'диапазон') {
        activeBssid.bandHint = value;
      } else if (key === 'channel' || key === 'канал') {
        const ch = parseFirstNumber(value);
        activeBssid.channel = ch !== null ? Math.round(ch) : null;
      }
    }
  }

  flushBssid();

  // Sort: connected AP first, then strongest signal descending, then SSID.
  entries.sort(
    (a, b) =>
      Number(b.connected) - Number(a.connected) ||
      b.signalPercent - a.signalPercent ||
      a.ssid.localeCompare(b.ssid)
  );
  return entries;
}

const STANDARD_24_CHANNELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

/** Computes channel occupancy arrays for 2.4 GHz (channels 1..13) and observed 5 GHz channels. */
export function computeChannelOccupancy(entries: WifiBssidEntry[]): {
  band24: WifiChannelOccupancy[];
  band5: WifiChannelOccupancy[];
} {
  const map24 = new Map<number, { count: number; maxSignal: number; ssids: Set<string> }>();
  for (const ch of STANDARD_24_CHANNELS) {
    map24.set(ch, { count: 0, maxSignal: 0, ssids: new Set() });
  }

  const map5 = new Map<number, { count: number; maxSignal: number; ssids: Set<string> }>();

  for (const entry of entries) {
    if (entry.channel === null) continue;
    const label = entry.ssid || '(Hidden)';
    if (entry.band === '2.4 GHz') {
      let bucket = map24.get(entry.channel);
      if (!bucket) {
        bucket = { count: 0, maxSignal: 0, ssids: new Set() };
        map24.set(entry.channel, bucket);
      }
      bucket.count += 1;
      if (entry.signalPercent > bucket.maxSignal) bucket.maxSignal = entry.signalPercent;
      bucket.ssids.add(label);
    } else if (entry.band === '5 GHz') {
      let bucket = map5.get(entry.channel);
      if (!bucket) {
        bucket = { count: 0, maxSignal: 0, ssids: new Set() };
        map5.set(entry.channel, bucket);
      }
      bucket.count += 1;
      if (entry.signalPercent > bucket.maxSignal) bucket.maxSignal = entry.signalPercent;
      bucket.ssids.add(label);
    }
  }

  const band24: WifiChannelOccupancy[] = Array.from(map24.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([channel, d]) => ({
      band: '2.4 GHz',
      channel,
      count: d.count,
      maxSignalPercent: d.maxSignal,
      ssids: Array.from(d.ssids)
    }));

  const band5: WifiChannelOccupancy[] = Array.from(map5.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([channel, d]) => ({
      band: '5 GHz',
      channel,
      count: d.count,
      maxSignalPercent: d.maxSignal,
      ssids: Array.from(d.ssids)
    }));

  return { band24, band5 };
}
