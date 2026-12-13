import { describe, expect, it } from 'vitest';
import { WirelessAnalyzerEngine } from '../src/main/engines/wireless';
import {
  classifyWifiBand,
  classifyWifiSecurity,
  computeChannelOccupancy,
  detectWlanFailureStatus,
  parseNetshWlanInterfaces,
  parseNetshWlanNetworks,
  signalPercentToDbm
} from '../src/shared/wirelessParsers';

describe('Wireless Analyzer parsers & engine (v0.7.0)', () => {
  it('converts signal percentage to dBm and classifies bands and security', () => {
    expect(signalPercentToDbm(100)).toBe(-50);
    expect(signalPercentToDbm(80)).toBe(-60);
    expect(signalPercentToDbm(0)).toBe(-100);

    expect(classifyWifiBand(6)).toBe('2.4 GHz');
    expect(classifyWifiBand(36)).toBe('5 GHz');
    expect(classifyWifiBand(5, '6 GHz')).toBe('6 GHz');

    expect(classifyWifiSecurity('WPA3-Personal', 'CCMP')).toBe('secure');
    expect(classifyWifiSecurity('WPA2-Personal', 'CCMP')).toBe('secure');
    expect(classifyWifiSecurity('Open', 'None')).toBe('open');
    expect(classifyWifiSecurity('Открытая', 'Нет')).toBe('open');
    expect(classifyWifiSecurity('WPA-Personal', 'TKIP')).toBe('legacy');
  });

  it('detects EN and RU Windows WLAN failure states accurately', () => {
    expect(detectWlanFailureStatus('There is no wireless interface on the system.')).toBe('no_adapter');
    expect(detectWlanFailureStatus('На системе отсутствует беспроводной интерфейс.')).toBe('no_adapter');
    expect(
      detectWlanFailureStatus('The Wireless AutoConfig Service (wlansvc) is not running.')
    ).toBe('service_stopped');
    expect(
      detectWlanFailureStatus('Служба автонастройки WLAN (wlansvc) не запущена.')
    ).toBe('service_stopped');
    expect(detectWlanFailureStatus('Location permission is required to view Wi-Fi networks.')).toBe(
      'location_denied'
    );
  });

  it('parses English netsh wlan interfaces and BSSID networks with OUI vendor & channel occupancy', () => {
    const enInterfaces = `
There is 1 interface on the system:

    Name                   : Wi-Fi
    Description            : Intel(R) Wi-Fi 6 AX201 160MHz
    Physical address       : a4:bb:6d:11:22:33
    State                  : connected
    SSID                   : BavaNET-Office
    AP BSSID               : 14:cc:20:aa:bb:cc
    Radio type             : 802.11ax
    Band                   : 5 GHz
    Authentication         : WPA2-Personal
    Cipher                 : CCMP
    Channel                : 36
    Receive rate (Mbps)    : 866.7
    Transmit rate (Mbps)   : 866.7
    Signal                 : 88%
`;
    const ifaces = parseNetshWlanInterfaces(enInterfaces);
    expect(ifaces).toHaveLength(1);
    expect(ifaces[0].name).toBe('Wi-Fi');
    expect(ifaces[0].ssid).toBe('BavaNET-Office');
    expect(ifaces[0].bssid).toBe('14:cc:20:aa:bb:cc');
    expect(ifaces[0].band).toBe('5 GHz');
    expect(ifaces[0].channel).toBe(36);
    expect(ifaces[0].signalPercent).toBe(88);
    expect(ifaces[0].rssiDbm).toBe(-56);

    const enNetworks = `
SSID 1 : BavaNET-Office
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    BSSID 1                 : 14:cc:20:aa:bb:cc
         Signal             : 88%
         Radio type         : 802.11ax
         Band               : 5 GHz
         Channel            : 36

SSID 2 : GuestOpen
    Network type            : Infrastructure
    Authentication          : Open
    Encryption              : None
    BSSID 1                 : b8:27:eb:01:02:03
         Signal             : 62%
         Radio type         : 802.11n
         Channel            : 6

SSID 3 :
    Network type            : Infrastructure
    Authentication          : WPA3-Personal
    Encryption              : CCMP
    BSSID 1                 : 00:50:56:10:20:30
         Signal             : 40%
         Radio type         : 802.11n
         Channel            : 6
`;
    const connected = new Set([ifaces[0].bssid]);
    const networks = parseNetshWlanNetworks(enNetworks, connected);
    expect(networks).toHaveLength(3);
    expect(networks[0].connected).toBe(true);
    expect(networks[0].vendor).toBe('TP-Link');
    expect(networks[0].band).toBe('5 GHz');

    const guest = networks.find((n) => n.ssid === 'GuestOpen');
    expect(guest?.securityLevel).toBe('open');
    expect(guest?.vendor).toBe('Raspberry Pi');

    const hidden = networks.find((n) => n.isHidden);
    expect(hidden?.securityLevel).toBe('secure');

    const occ = computeChannelOccupancy(networks);
    expect(occ.band24).toHaveLength(13);
    expect(occ.band24.find((c) => c.channel === 6)?.count).toBe(2);
    expect(occ.band5).toHaveLength(1);
    expect(occ.band5[0].channel).toBe(36);
  });

  it('parses Russian localized netsh wlan interfaces and networks', () => {
    const ruInterfaces = `
    Имя                    : Беспроводная сеть
    Описание               : Realtek 8822CE Wireless LAN
    Физический адрес       : 10:20:30:40:50:60
    Состояние              : подключено
    SSID                   : Дом-5G
    BSSID                  : 14:cc:20:11:22:33
    Тип радио              : 802.11ac
    Проверка подлинности   : WPA2-Personal
    Шифр                   : CCMP
    Канал                  : 44
    Скорость приема (Мбит/с)  : 433.3
    Скорость передачи (Мбит/с): 433.3
    Сигнал                 : 76%
`;
    const ruNetworks = `
SSID 1 : Дом-5G
    Тип сети                : Инфраструктура
    Проверка подлинности    : WPA2-Personal
    Шифрование              : CCMP
    BSSID 1                 : 14:cc:20:11:22:33
         Сигнал             : 76%
         Тип радио          : 802.11ac
         Канал              : 44
`;
    const ifaces = parseNetshWlanInterfaces(ruInterfaces);
    expect(ifaces).toHaveLength(1);
    expect(ifaces[0].channel).toBe(44);
    expect(ifaces[0].band).toBe('5 GHz');
    expect(ifaces[0].receiveRateMbps).toBe(433.3);

    const nets = parseNetshWlanNetworks(ruNetworks, new Set([ifaces[0].bssid]));
    expect(nets).toHaveLength(1);
    expect(nets[0].ssid).toBe('Дом-5G');
    expect(nets[0].connected).toBe(true);
    expect(nets[0].vendor).toBe('TP-Link');
  });

  it('executes a real WirelessAnalyzerEngine scan on the Windows host without crashing', async () => {
    const engine = new WirelessAnalyzerEngine();
    const snap = await engine.scan();
    expect(['ready', 'no_adapter', 'service_stopped', 'location_denied']).toContain(snap.status);
    expect(snap.channelOccupancy24).toHaveLength(13);
    expect(Array.isArray(snap.networks)).toBe(true);
  }, 15000);
});
