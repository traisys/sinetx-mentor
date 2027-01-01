import initSqlJs, { type Database } from 'sql.js';
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { APP_CONFIG } from '../shared/appConfig';
import { clampMaxPacketBuffer, validateWiresharkDir } from '../shared/captureParsers';
import { lookupOuiVendor, normalizeMac } from '../shared/ouiVendors';
import { VALID_DEVICE_CATEGORIES, ipv4ToInt } from '../shared/scannerParsers';
import type {
  ActiveConnectionRow,
  ConnectionHistoryRecord,
  ConnectionProtocol
} from '../shared/connectionTypes';
import { redactSensitiveHeaders, sanitizeHttpMethod } from '../shared/httpParsers';
import {
  BUILTIN_KNOWLEDGE_ENTRIES
} from '../shared/knowledgeSeed';
import type {
  KnowledgeEntryRecord,
  KnowledgeParamDef,
  UpsertKnowledgeEntryInput
} from '../shared/knowledgeTypes';
import {
  extractTemplateParamKeys,
  sanitizeKnowledgeCategory,
  sanitizeKnowledgeDomain,
  sanitizeKnowledgeRisk,
  sanitizeKnowledgeShell
} from '../shared/knowledgeUtils';
import type {
  ConsoleHistoryRecord,
  ConsoleRunStatus,
  ConsoleShellType
} from '../shared/consoleTypes';
import { sanitizeConsoleShell } from '../shared/consoleUtils';
import type {
  LearningTopicUserState,
  SaveLearningTopicStateInput
} from '../shared/learningTrackTypes';
import type {
  CustomWindowsToolRecord,
  UpsertCustomWindowsToolInput
} from '../shared/windowsToolsTypes';
import { sanitizeWindowsToolCategory } from '../shared/windowsToolsCatalog';
import type {
  ApiHistoryRecord,
  HttpHeaderEntry,
  HttpMethod
} from '../shared/httpTypes';
import { VALID_SECURITY_STATUSES } from '../shared/securityRules';
import type {
  SecurityCategory,
  SecurityEventRecord,
  SecurityEventStatus,
  SecurityFindingDraft,
  SecuritySeverity
} from '../shared/securityTypes';
import type {
  DeviceCategory,
  DiscoveredOpenPort,
  NetworkDeviceRecord,
  ScanHistoryRecord,
  ScannedHostResult,
  UpsertDeviceInput
} from '../shared/scannerTypes';
import { inferSubnetGroup, sanitizeLinkType } from '../shared/topologyLayout';
import type {
  TopologyEdgeRecord,
  TopologyGraphSnapshot,
  TopologyNodeRecord,
  TopologyNodeStatus,
  UpsertTopologyEdgeInput,
  UpsertTopologyNodeInput
} from '../shared/topologyTypes';
import type {
  AiChatMessage,
  MentorChatSessionRecord,
  MentorChatSessionSummary,
  MentorWikiEntry,
  SaveMentorSessionInput,
  UpsertMentorWikiInput
} from '../shared/aiTypes';
import {
  BUILTIN_MENTOR_WIKI_ENTRIES,
  sanitizeMentorWikiCategory
} from '../shared/mentorWikiSeed';
import type { AppLanguage, PersistedState, ThemeName, WindowBounds } from '../shared/types';

function sanitizeDeviceCategory(raw: unknown): DeviceCategory {
  if (typeof raw === 'string' && VALID_DEVICE_CATEGORIES.includes(raw as DeviceCategory)) {
    return raw as DeviceCategory;
  }
  return 'unknown';
}

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * sql.js persistence. The database is a single file inside Electron's
 * application-specific user data directory; the whole file is rewritten
 * atomically via `.tmp` + rename on save.
 */
export class AppDatabase {
  private db: Database;

  private readonly filePath: string;

  private constructor(db: Database, filePath: string) {
    this.filePath = filePath;
    this.db = db;
  }

  static async open(
    userDataDir: string,
    wasmPath?: string,
    databasePathOverride?: string
  ): Promise<AppDatabase> {
    const sql = await initSqlJs(wasmPath ? { locateFile: () => wasmPath } : undefined);
    mkdirSync(userDataDir, { recursive: true });
    const filePath = databasePathOverride ?? join(userDataDir, APP_CONFIG.databaseFileName);
    if (existsSync(filePath)) {
      let db: Database | null = null;
      try {
        db = new sql.Database(readFileSync(filePath));
        const instance = new AppDatabase(db, filePath);
        instance.migrate();
        return instance;
      } catch {
        try {
          db?.close();
        } catch {
          // ignore
        }
        renameSync(filePath, `${filePath}.corrupt-${Date.now()}`);
      }
    }
    const fresh = new AppDatabase(new sql.Database(), filePath);
    fresh.migrate();
    return fresh;
  }

  private getColumnNames(tableName: string): Set<string> {
    const info = this.db.exec(`PRAGMA table_info(${tableName})`);
    const names = new Set<string>();
    const rows = info[0]?.values ?? [];
    for (const row of rows) {
      if (row[1] !== null && row[1] !== undefined) {
        names.add(String(row[1]));
      }
    }
    return names;
  }

  private migrate(): void {
    this.db.run(
      'CREATE TABLE IF NOT EXISTS app_state (' +
        'id INTEGER PRIMARY KEY CHECK (id = 1), ' +
        'launch_count INTEGER NOT NULL, ' +
        'last_launch_at TEXT NOT NULL, ' +
        'last_diagnostic_at TEXT, ' +
        'theme TEXT NOT NULL, ' +
        "language TEXT NOT NULL DEFAULT 'en', " +
        "wireshark_path TEXT NOT NULL DEFAULT '', " +
        `max_packet_buffer INTEGER NOT NULL DEFAULT ${APP_CONFIG.capture.defaultMaxBuffer})`
    );

    const columns = this.getColumnNames('app_state');
    if (!columns.has('language')) {
      this.db.run("ALTER TABLE app_state ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
    }
    if (!columns.has('wireshark_path')) {
      this.db.run("ALTER TABLE app_state ADD COLUMN wireshark_path TEXT NOT NULL DEFAULT ''");
    }
    if (!columns.has('max_packet_buffer')) {
      this.db.run(
        `ALTER TABLE app_state ADD COLUMN max_packet_buffer INTEGER NOT NULL DEFAULT ${APP_CONFIG.capture.defaultMaxBuffer}`
      );
    }

    this.db.run(
      'CREATE TABLE IF NOT EXISTS diagnostic_test (id INTEGER PRIMARY KEY, token TEXT)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS learning_track_notes (' +
        'topic_id TEXT PRIMARY KEY, ' +
        "note_text TEXT NOT NULL DEFAULT '', " +
        'explored INTEGER NOT NULL DEFAULT 0, ' +
        'updated_at TEXT NOT NULL)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS window_state (' +
        'id INTEGER PRIMARY KEY CHECK (id = 1), ' +
        'x INTEGER, ' +
        'y INTEGER, ' +
        'width INTEGER NOT NULL, ' +
        'height INTEGER NOT NULL, ' +
        'is_maximized INTEGER NOT NULL)'
    );

    // Stage 4 (v0.5.0): Local Network Device Registry & Scan History
    this.db.run(
      'CREATE TABLE IF NOT EXISTS network_devices (' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'ip TEXT NOT NULL, ' +
        "mac TEXT NOT NULL DEFAULT '', " +
        "vendor TEXT NOT NULL DEFAULT '', " +
        "hostname TEXT NOT NULL DEFAULT '', " +
        "custom_name TEXT NOT NULL DEFAULT '', " +
        "device_type TEXT NOT NULL DEFAULT 'unknown', " +
        "notes TEXT NOT NULL DEFAULT '', " +
        "open_ports_json TEXT NOT NULL DEFAULT '[]', " +
        'first_seen_at TEXT NOT NULL, ' +
        'last_seen_at TEXT NOT NULL, ' +
        "last_status TEXT NOT NULL DEFAULT 'online', " +
        'is_manual INTEGER NOT NULL DEFAULT 0)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS scan_history (' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'started_at TEXT NOT NULL, ' +
        'completed_at TEXT NOT NULL, ' +
        'target_range TEXT NOT NULL, ' +
        'hosts_scanned INTEGER NOT NULL, ' +
        'hosts_online INTEGER NOT NULL, ' +
        'new_devices INTEGER NOT NULL, ' +
        'missing_devices INTEGER NOT NULL, ' +
        "results_json TEXT NOT NULL DEFAULT '[]')"
    );

    // Stage 5 (v0.6.0): Connection Monitor History
    this.db.run(
      'CREATE TABLE IF NOT EXISTS connection_history (' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'process_name TEXT NOT NULL, ' +
        'pid INTEGER NOT NULL, ' +
        'protocol TEXT NOT NULL, ' +
        'local_port INTEGER NOT NULL, ' +
        'remote_address TEXT NOT NULL, ' +
        'remote_port INTEGER NOT NULL, ' +
        "service TEXT NOT NULL DEFAULT '—', " +
        'first_seen_at TEXT NOT NULL, ' +
        'last_seen_at TEXT NOT NULL, ' +
        'hit_count INTEGER NOT NULL DEFAULT 1)'
    );

    // Stage 6a (v0.7.0): Interactive Network Topology Map
    this.db.run(
      'CREATE TABLE IF NOT EXISTS topology_nodes (' +
        'id TEXT PRIMARY KEY, ' +
        'label TEXT NOT NULL, ' +
        "ip TEXT NOT NULL DEFAULT '', " +
        "mac TEXT NOT NULL DEFAULT '', " +
        "vendor TEXT NOT NULL DEFAULT '', " +
        "device_type TEXT NOT NULL DEFAULT 'unknown', " +
        "subnet_group TEXT NOT NULL DEFAULT 'Core / Manual', " +
        "vlan TEXT NOT NULL DEFAULT '', " +
        "status TEXT NOT NULL DEFAULT 'unknown', " +
        'is_local INTEGER NOT NULL DEFAULT 0, ' +
        "notes TEXT NOT NULL DEFAULT '', " +
        'x REAL NOT NULL DEFAULT 160, ' +
        'y REAL NOT NULL DEFAULT 160)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS topology_edges (' +
        'id TEXT PRIMARY KEY, ' +
        'source_id TEXT NOT NULL, ' +
        'target_id TEXT NOT NULL, ' +
        "label TEXT NOT NULL DEFAULT '', " +
        "link_type TEXT NOT NULL DEFAULT 'ethernet')"
    );

    // Stage 6b (v0.8.0): API Request History (sensitive headers redacted)
    this.db.run(
      'CREATE TABLE IF NOT EXISTS api_request_history (' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'executed_at TEXT NOT NULL, ' +
        'method TEXT NOT NULL, ' +
        'url TEXT NOT NULL, ' +
        "request_headers_json TEXT NOT NULL DEFAULT '[]', " +
        "request_body_preview TEXT NOT NULL DEFAULT '', " +
        'status_code INTEGER, ' +
        'total_ms INTEGER NOT NULL DEFAULT 0, ' +
        'body_bytes INTEGER NOT NULL DEFAULT 0, ' +
        "tls_protocol TEXT NOT NULL DEFAULT '', " +
        "error TEXT NOT NULL DEFAULT '')"
    );

    // Stage 6c (v0.9.0): Unified Security Events & AI-ready Incident Log
    this.db.run(
      'CREATE TABLE IF NOT EXISTS security_events (' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'fingerprint TEXT NOT NULL UNIQUE, ' +
        'created_at TEXT NOT NULL, ' +
        'last_seen_at TEXT NOT NULL, ' +
        'severity TEXT NOT NULL, ' +
        'category TEXT NOT NULL, ' +
        'source_module TEXT NOT NULL, ' +
        'title TEXT NOT NULL, ' +
        'description TEXT NOT NULL, ' +
        'recommendation TEXT NOT NULL, ' +
        'affected_entity TEXT NOT NULL, ' +
        "evidence_json TEXT NOT NULL DEFAULT '{}', " +
        "status TEXT NOT NULL DEFAULT 'open', " +
        'occurrence_count INTEGER NOT NULL DEFAULT 1)'
    );

    // v1.2.0: Extensible Network Knowledge Base (custom entries + favorites)
    this.db.run(
      'CREATE TABLE IF NOT EXISTS knowledge_entries (' +
        'id TEXT PRIMARY KEY, ' +
        "domain TEXT NOT NULL DEFAULT 'networking', " +
        'category TEXT NOT NULL, ' +
        'shell TEXT NOT NULL, ' +
        'risk_level TEXT NOT NULL, ' +
        'title_en TEXT NOT NULL, ' +
        'title_ru TEXT NOT NULL, ' +
        "summary_en TEXT NOT NULL DEFAULT '', " +
        "summary_ru TEXT NOT NULL DEFAULT '', " +
        "where_en TEXT NOT NULL DEFAULT '', " +
        "where_ru TEXT NOT NULL DEFAULT '', " +
        "how_en TEXT NOT NULL DEFAULT '', " +
        "how_ru TEXT NOT NULL DEFAULT '', " +
        'command_template TEXT NOT NULL, ' +
        "params_json TEXT NOT NULL DEFAULT '[]', " +
        "tags_json TEXT NOT NULL DEFAULT '[]', " +
        'updated_at TEXT NOT NULL)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS knowledge_favorites (entry_id TEXT PRIMARY KEY)'
    );

    // v1.3.0: Integrated PowerShell Console execution history
    this.db.run(
      'CREATE TABLE IF NOT EXISTS console_history (' +
        'id TEXT PRIMARY KEY, ' +
        'command TEXT NOT NULL, ' +
        "shell TEXT NOT NULL DEFAULT 'powershell', " +
        "cwd TEXT NOT NULL DEFAULT '', " +
        'elevated INTEGER NOT NULL DEFAULT 0, ' +
        'exit_code INTEGER, ' +
        'duration_ms INTEGER NOT NULL DEFAULT 0, ' +
        "status TEXT NOT NULL DEFAULT 'completed', " +
        "source_title TEXT NOT NULL DEFAULT '', " +
        "knowledge_id TEXT NOT NULL DEFAULT '', " +
        "output_snippet TEXT NOT NULL DEFAULT '', " +
        'created_at TEXT NOT NULL)'
    );

    // v1.4.0: Windows Admin & Network Tools Hub (favorites, custom shortcuts, usage)
    this.db.run(
      'CREATE TABLE IF NOT EXISTS windows_tools_favorites (tool_id TEXT PRIMARY KEY)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS windows_tools_custom (' +
        'id TEXT PRIMARY KEY, ' +
        "category TEXT NOT NULL DEFAULT 'custom', " +
        'title_en TEXT NOT NULL, ' +
        'title_ru TEXT NOT NULL, ' +
        "summary_en TEXT NOT NULL DEFAULT '', " +
        "summary_ru TEXT NOT NULL DEFAULT '', " +
        'target_path TEXT NOT NULL, ' +
        "args TEXT NOT NULL DEFAULT '', " +
        'recommended_admin INTEGER NOT NULL DEFAULT 0, ' +
        "tags_json TEXT NOT NULL DEFAULT '[]', " +
        'updated_at TEXT NOT NULL)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS windows_tools_usage (' +
        'tool_id TEXT PRIMARY KEY, ' +
        'launch_count INTEGER NOT NULL DEFAULT 0, ' +
        'last_launched_at TEXT NOT NULL)'
    );

    // v1.5.0: AI Mentor provider settings & encrypted API key storage
    this.db.run(
      'CREATE TABLE IF NOT EXISTS ai_mentor_settings (' +
        'id INTEGER PRIMARY KEY CHECK (id = 1), ' +
        "provider TEXT NOT NULL DEFAULT 'gemini', " +
        "model TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite', " +
        "api_key_enc TEXT NOT NULL DEFAULT '', " +
        'api_key_encrypted INTEGER NOT NULL DEFAULT 0, ' +
        "custom_instructions TEXT NOT NULL DEFAULT '', " +
        'updated_at TEXT)'
    );
    const aiCols = this.getColumnNames('ai_mentor_settings');
    if (!aiCols.has('custom_instructions')) {
      this.db.run(
        "ALTER TABLE ai_mentor_settings ADD COLUMN custom_instructions TEXT NOT NULL DEFAULT ''"
      );
    }

    // v1.7.0: AI Mentor Wiki Glossary & Auto-Saved Chat History
    this.db.run(
      'CREATE TABLE IF NOT EXISTS mentor_wiki_entries (' +
        'id TEXT PRIMARY KEY, ' +
        "category TEXT NOT NULL DEFAULT 'saved', " +
        'title TEXT NOT NULL, ' +
        "summary TEXT NOT NULL DEFAULT '', " +
        'content_markdown TEXT NOT NULL, ' +
        "confused_with TEXT NOT NULL DEFAULT '', " +
        "tags_json TEXT NOT NULL DEFAULT '[]', " +
        "source_type TEXT NOT NULL DEFAULT 'chat', " +
        "image_ref TEXT NOT NULL DEFAULT '', " +
        'created_at TEXT NOT NULL, ' +
        'updated_at TEXT NOT NULL)'
    );
    const wikiCols = this.getColumnNames('mentor_wiki_entries');
    if (!wikiCols.has('image_ref')) {
      this.db.run("ALTER TABLE mentor_wiki_entries ADD COLUMN image_ref TEXT NOT NULL DEFAULT ''");
    }
    this.db.run(
      'CREATE TABLE IF NOT EXISTS mentor_wiki_favorites (entry_id TEXT PRIMARY KEY)'
    );
    this.db.run(
      'CREATE TABLE IF NOT EXISTS mentor_chat_sessions (' +
        'id TEXT PRIMARY KEY, ' +
        'title TEXT NOT NULL, ' +
        "active_page TEXT NOT NULL DEFAULT '', " +
        "model TEXT NOT NULL DEFAULT '', " +
        'total_tokens INTEGER NOT NULL DEFAULT 0, ' +
        'message_count INTEGER NOT NULL DEFAULT 0, ' +
        'has_images INTEGER NOT NULL DEFAULT 0, ' +
        "messages_json TEXT NOT NULL DEFAULT '[]', " +
        'created_at TEXT NOT NULL, ' +
        'updated_at TEXT NOT NULL)'
    );

    const row = this.db.exec('SELECT COUNT(*) FROM app_state');
    const count = row[0]?.values[0]?.[0] ?? 0;
    if (Number(count) === 0) {
      this.db.run(
        'INSERT INTO app_state (id, launch_count, last_launch_at, last_diagnostic_at, theme, language, wireshark_path, max_packet_buffer) ' +
          'VALUES (1, 0, ?, NULL, ?, ?, ?, ?)',
        [new Date().toISOString(), 'dark', 'en', '', APP_CONFIG.capture.defaultMaxBuffer]
      );
    }
    this.flush();
  }

  private flush(): void {
    const data = this.db.export();
    const temporaryPath = `${this.filePath}.tmp`;
    writeFileSync(temporaryPath, Buffer.from(data));
    renameSync(temporaryPath, this.filePath);
  }

  getState(): PersistedState {
    const result = this.db.exec(
      'SELECT launch_count, last_launch_at, last_diagnostic_at, theme, language, wireshark_path, max_packet_buffer FROM app_state WHERE id = 1'
    );
    const row = result[0]?.values[0];
    if (!row) {
      throw new Error('Application state row is missing.');
    }
    const rawTheme = row[3];
    const theme: ThemeName =
      rawTheme === 'dark' || rawTheme === 'system' || rawTheme === 'light' ? rawTheme : 'dark';
    const rawLang = row[4];
    const language: AppLanguage = rawLang === 'ru' ? 'ru' : 'en';
    const wiresharkPath = row[5] === null || row[5] === undefined ? '' : String(row[5]);
    const maxPacketBuffer = clampMaxPacketBuffer(row[6]);

    return {
      launchCount: Number(row[0]),
      lastLaunchAt: String(row[1]),
      lastDiagnosticAt: row[2] === null ? null : String(row[2]),
      theme,
      language,
      wiresharkPath,
      maxPacketBuffer
    };
  }

  recordLaunch(): PersistedState {
    this.db.run(
      'UPDATE app_state SET launch_count = launch_count + 1, last_launch_at = ? WHERE id = 1',
      [new Date().toISOString()]
    );
    this.flush();
    return this.getState();
  }

  setTheme(theme: ThemeName): PersistedState {
    this.db.run('UPDATE app_state SET theme = ? WHERE id = 1', [theme]);
    this.flush();
    return this.getState();
  }

  setLanguage(language: AppLanguage): PersistedState {
    const safe: AppLanguage = language === 'ru' ? 'ru' : 'en';
    this.db.run('UPDATE app_state SET language = ? WHERE id = 1', [safe]);
    this.flush();
    return this.getState();
  }

  setWiresharkPath(directoryPath: string): PersistedState {
    const safe = validateWiresharkDir(directoryPath);
    if (safe === null) {
      throw new Error('Invalid Wireshark directory path.');
    }
    this.db.run('UPDATE app_state SET wireshark_path = ? WHERE id = 1', [safe]);
    this.flush();
    return this.getState();
  }

  setMaxPacketBuffer(limit: number): PersistedState {
    const safe = clampMaxPacketBuffer(limit);
    this.db.run('UPDATE app_state SET max_packet_buffer = ? WHERE id = 1', [safe]);
    this.flush();
    return this.getState();
  }

  getWindowBounds(): WindowBounds | null {
    const result = this.db.exec(
      'SELECT x, y, width, height, is_maximized FROM window_state WHERE id = 1'
    );
    const row = result[0]?.values[0];
    if (!row) return null;
    return {
      x: row[0] === null ? undefined : Number(row[0]),
      y: row[1] === null ? undefined : Number(row[1]),
      width: Number(row[2]),
      height: Number(row[3]),
      isMaximized: Number(row[4]) === 1
    };
  }

  setWindowBounds(bounds: WindowBounds): void {
    this.db.run(
      'INSERT INTO window_state (id, x, y, width, height, is_maximized) ' +
        'VALUES (1, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'x = excluded.x, y = excluded.y, width = excluded.width, ' +
        'height = excluded.height, is_maximized = excluded.is_maximized',
      [
        bounds.x ?? null,
        bounds.y ?? null,
        Math.round(bounds.width),
        Math.round(bounds.height),
        bounds.isMaximized ? 1 : 0
      ]
    );
    this.flush();
  }

  recordDiagnostic(): PersistedState {
    this.db.run('UPDATE app_state SET last_diagnostic_at = ? WHERE id = 1', [
      new Date().toISOString()
    ]);
    this.flush();
    return this.getState();
  }

  runDiagnostic(): { ok: boolean; message: string; value: number } {
    const token = `diag-${Date.now()}`;
    this.db.run('DELETE FROM diagnostic_test');
    this.db.run('INSERT INTO diagnostic_test (id, token) VALUES (1, ?)', [token]);
    const readBack = this.db.exec('SELECT token FROM diagnostic_test WHERE id = 1');
    const stored = readBack[0]?.values[0]?.[0];
    this.flush();
    const ok = stored === token;
    return {
      ok,
      message: ok
        ? `Wrote and read back test record "${token}".`
        : 'Stored value did not match.',
      value: ok ? 1 : 0
    };
  }

  // --- Stage 4 (v0.5.0): Network Device Registry & Scan History ---

  private mapDeviceRow(row: unknown[]): NetworkDeviceRecord {
    return {
      id: Number(row[0]),
      ip: String(row[1] ?? ''),
      mac: String(row[2] ?? ''),
      vendor: String(row[3] ?? ''),
      hostname: String(row[4] ?? ''),
      customName: String(row[5] ?? ''),
      deviceType: sanitizeDeviceCategory(row[6]),
      notes: String(row[7] ?? ''),
      openPorts: parseJsonSafe<DiscoveredOpenPort[]>(row[8], []),
      firstSeenAt: String(row[9] ?? ''),
      lastSeenAt: String(row[10] ?? ''),
      lastStatus: String(row[11]) === 'offline' ? 'offline' : 'online',
      isManual: Number(row[12]) === 1
    };
  }

  listNetworkDevices(): NetworkDeviceRecord[] {
    const res = this.db.exec(
      'SELECT id, ip, mac, vendor, hostname, custom_name, device_type, notes, open_ports_json, first_seen_at, last_seen_at, last_status, is_manual ' +
        'FROM network_devices ORDER BY last_status DESC, ip ASC'
    );
    const rows = res[0]?.values ?? [];
    const devices = rows.map((r) => this.mapDeviceRow(r));
    devices.sort((a, b) => {
      if (a.lastStatus !== b.lastStatus) return a.lastStatus === 'online' ? -1 : 1;
      const ai = ipv4ToInt(a.ip) ?? Number.MAX_SAFE_INTEGER;
      const bi = ipv4ToInt(b.ip) ?? Number.MAX_SAFE_INTEGER;
      return ai - bi;
    });
    return devices;
  }

  upsertNetworkDevice(input: UpsertDeviceInput): NetworkDeviceRecord {
    const ip = input.ip.trim();
    if (ipv4ToInt(ip) === null) {
      throw new Error('Invalid IPv4 address.');
    }
    const mac = input.mac ? normalizeMac(input.mac) : '';
    const vendor = (input.vendor?.trim() || (mac ? lookupOuiVendor(mac) : '')).slice(0, 120);
    const hostname = (input.hostname ?? '').trim().slice(0, 160);
    const customName = (input.customName ?? '').trim().slice(0, 120);
    const deviceType = sanitizeDeviceCategory(input.deviceType);
    const notes = (input.notes ?? '').trim().slice(0, 500);
    const now = new Date().toISOString();

    if (typeof input.id === 'number' && Number.isInteger(input.id) && input.id > 0) {
      this.db.run(
        'UPDATE network_devices SET ip = ?, mac = ?, vendor = ?, hostname = ?, custom_name = ?, device_type = ?, notes = ? WHERE id = ?',
        [ip, mac, vendor, hostname, customName, deviceType, notes, input.id]
      );
      this.flush();
      const updated = this.listNetworkDevices().find((d) => d.id === input.id);
      if (!updated) throw new Error('Device not found after update.');
      return updated;
    }

    // Match existing by MAC (when provided) or by IP.
    const existing = this.listNetworkDevices().find(
      (d) => (mac && d.mac && d.mac.toLowerCase() === mac) || d.ip === ip
    );

    if (existing) {
      this.db.run(
        'UPDATE network_devices SET ip = ?, mac = ?, vendor = ?, hostname = ?, custom_name = ?, device_type = ?, notes = ?, last_seen_at = ? WHERE id = ?',
        [
          ip,
          mac || existing.mac,
          vendor || existing.vendor,
          hostname || existing.hostname,
          customName || existing.customName,
          deviceType !== 'unknown' ? deviceType : existing.deviceType,
          notes !== '' ? notes : existing.notes,
          now,
          existing.id
        ]
      );
      this.flush();
      return this.listNetworkDevices().find((d) => d.id === existing.id)!;
    }

    this.db.run(
      'INSERT INTO network_devices (ip, mac, vendor, hostname, custom_name, device_type, notes, open_ports_json, first_seen_at, last_seen_at, last_status, is_manual) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        ip,
        mac,
        vendor,
        hostname,
        customName,
        deviceType,
        notes,
        '[]',
        now,
        now,
        input.isManual ? 'offline' : 'online',
        input.isManual ? 1 : 0
      ]
    );
    const idRes = this.db.exec('SELECT last_insert_rowid()');
    const newId = Number(idRes[0]?.values[0]?.[0] ?? 0);
    this.flush();
    return this.listNetworkDevices().find((d) => d.id === newId)!;
  }

  deleteNetworkDevice(id: number): boolean {
    if (!Number.isInteger(id) || id <= 0) return false;
    this.db.run('DELETE FROM network_devices WHERE id = ?', [id]);
    this.flush();
    return true;
  }

  applyScanResultsToRegistry(
    scannedHosts: ScannedHostResult[],
    scannedIpSet: Set<string>,
    timestamp: string
  ): void {
    const existingList = this.listNetworkDevices();
    const byMac = new Map<string, NetworkDeviceRecord>();
    const byIp = new Map<string, NetworkDeviceRecord>();
    for (const dev of existingList) {
      if (dev.mac) byMac.set(dev.mac.toLowerCase(), dev);
      byIp.set(dev.ip, dev);
    }

    const seenIds = new Set<number>();

    for (const host of scannedHosts) {
      const mac = normalizeMac(host.mac);
      const match = (mac ? byMac.get(mac) : undefined) ?? byIp.get(host.ip);
      const portsJson = JSON.stringify(host.openPorts ?? []);

      if (match) {
        seenIds.add(match.id);
        this.db.run(
          'UPDATE network_devices SET ip = ?, mac = ?, vendor = ?, hostname = ?, open_ports_json = ?, last_seen_at = ?, last_status = ? WHERE id = ?',
          [
            host.ip,
            mac || match.mac,
            host.vendor || match.vendor,
            host.hostname || match.hostname,
            host.openPorts.length > 0 ? portsJson : JSON.stringify(match.openPorts),
            timestamp,
            'online',
            match.id
          ]
        );
      } else {
        this.db.run(
          'INSERT INTO network_devices (ip, mac, vendor, hostname, custom_name, device_type, notes, open_ports_json, first_seen_at, last_seen_at, last_status, is_manual) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
          [
            host.ip,
            mac,
            host.vendor || (mac ? lookupOuiVendor(mac) : ''),
            host.hostname || '',
            '',
            'unknown',
            '',
            portsJson,
            timestamp,
            timestamp,
            'online'
          ]
        );
      }
    }

    // Mark previously known devices inside the scanned IP set that did not respond as offline.
    for (const dev of existingList) {
      if (scannedIpSet.has(dev.ip) && !seenIds.has(dev.id) && dev.lastStatus !== 'offline') {
        this.db.run('UPDATE network_devices SET last_status = ? WHERE id = ?', ['offline', dev.id]);
      }
    }

    this.flush();
  }

  recordScanHistory(entry: Omit<ScanHistoryRecord, 'id'>): ScanHistoryRecord {
    this.db.run(
      'INSERT INTO scan_history (started_at, completed_at, target_range, hosts_scanned, hosts_online, new_devices, missing_devices, results_json) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        entry.startedAt,
        entry.completedAt,
        entry.targetRange,
        entry.hostsScanned,
        entry.hostsOnline,
        entry.newDevices,
        entry.missingDevices,
        JSON.stringify(entry.results)
      ]
    );
    const idRes = this.db.exec('SELECT last_insert_rowid()');
    const id = Number(idRes[0]?.values[0]?.[0] ?? 0);

    // Keep latest 50 scan snapshots to bound database file size.
    this.db.run(
      'DELETE FROM scan_history WHERE id NOT IN (SELECT id FROM scan_history ORDER BY id DESC LIMIT 50)'
    );
    this.flush();
    return { ...entry, id };
  }

  listScanHistory(limit = 30): ScanHistoryRecord[] {
    const safeLimit = Math.max(1, Math.min(50, Math.round(limit)));
    const res = this.db.exec(
      `SELECT id, started_at, completed_at, target_range, hosts_scanned, hosts_online, new_devices, missing_devices, results_json FROM scan_history ORDER BY id DESC LIMIT ${safeLimit}`
    );
    const rows = res[0]?.values ?? [];
    return rows.map((row) => ({
      id: Number(row[0]),
      startedAt: String(row[1] ?? ''),
      completedAt: String(row[2] ?? ''),
      targetRange: String(row[3] ?? ''),
      hostsScanned: Number(row[4] ?? 0),
      hostsOnline: Number(row[5] ?? 0),
      newDevices: Number(row[6] ?? 0),
      missingDevices: Number(row[7] ?? 0),
      results: parseJsonSafe<ScannedHostResult[]>(row[8], [])
    }));
  }

  // --- Stage 5 (v0.6.0): Connection Monitor History ---

  recordConnectionHistory(rows: ActiveConnectionRow[], timestamp: string): void {
    if (rows.length === 0) return;

    for (const row of rows) {
      if (row.remotePort === null || row.localPort === null) continue;
      const existing = this.db.exec(
        'SELECT id FROM connection_history WHERE process_name = ? AND remote_address = ? AND remote_port = ? AND protocol = ? LIMIT 1',
        [row.processName, row.remoteAddress, row.remotePort, row.protocol]
      );
      const existingId = existing[0]?.values[0]?.[0];
      if (existingId !== undefined && existingId !== null) {
        this.db.run(
          'UPDATE connection_history SET pid = ?, local_port = ?, last_seen_at = ?, hit_count = hit_count + 1 WHERE id = ?',
          [row.pid, row.localPort, timestamp, Number(existingId)]
        );
      } else {
        this.db.run(
          'INSERT INTO connection_history (process_name, pid, protocol, local_port, remote_address, remote_port, service, first_seen_at, last_seen_at, hit_count) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
          [
            row.processName,
            row.pid,
            row.protocol,
            row.localPort,
            row.remoteAddress,
            row.remotePort,
            row.service || '—',
            timestamp,
            timestamp
          ]
        );
      }
    }

    // Bound connection history to latest 500 entries.
    this.db.run(
      'DELETE FROM connection_history WHERE id NOT IN (SELECT id FROM connection_history ORDER BY last_seen_at DESC, id DESC LIMIT 500)'
    );
    this.flush();
  }

  listConnectionHistory(limit = 200): ConnectionHistoryRecord[] {
    const safeLimit = Math.max(1, Math.min(500, Math.round(limit)));
    const res = this.db.exec(
      `SELECT id, process_name, pid, protocol, local_port, remote_address, remote_port, service, first_seen_at, last_seen_at, hit_count FROM connection_history ORDER BY last_seen_at DESC, id DESC LIMIT ${safeLimit}`
    );
    const rows = res[0]?.values ?? [];
    return rows.map((r) => ({
      id: Number(r[0]),
      processName: String(r[1] ?? ''),
      pid: Number(r[2] ?? 0),
      protocol: (String(r[3]) === 'UDP' ? 'UDP' : 'TCP') as ConnectionProtocol,
      localPort: Number(r[4] ?? 0),
      remoteAddress: String(r[5] ?? ''),
      remotePort: Number(r[6] ?? 0),
      service: String(r[7] ?? '—'),
      firstSeenAt: String(r[8] ?? ''),
      lastSeenAt: String(r[9] ?? ''),
      hitCount: Number(r[10] ?? 1)
    }));
  }

  clearConnectionHistory(): void {
    this.db.run('DELETE FROM connection_history');
    this.flush();
  }

  // --- Stage 6a (v0.7.0): Network Topology Persistence ---

  private sanitizeNodeStatus(raw: unknown): TopologyNodeStatus {
    if (raw === 'online' || raw === 'offline') return raw;
    return 'unknown';
  }

  getTopologyGraph(): TopologyGraphSnapshot {
    const nodeRes = this.db.exec(
      'SELECT id, label, ip, mac, vendor, device_type, subnet_group, vlan, status, is_local, notes, x, y FROM topology_nodes ORDER BY label ASC'
    );
    const nodes: TopologyNodeRecord[] = (nodeRes[0]?.values ?? []).map((r) => ({
      id: String(r[0]),
      label: String(r[1] ?? ''),
      ip: String(r[2] ?? ''),
      mac: String(r[3] ?? ''),
      vendor: String(r[4] ?? ''),
      deviceType: sanitizeDeviceCategory(r[5]),
      subnetGroup: String(r[6] ?? 'Core / Manual'),
      vlan: String(r[7] ?? ''),
      status: this.sanitizeNodeStatus(r[8]),
      isLocal: Number(r[9]) === 1,
      notes: String(r[10] ?? ''),
      x: Number(r[11] ?? 160),
      y: Number(r[12] ?? 160)
    }));

    const edgeRes = this.db.exec(
      'SELECT id, source_id, target_id, label, link_type FROM topology_edges ORDER BY id ASC'
    );
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges: TopologyEdgeRecord[] = (edgeRes[0]?.values ?? [])
      .map((r) => ({
        id: String(r[0]),
        sourceId: String(r[1] ?? ''),
        targetId: String(r[2] ?? ''),
        label: String(r[3] ?? ''),
        linkType: sanitizeLinkType(r[4])
      }))
      .filter((e) => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId));

    return { nodes, edges, updatedAt: new Date().toISOString() };
  }

  replaceTopologyGraph(
    nodes: TopologyNodeRecord[],
    edges: TopologyEdgeRecord[]
  ): TopologyGraphSnapshot {
    this.db.run('DELETE FROM topology_edges');
    this.db.run('DELETE FROM topology_nodes');
    for (const n of nodes) {
      this.db.run(
        'INSERT INTO topology_nodes (id, label, ip, mac, vendor, device_type, subnet_group, vlan, status, is_local, notes, x, y) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          n.id,
          n.label.slice(0, 120),
          n.ip.slice(0, 64),
          n.mac.slice(0, 32),
          n.vendor.slice(0, 120),
          sanitizeDeviceCategory(n.deviceType),
          (n.subnetGroup || inferSubnetGroup(n.ip)).slice(0, 64),
          n.vlan.slice(0, 32),
          this.sanitizeNodeStatus(n.status),
          n.isLocal ? 1 : 0,
          n.notes.slice(0, 500),
          Number.isFinite(n.x) ? Math.round(n.x) : 160,
          Number.isFinite(n.y) ? Math.round(n.y) : 160
        ]
      );
    }
    for (const e of edges) {
      this.db.run(
        'INSERT INTO topology_edges (id, source_id, target_id, label, link_type) VALUES (?, ?, ?, ?, ?)',
        [
          e.id,
          e.sourceId,
          e.targetId,
          e.label.slice(0, 64),
          sanitizeLinkType(e.linkType)
        ]
      );
    }
    this.flush();
    return this.getTopologyGraph();
  }

  upsertTopologyNode(input: UpsertTopologyNodeInput): TopologyNodeRecord {
    const label = (input.label ?? '').trim().slice(0, 120);
    if (!label) throw new Error('Node label is required.');
    const ip = (input.ip ?? '').trim().slice(0, 64);
    const mac = input.mac ? normalizeMac(input.mac) : '';
    const vendor = (input.vendor?.trim() || (mac ? lookupOuiVendor(mac) : '')).slice(0, 120);
    const deviceType = sanitizeDeviceCategory(input.deviceType);
    const subnetGroup = (input.subnetGroup?.trim() || inferSubnetGroup(ip)).slice(0, 64);
    const vlan = (input.vlan ?? '').trim().slice(0, 32);
    const status = this.sanitizeNodeStatus(input.status);
    const isLocal = Boolean(input.isLocal);
    const notes = (input.notes ?? '').trim().slice(0, 500);
    const x = typeof input.x === 'number' && Number.isFinite(input.x) ? Math.round(input.x) : 200;
    const y = typeof input.y === 'number' && Number.isFinite(input.y) ? Math.round(input.y) : 200;

    const id =
      input.id && input.id.trim().length > 0
        ? input.id.trim().slice(0, 80)
        : `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    this.db.run(
      'INSERT INTO topology_nodes (id, label, ip, mac, vendor, device_type, subnet_group, vlan, status, is_local, notes, x, y) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'label=excluded.label, ip=excluded.ip, mac=excluded.mac, vendor=excluded.vendor, ' +
        'device_type=excluded.device_type, subnet_group=excluded.subnet_group, vlan=excluded.vlan, ' +
        'status=excluded.status, is_local=excluded.is_local, notes=excluded.notes, x=excluded.x, y=excluded.y',
      [id, label, ip, mac, vendor, deviceType, subnetGroup, vlan, status, isLocal ? 1 : 0, notes, x, y]
    );
    this.flush();
    return {
      id,
      label,
      ip,
      mac,
      vendor,
      deviceType,
      subnetGroup,
      vlan,
      status,
      isLocal,
      notes,
      x,
      y
    };
  }

  updateTopologyNodePosition(id: string, x: number, y: number): boolean {
    if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    this.db.run('UPDATE topology_nodes SET x = ?, y = ? WHERE id = ?', [
      Math.round(x),
      Math.round(y),
      id
    ]);
    this.flush();
    return true;
  }

  deleteTopologyNode(id: string): boolean {
    if (!id) return false;
    this.db.run('DELETE FROM topology_edges WHERE source_id = ? OR target_id = ?', [id, id]);
    this.db.run('DELETE FROM topology_nodes WHERE id = ?', [id]);
    this.flush();
    return true;
  }

  upsertTopologyEdge(input: UpsertTopologyEdgeInput): TopologyEdgeRecord {
    const sourceId = (input.sourceId ?? '').trim();
    const targetId = (input.targetId ?? '').trim();
    if (!sourceId || !targetId || sourceId === targetId) {
      throw new Error('Link requires two distinct node IDs.');
    }
    const label = (input.label ?? '').trim().slice(0, 64);
    const linkType = sanitizeLinkType(input.linkType);
    const id =
      input.id && input.id.trim().length > 0
        ? input.id.trim().slice(0, 80)
        : `edge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    this.db.run(
      'INSERT INTO topology_edges (id, source_id, target_id, label, link_type) VALUES (?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET source_id=excluded.source_id, target_id=excluded.target_id, label=excluded.label, link_type=excluded.link_type',
      [id, sourceId, targetId, label, linkType]
    );
    this.flush();
    return { id, sourceId, targetId, label, linkType };
  }

  deleteTopologyEdge(id: string): boolean {
    if (!id) return false;
    this.db.run('DELETE FROM topology_edges WHERE id = ?', [id]);
    this.flush();
    return true;
  }

  clearTopologyGraph(): void {
    this.db.run('DELETE FROM topology_edges');
    this.db.run('DELETE FROM topology_nodes');
    this.flush();
  }

  // --- Stage 6b (v0.8.0): API Request History ---

  recordApiHistory(entry: {
    executedAt: string;
    method: HttpMethod;
    url: string;
    requestHeaders: HttpHeaderEntry[];
    requestBodyPreview: string;
    statusCode: number | null;
    totalMs: number;
    bodyBytes: number;
    tlsProtocol: string;
    error: string;
  }): ApiHistoryRecord {
    const safeHeaders = redactSensitiveHeaders(entry.requestHeaders);
    const bodyPreview = entry.requestBodyPreview.slice(0, 1024);
    this.db.run(
      'INSERT INTO api_request_history (executed_at, method, url, request_headers_json, request_body_preview, status_code, total_ms, body_bytes, tls_protocol, error) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        entry.executedAt,
        sanitizeHttpMethod(entry.method),
        entry.url.slice(0, 2048),
        JSON.stringify(safeHeaders),
        bodyPreview,
        entry.statusCode,
        Math.max(0, Math.round(entry.totalMs)),
        Math.max(0, Math.round(entry.bodyBytes)),
        entry.tlsProtocol.slice(0, 32),
        entry.error.slice(0, 500)
      ]
    );
    const idRes = this.db.exec('SELECT last_insert_rowid()');
    const id = Number(idRes[0]?.values[0]?.[0] ?? 0);

    // Keep latest 100 API test history items.
    this.db.run(
      'DELETE FROM api_request_history WHERE id NOT IN (SELECT id FROM api_request_history ORDER BY id DESC LIMIT 100)'
    );
    this.flush();
    return {
      id,
      executedAt: entry.executedAt,
      method: sanitizeHttpMethod(entry.method),
      url: entry.url,
      requestHeaders: safeHeaders,
      requestBodyPreview: bodyPreview,
      statusCode: entry.statusCode,
      totalMs: Math.max(0, Math.round(entry.totalMs)),
      bodyBytes: Math.max(0, Math.round(entry.bodyBytes)),
      tlsProtocol: entry.tlsProtocol,
      error: entry.error
    };
  }

  listApiHistory(limit = 100): ApiHistoryRecord[] {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const res = this.db.exec(
      `SELECT id, executed_at, method, url, request_headers_json, request_body_preview, status_code, total_ms, body_bytes, tls_protocol, error FROM api_request_history ORDER BY id DESC LIMIT ${safeLimit}`
    );
    const rows = res[0]?.values ?? [];
    return rows.map((r) => ({
      id: Number(r[0]),
      executedAt: String(r[1] ?? ''),
      method: sanitizeHttpMethod(r[2]),
      url: String(r[3] ?? ''),
      requestHeaders: parseJsonSafe<HttpHeaderEntry[]>(r[4], []),
      requestBodyPreview: String(r[5] ?? ''),
      statusCode: r[6] === null || r[6] === undefined ? null : Number(r[6]),
      totalMs: Number(r[7] ?? 0),
      bodyBytes: Number(r[8] ?? 0),
      tlsProtocol: String(r[9] ?? ''),
      error: String(r[10] ?? '')
    }));
  }

  clearApiHistory(): void {
    this.db.run('DELETE FROM api_request_history');
    this.flush();
  }

  // --- Stage 6c (v0.9.0): Unified Security Event Log ---

  private sanitizeSecurityStatus(raw: unknown): SecurityEventStatus {
    if (typeof raw === 'string' && VALID_SECURITY_STATUSES.includes(raw as SecurityEventStatus)) {
      return raw as SecurityEventStatus;
    }
    return 'open';
  }

  upsertSecurityFindings(
    drafts: SecurityFindingDraft[],
    timestamp: string
  ): { newCount: number; events: SecurityEventRecord[] } {
    let newCount = 0;
    for (const draft of drafts) {
      const existing = this.db.exec(
        'SELECT id, status FROM security_events WHERE fingerprint = ? LIMIT 1',
        [draft.fingerprint]
      );
      const row = existing[0]?.values[0];
      if (row) {
        const id = Number(row[0]);
        this.db.run(
          'UPDATE security_events SET last_seen_at = ?, severity = ?, title = ?, description = ?, recommendation = ?, evidence_json = ?, occurrence_count = occurrence_count + 1 WHERE id = ?',
          [
            timestamp,
            draft.severity,
            draft.title.slice(0, 200),
            draft.description.slice(0, 600),
            draft.recommendation.slice(0, 400),
            JSON.stringify(draft.evidence ?? {}),
            id
          ]
        );
      } else {
        newCount += 1;
        this.db.run(
          'INSERT INTO security_events (fingerprint, created_at, last_seen_at, severity, category, source_module, title, description, recommendation, affected_entity, evidence_json, status, occurrence_count) ' +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)",
          [
            draft.fingerprint.slice(0, 180),
            timestamp,
            timestamp,
            draft.severity,
            draft.category,
            draft.sourceModule.slice(0, 80),
            draft.title.slice(0, 200),
            draft.description.slice(0, 600),
            draft.recommendation.slice(0, 400),
            draft.affectedEntity.slice(0, 160),
            JSON.stringify(draft.evidence ?? {})
          ]
        );
      }
    }

    // Keep latest 300 security events to bound database size.
    this.db.run(
      'DELETE FROM security_events WHERE id NOT IN (SELECT id FROM security_events ORDER BY last_seen_at DESC, id DESC LIMIT 300)'
    );
    this.flush();
    return { newCount, events: this.listSecurityEvents(200) };
  }

  listSecurityEvents(limit = 200): SecurityEventRecord[] {
    const safeLimit = Math.max(1, Math.min(300, Math.round(limit)));
    const res = this.db.exec(
      `SELECT id, fingerprint, created_at, last_seen_at, severity, category, source_module, title, description, recommendation, affected_entity, evidence_json, status, occurrence_count FROM security_events ORDER BY last_seen_at DESC, id DESC LIMIT ${safeLimit}`
    );
    const rows = res[0]?.values ?? [];
    const sevRank: Record<string, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
      info: 4
    };
    const items: SecurityEventRecord[] = rows.map((r) => ({
      id: Number(r[0]),
      fingerprint: String(r[1] ?? ''),
      createdAt: String(r[2] ?? ''),
      lastSeenAt: String(r[3] ?? ''),
      severity: String(r[4] ?? 'info') as SecuritySeverity,
      category: String(r[5] ?? 'system') as SecurityCategory,
      sourceModule: String(r[6] ?? ''),
      title: String(r[7] ?? ''),
      description: String(r[8] ?? ''),
      recommendation: String(r[9] ?? ''),
      affectedEntity: String(r[10] ?? ''),
      evidence: parseJsonSafe<Record<string, unknown>>(r[11], {}),
      status: this.sanitizeSecurityStatus(r[12]),
      occurrenceCount: Number(r[13] ?? 1)
    }));

    items.sort((a, b) => {
      if ((a.status === 'open') !== (b.status === 'open')) {
        return a.status === 'open' ? -1 : 1;
      }
      return (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9) || b.id - a.id;
    });
    return items;
  }

  setSecurityEventStatus(id: number, status: SecurityEventStatus): boolean {
    if (!Number.isInteger(id) || id <= 0) return false;
    const safeStatus = this.sanitizeSecurityStatus(status);
    this.db.run('UPDATE security_events SET status = ? WHERE id = ?', [safeStatus, id]);
    this.flush();
    return true;
  }

  clearSecurityEvents(onlyResolved = false): void {
    if (onlyResolved) {
      this.db.run("DELETE FROM security_events WHERE status = 'resolved'");
    } else {
      this.db.run('DELETE FROM security_events');
    }
    this.flush();
  }

  // --- v1.2.0: Extensible Network Knowledge Base ---

  private getFavoriteKnowledgeIds(): Set<string> {
    const res = this.db.exec('SELECT entry_id FROM knowledge_favorites');
    const set = new Set<string>();
    for (const row of res[0]?.values ?? []) {
      if (row[0]) set.add(String(row[0]));
    }
    return set;
  }

  listKnowledgeEntries(): KnowledgeEntryRecord[] {
    const favs = this.getFavoriteKnowledgeIds();
    const builtIns: KnowledgeEntryRecord[] = BUILTIN_KNOWLEDGE_ENTRIES.map((item) => ({
      ...item,
      isFavorite: favs.has(item.id)
    }));

    const res = this.db.exec(
      'SELECT id, domain, category, shell, risk_level, title_en, title_ru, summary_en, summary_ru, where_en, where_ru, how_en, how_ru, command_template, params_json, tags_json, updated_at ' +
        'FROM knowledge_entries ORDER BY updated_at DESC'
    );
    const custom: KnowledgeEntryRecord[] = (res[0]?.values ?? []).map((r) => {
      const id = String(r[0]);
      return {
        id,
        domain: sanitizeKnowledgeDomain(r[1]),
        category: sanitizeKnowledgeCategory(r[2]),
        shell: sanitizeKnowledgeShell(r[3]),
        riskLevel: sanitizeKnowledgeRisk(r[4]),
        titleEn: String(r[5] ?? ''),
        titleRu: String(r[6] ?? ''),
        summaryEn: String(r[7] ?? ''),
        summaryRu: String(r[8] ?? ''),
        whereDataComesFromEn: String(r[9] ?? ''),
        whereDataComesFromRu: String(r[10] ?? ''),
        howToReadEn: String(r[11] ?? ''),
        howToReadRu: String(r[12] ?? ''),
        commandTemplate: String(r[13] ?? ''),
        params: parseJsonSafe<KnowledgeParamDef[]>(r[14], []),
        tags: parseJsonSafe<string[]>(r[15], []),
        isBuiltIn: false,
        isFavorite: favs.has(id),
        updatedAt: String(r[16] ?? '')
      };
    });

    return [...custom, ...builtIns];
  }

  upsertKnowledgeEntry(input: UpsertKnowledgeEntryInput): KnowledgeEntryRecord {
    const titleEn = (input.titleEn ?? '').trim().slice(0, 140);
    const titleRu = (input.titleRu?.trim() || titleEn).slice(0, 140);
    const commandTemplate = (input.commandTemplate ?? '').trim().slice(0, 1000);
    if (!titleEn || !commandTemplate) {
      throw new Error('Title and command template are required.');
    }

    const domain = sanitizeKnowledgeDomain(input.domain);
    const category = sanitizeKnowledgeCategory(input.category);
    const shell = sanitizeKnowledgeShell(input.shell);
    const riskLevel = sanitizeKnowledgeRisk(input.riskLevel);
    const summaryEn = (input.summaryEn ?? '').trim().slice(0, 500);
    const summaryRu = (input.summaryRu?.trim() || summaryEn).slice(0, 500);
    const whereEn = (input.whereDataComesFromEn ?? '').trim().slice(0, 300);
    const whereRu = (input.whereDataComesFromRu?.trim() || whereEn).slice(0, 300);
    const howEn = (input.howToReadEn ?? '').trim().slice(0, 400);
    const howRu = (input.howToReadRu?.trim() || howEn).slice(0, 400);

    // Auto-derive parameter definitions from `<key>` tokens if not explicitly supplied.
    const params: KnowledgeParamDef[] =
      input.params && input.params.length > 0
        ? input.params
        : extractTemplateParamKeys(commandTemplate).map((k) => ({
            key: k,
            labelEn: k,
            labelRu: k,
            defaultValue: ''
          }));

    const tags = (input.tags ?? [])
      .map((t) => t.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 12);

    const id =
      input.id && input.id.trim().startsWith('custom-')
        ? input.id.trim().slice(0, 80)
        : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    this.db.run(
      'INSERT INTO knowledge_entries (id, domain, category, shell, risk_level, title_en, title_ru, summary_en, summary_ru, where_en, where_ru, how_en, how_ru, command_template, params_json, tags_json, updated_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'domain=excluded.domain, category=excluded.category, shell=excluded.shell, risk_level=excluded.risk_level, ' +
        'title_en=excluded.title_en, title_ru=excluded.title_ru, summary_en=excluded.summary_en, summary_ru=excluded.summary_ru, ' +
        'where_en=excluded.where_en, where_ru=excluded.where_ru, how_en=excluded.how_en, how_ru=excluded.how_ru, ' +
        'command_template=excluded.command_template, params_json=excluded.params_json, tags_json=excluded.tags_json, updated_at=excluded.updated_at',
      [
        id,
        domain,
        category,
        shell,
        riskLevel,
        titleEn,
        titleRu,
        summaryEn,
        summaryRu,
        whereEn,
        whereRu,
        howEn,
        howRu,
        commandTemplate,
        JSON.stringify(params),
        JSON.stringify(tags),
        now
      ]
    );

    if (input.isFavorite !== undefined) {
      if (input.isFavorite) {
        this.db.run('INSERT OR IGNORE INTO knowledge_favorites (entry_id) VALUES (?)', [id]);
      } else {
        this.db.run('DELETE FROM knowledge_favorites WHERE entry_id = ?', [id]);
      }
    }

    this.flush();
    return {
      id,
      domain,
      category,
      shell,
      riskLevel,
      titleEn,
      titleRu,
      summaryEn,
      summaryRu,
      whereDataComesFromEn: whereEn,
      whereDataComesFromRu: whereRu,
      howToReadEn: howEn,
      howToReadRu: howRu,
      commandTemplate,
      params,
      tags,
      isBuiltIn: false,
      isFavorite: this.getFavoriteKnowledgeIds().has(id),
      updatedAt: now
    };
  }

  deleteKnowledgeEntry(id: string): boolean {
    if (!id || !id.startsWith('custom-')) return false;
    this.db.run('DELETE FROM knowledge_entries WHERE id = ?', [id]);
    this.db.run('DELETE FROM knowledge_favorites WHERE entry_id = ?', [id]);
    this.flush();
    return true;
  }

  toggleKnowledgeFavorite(id: string): boolean {
    if (!id || !id.trim()) return false;
    const cleanId = id.trim();
    const existing = this.db.exec('SELECT 1 FROM knowledge_favorites WHERE entry_id = ? LIMIT 1', [
      cleanId
    ]);
    const isFav = Boolean(existing[0]?.values?.[0]);
    if (isFav) {
      this.db.run('DELETE FROM knowledge_favorites WHERE entry_id = ?', [cleanId]);
      this.flush();
      return false;
    }
    this.db.run('INSERT OR IGNORE INTO knowledge_favorites (entry_id) VALUES (?)', [cleanId]);
    this.flush();
    return true;
  }

  // --- v1.3.0: Integrated PowerShell Console History ---

  recordConsoleRun(entry: {
    id: string;
    command: string;
    shell: ConsoleShellType;
    cwd: string;
    elevated: boolean;
    exitCode: number | null;
    durationMs: number;
    status: ConsoleRunStatus;
    sourceTitle?: string;
    knowledgeId?: string;
    outputSnippet?: string;
    createdAt?: string;
  }): ConsoleHistoryRecord {
    const record: ConsoleHistoryRecord = {
      id: entry.id.slice(0, 80),
      command: entry.command.slice(0, 8000),
      shell: sanitizeConsoleShell(entry.shell),
      cwd: (entry.cwd ?? '').slice(0, 400),
      elevated: Boolean(entry.elevated),
      exitCode: entry.exitCode,
      durationMs: Math.max(0, Math.round(entry.durationMs)),
      status: entry.status,
      sourceTitle: (entry.sourceTitle ?? '').slice(0, 160),
      knowledgeId: (entry.knowledgeId ?? '').slice(0, 80),
      outputSnippet: (entry.outputSnippet ?? '').slice(0, 1500),
      createdAt: entry.createdAt ?? new Date().toISOString()
    };

    this.db.run(
      'INSERT OR REPLACE INTO console_history (id, command, shell, cwd, elevated, exit_code, duration_ms, status, source_title, knowledge_id, output_snippet, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        record.id,
        record.command,
        record.shell,
        record.cwd,
        record.elevated ? 1 : 0,
        record.exitCode,
        record.durationMs,
        record.status,
        record.sourceTitle,
        record.knowledgeId,
        record.outputSnippet,
        record.createdAt
      ]
    );

    // Keep latest 200 console runs.
    this.db.run(
      'DELETE FROM console_history WHERE id NOT IN (SELECT id FROM console_history ORDER BY created_at DESC LIMIT 200)'
    );
    this.flush();
    return record;
  }

  listConsoleHistory(limit = 100): ConsoleHistoryRecord[] {
    const safeLimit = Math.max(1, Math.min(200, Math.round(limit)));
    const res = this.db.exec(
      `SELECT id, command, shell, cwd, elevated, exit_code, duration_ms, status, source_title, knowledge_id, output_snippet, created_at FROM console_history ORDER BY created_at DESC LIMIT ${safeLimit}`
    );
    const rows = res[0]?.values ?? [];
    const validStatuses: ConsoleRunStatus[] = [
      'completed',
      'error',
      'cancelled',
      'timeout',
      'elevated-external'
    ];
    return rows.map((r) => {
      const rawStatus = String(r[7] ?? 'completed');
      const status: ConsoleRunStatus = validStatuses.includes(rawStatus as ConsoleRunStatus)
        ? (rawStatus as ConsoleRunStatus)
        : 'completed';
      return {
        id: String(r[0] ?? ''),
        command: String(r[1] ?? ''),
        shell: sanitizeConsoleShell(r[2]),
        cwd: String(r[3] ?? ''),
        elevated: Number(r[4] ?? 0) === 1,
        exitCode: r[5] === null || r[5] === undefined ? null : Number(r[5]),
        durationMs: Number(r[6] ?? 0),
        status,
        sourceTitle: String(r[8] ?? ''),
        knowledgeId: String(r[9] ?? ''),
        outputSnippet: String(r[10] ?? ''),
        createdAt: String(r[11] ?? '')
      };
    });
  }

  clearConsoleHistory(): void {
    this.db.run('DELETE FROM console_history');
    this.flush();
  }

  // --- v1.4.0: Windows Admin & Network Tools Hub ---

  getFavoriteWindowsToolIds(): Set<string> {
    const res = this.db.exec('SELECT tool_id FROM windows_tools_favorites');
    const set = new Set<string>();
    for (const row of res[0]?.values ?? []) {
      if (row[0]) set.add(String(row[0]));
    }
    return set;
  }

  toggleWindowsToolFavorite(id: string): boolean {
    if (!id || !id.trim()) return false;
    const cleanId = id.trim().slice(0, 80);
    const existing = this.db.exec(
      'SELECT 1 FROM windows_tools_favorites WHERE tool_id = ? LIMIT 1',
      [cleanId]
    );
    if (existing[0]?.values?.[0]) {
      this.db.run('DELETE FROM windows_tools_favorites WHERE tool_id = ?', [cleanId]);
      this.flush();
      return false;
    }
    this.db.run('INSERT OR IGNORE INTO windows_tools_favorites (tool_id) VALUES (?)', [cleanId]);
    this.flush();
    return true;
  }

  getWindowsToolUsageMap(): Map<string, { launchCount: number; lastLaunchedAt: string | null }> {
    const res = this.db.exec('SELECT tool_id, launch_count, last_launched_at FROM windows_tools_usage');
    const map = new Map<string, { launchCount: number; lastLaunchedAt: string | null }>();
    for (const row of res[0]?.values ?? []) {
      map.set(String(row[0]), {
        launchCount: Number(row[1] ?? 0),
        lastLaunchedAt: row[2] ? String(row[2]) : null
      });
    }
    return map;
  }

  recordWindowsToolLaunch(toolId: string): void {
    if (!toolId || !toolId.trim()) return;
    const cleanId = toolId.trim().slice(0, 80);
    const now = new Date().toISOString();
    this.db.run(
      'INSERT INTO windows_tools_usage (tool_id, launch_count, last_launched_at) VALUES (?, 1, ?) ' +
        'ON CONFLICT(tool_id) DO UPDATE SET launch_count = launch_count + 1, last_launched_at = excluded.last_launched_at',
      [cleanId, now]
    );
    this.flush();
  }

  listCustomWindowsTools(): CustomWindowsToolRecord[] {
    const res = this.db.exec(
      'SELECT id, category, title_en, title_ru, summary_en, summary_ru, target_path, args, recommended_admin, tags_json, updated_at FROM windows_tools_custom ORDER BY updated_at DESC'
    );
    return (res[0]?.values ?? []).map((r) => ({
      id: String(r[0]),
      category: sanitizeWindowsToolCategory(r[1]),
      titleEn: String(r[2] ?? ''),
      titleRu: String(r[3] ?? r[2] ?? ''),
      summaryEn: String(r[4] ?? ''),
      summaryRu: String(r[5] ?? r[4] ?? ''),
      targetPath: String(r[6] ?? ''),
      args: String(r[7] ?? ''),
      recommendedAdmin: Number(r[8] ?? 0) === 1,
      tags: parseJsonSafe<string[]>(r[9], []),
      updatedAt: String(r[10] ?? '')
    }));
  }

  upsertCustomWindowsTool(input: UpsertCustomWindowsToolInput): CustomWindowsToolRecord {
    const titleEn = (input.titleEn ?? '').trim().slice(0, 120);
    const titleRu = (input.titleRu?.trim() || titleEn).slice(0, 120);
    const targetPath = (input.targetPath ?? '').trim().slice(0, 500);
    if (!titleEn || !targetPath) {
      throw new Error('Title and target path are required.');
    }

    const category = sanitizeWindowsToolCategory(input.category ?? 'custom');
    const summaryEn = (input.summaryEn ?? '').trim().slice(0, 400);
    const summaryRu = (input.summaryRu?.trim() || summaryEn).slice(0, 400);
    const args = (input.args ?? '').trim().slice(0, 400);
    const recommendedAdmin = Boolean(input.recommendedAdmin);
    const tags = (input.tags ?? [])
      .map((t) => t.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 10);

    const id =
      input.id && input.id.trim().startsWith('custom-tool-')
        ? input.id.trim().slice(0, 80)
        : `custom-tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    this.db.run(
      'INSERT INTO windows_tools_custom (id, category, title_en, title_ru, summary_en, summary_ru, target_path, args, recommended_admin, tags_json, updated_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'category=excluded.category, title_en=excluded.title_en, title_ru=excluded.title_ru, ' +
        'summary_en=excluded.summary_en, summary_ru=excluded.summary_ru, target_path=excluded.target_path, ' +
        'args=excluded.args, recommended_admin=excluded.recommended_admin, tags_json=excluded.tags_json, updated_at=excluded.updated_at',
      [
        id,
        category,
        titleEn,
        titleRu,
        summaryEn,
        summaryRu,
        targetPath,
        args,
        recommendedAdmin ? 1 : 0,
        JSON.stringify(tags),
        now
      ]
    );

    if (input.isFavorite !== undefined) {
      if (input.isFavorite) {
        this.db.run('INSERT OR IGNORE INTO windows_tools_favorites (tool_id) VALUES (?)', [id]);
      } else {
        this.db.run('DELETE FROM windows_tools_favorites WHERE tool_id = ?', [id]);
      }
    }

    this.flush();
    return {
      id,
      category,
      titleEn,
      titleRu,
      summaryEn,
      summaryRu,
      targetPath,
      args,
      recommendedAdmin,
      tags,
      updatedAt: now
    };
  }

  deleteCustomWindowsTool(id: string): boolean {
    if (!id || !id.startsWith('custom-tool-')) return false;
    this.db.run('DELETE FROM windows_tools_custom WHERE id = ?', [id]);
    this.db.run('DELETE FROM windows_tools_favorites WHERE tool_id = ?', [id]);
    this.db.run('DELETE FROM windows_tools_usage WHERE tool_id = ?', [id]);
    this.flush();
    return true;
  }

  getAiMentorSettingsRaw(): {
    provider: string;
    model: string;
    apiKeyEnc: string;
    apiKeyEncrypted: boolean;
    customInstructions: string;
    updatedAt: string | null;
  } {
    const res = this.db.exec(
      'SELECT provider, model, api_key_enc, api_key_encrypted, custom_instructions, updated_at FROM ai_mentor_settings WHERE id = 1'
    );
    const row = res[0]?.values[0];
    if (!row) {
      return {
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        apiKeyEnc: '',
        apiKeyEncrypted: false,
        customInstructions: '',
        updatedAt: null
      };
    }
    return {
      provider: String(row[0] ?? 'gemini'),
      model: String(row[1] ?? 'gemini-3.5-flash-lite'),
      apiKeyEnc: String(row[2] ?? ''),
      apiKeyEncrypted: Number(row[3] ?? 0) === 1,
      customInstructions: String(row[4] ?? ''),
      updatedAt: row[5] === null || row[5] === undefined ? null : String(row[5])
    };
  }

  saveAiMentorSettingsRaw(input: {
    provider: string;
    model: string;
    apiKeyEnc: string;
    apiKeyEncrypted: boolean;
    customInstructions: string;
  }): void {
    const now = new Date().toISOString();
    this.db.run(
      'INSERT INTO ai_mentor_settings (id, provider, model, api_key_enc, api_key_encrypted, custom_instructions, updated_at) ' +
        'VALUES (1, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'provider=excluded.provider, model=excluded.model, api_key_enc=excluded.api_key_enc, ' +
        'api_key_encrypted=excluded.api_key_encrypted, custom_instructions=excluded.custom_instructions, updated_at=excluded.updated_at',
      [
        input.provider,
        input.model,
        input.apiKeyEnc,
        input.apiKeyEncrypted ? 1 : 0,
        input.customInstructions.slice(0, 2000),
        now
      ]
    );
    this.flush();
  }

  // --- v1.7.0: AI Mentor Wiki & Chat History ---

  listMentorWikiEntries(): MentorWikiEntry[] {
    const favRows = this.db.exec('SELECT entry_id FROM mentor_wiki_favorites')[0]?.values ?? [];
    const favSet = new Set(favRows.map((r) => String(r[0])));

    const customRows =
      this.db.exec(
        'SELECT id, category, title, summary, content_markdown, confused_with, tags_json, source_type, image_ref, created_at, updated_at ' +
          'FROM mentor_wiki_entries ORDER BY updated_at DESC'
      )[0]?.values ?? [];

    const customEntries: MentorWikiEntry[] = customRows.map((row) => {
      const imageRef = String(row[8] ?? '');
      return {
        id: String(row[0]),
        category: sanitizeMentorWikiCategory(row[1]),
        title: String(row[2]),
        summary: String(row[3] ?? ''),
        contentMarkdown: String(row[4] ?? ''),
        confusedWith: String(row[5] ?? ''),
        tags: parseJsonSafe<string[]>(row[6], []),
        sourceType: row[7] === 'manual' ? 'manual' : 'chat',
        imageDataUrl: imageRef || undefined,
        isFavorite: favSet.has(String(row[0])),
        createdAt: String(row[9]),
        updatedAt: String(row[10])
      };
    });

    const builtinEntries: MentorWikiEntry[] = BUILTIN_MENTOR_WIKI_ENTRIES.map((item) => ({
      ...item,
      isFavorite: favSet.has(item.id)
    }));

    return [...customEntries, ...builtinEntries];
  }

  getMentorKnownTopicTitles(limit = 25): string[] {
    const customRows =
      this.db.exec(
        'SELECT title FROM mentor_wiki_entries ORDER BY updated_at DESC LIMIT ?',
        [limit]
      )[0]?.values ?? [];
    const titles: string[] = [];
    const seen = new Set<string>();
    for (const row of customRows) {
      const title = String(row[0] ?? '').trim();
      if (title && !seen.has(title.toLowerCase())) {
        seen.add(title.toLowerCase());
        titles.push(title);
      }
    }
    return titles;
  }

  upsertMentorWikiEntry(input: UpsertMentorWikiInput): MentorWikiEntry {
    const title = input.title.trim().slice(0, 140);
    const contentMarkdown = input.contentMarkdown.trim().slice(0, 24_000);
    if (!title || !contentMarkdown) {
      throw new Error('Wiki title and content are required.');
    }
    const category = sanitizeMentorWikiCategory(input.category);
    const summary = (input.summary ?? '').trim().slice(0, 280);
    const confusedWith = (input.confusedWith ?? '').trim().slice(0, 280);
    const tags = (input.tags ?? [])
      .map((t) => t.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 12);
    const sourceType = input.sourceType === 'manual' ? 'manual' : 'chat';
    const imageRef = (input.imageDataUrl ?? '').trim();
    const now = new Date().toISOString();
    const id =
      input.id && input.id.trim().startsWith('user-wiki-')
        ? input.id.trim().slice(0, 80)
        : `user-wiki-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    this.db.run(
      'INSERT INTO mentor_wiki_entries (id, category, title, summary, content_markdown, confused_with, tags_json, source_type, image_ref, created_at, updated_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'category=excluded.category, title=excluded.title, summary=excluded.summary, ' +
        'content_markdown=excluded.content_markdown, confused_with=excluded.confused_with, ' +
        'tags_json=excluded.tags_json, ' +
        "image_ref=CASE WHEN excluded.image_ref != '' THEN excluded.image_ref ELSE mentor_wiki_entries.image_ref END, " +
        'updated_at=excluded.updated_at',
      [
        id,
        category,
        title,
        summary,
        contentMarkdown,
        confusedWith,
        JSON.stringify(tags),
        sourceType,
        imageRef,
        now,
        now
      ]
    );

    if (input.isFavorite) {
      this.db.run('INSERT OR IGNORE INTO mentor_wiki_favorites (entry_id) VALUES (?)', [id]);
    }
    this.flush();

    return {
      id,
      category,
      title,
      summary,
      contentMarkdown,
      confusedWith,
      tags,
      sourceType,
      imageDataUrl: imageRef || undefined,
      isFavorite: Boolean(input.isFavorite),
      createdAt: now,
      updatedAt: now
    };
  }

  deleteMentorWikiEntry(id: string): boolean {
    if (!id || !id.startsWith('user-wiki-')) return false;
    this.db.run('DELETE FROM mentor_wiki_entries WHERE id = ?', [id]);
    this.db.run('DELETE FROM mentor_wiki_favorites WHERE entry_id = ?', [id]);
    this.flush();
    return true;
  }

  toggleMentorWikiFavorite(entryId: string): boolean {
    const existing = this.db.exec(
      'SELECT 1 FROM mentor_wiki_favorites WHERE entry_id = ?',
      [entryId]
    )[0]?.values;
    if (existing && existing.length > 0) {
      this.db.run('DELETE FROM mentor_wiki_favorites WHERE entry_id = ?', [entryId]);
      this.flush();
      return false;
    }
    this.db.run('INSERT OR IGNORE INTO mentor_wiki_favorites (entry_id) VALUES (?)', [entryId]);
    this.flush();
    return true;
  }

  listMentorChatSessions(limit = 100): MentorChatSessionSummary[] {
    const rows =
      this.db.exec(
        'SELECT id, title, active_page, model, total_tokens, message_count, has_images, created_at, updated_at ' +
          'FROM mentor_chat_sessions ORDER BY updated_at DESC LIMIT ?',
        [limit]
      )[0]?.values ?? [];
    return rows.map((row) => ({
      id: String(row[0]),
      title: String(row[1]),
      activePage: String(row[2] ?? ''),
      model: String(row[3] ?? ''),
      totalTokens: Number(row[4] ?? 0),
      messageCount: Number(row[5] ?? 0),
      hasImages: Number(row[6] ?? 0) === 1,
      createdAt: String(row[7]),
      updatedAt: String(row[8])
    }));
  }

  getMentorChatSession(id: string): MentorChatSessionRecord | null {
    const rows =
      this.db.exec(
        'SELECT id, title, active_page, model, total_tokens, message_count, has_images, messages_json, created_at, updated_at ' +
          'FROM mentor_chat_sessions WHERE id = ?',
        [id]
      )[0]?.values ?? [];
    const row = rows[0];
    if (!row) return null;
    return {
      id: String(row[0]),
      title: String(row[1]),
      activePage: String(row[2] ?? ''),
      model: String(row[3] ?? ''),
      totalTokens: Number(row[4] ?? 0),
      messageCount: Number(row[5] ?? 0),
      hasImages: Number(row[6] ?? 0) === 1,
      messages: parseJsonSafe<AiChatMessage[]>(row[7], []),
      createdAt: String(row[8]),
      updatedAt: String(row[9])
    };
  }

  listAllMentorChatSessionsFull(limit = 200): MentorChatSessionRecord[] {
    const rows =
      this.db.exec(
        'SELECT id, title, active_page, model, total_tokens, message_count, has_images, messages_json, created_at, updated_at ' +
          'FROM mentor_chat_sessions ORDER BY updated_at DESC LIMIT ?',
        [limit]
      )[0]?.values ?? [];
    return rows.map((row) => ({
      id: String(row[0]),
      title: String(row[1]),
      activePage: String(row[2] ?? ''),
      model: String(row[3] ?? ''),
      totalTokens: Number(row[4] ?? 0),
      messageCount: Number(row[5] ?? 0),
      hasImages: Number(row[6] ?? 0) === 1,
      messages: parseJsonSafe<AiChatMessage[]>(row[7], []),
      createdAt: String(row[8]),
      updatedAt: String(row[9])
    }));
  }

  saveMentorChatSession(input: SaveMentorSessionInput): MentorChatSessionSummary {
    const id = input.id.trim().slice(0, 80);
    if (!id) throw new Error('Session ID is required.');
    const title = (input.title || 'AI Mentor Chat').trim().slice(0, 120);
    const activePage = (input.activePage || '').trim().slice(0, 60);
    const model = (input.model || '').trim().slice(0, 100);
    const totalTokens = Math.max(0, Math.round(Number(input.totalTokens ?? 0)));
    const cleanMessages = (input.messages ?? []).slice(-40);
    const messageCount = cleanMessages.length;
    const hasImages = cleanMessages.some((m) => Boolean(m.imageDataUrl));
    const now = new Date().toISOString();

    this.db.run(
      'INSERT INTO mentor_chat_sessions (id, title, active_page, model, total_tokens, message_count, has_images, messages_json, created_at, updated_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET ' +
        'title=excluded.title, active_page=excluded.active_page, model=excluded.model, ' +
        'total_tokens=excluded.total_tokens, message_count=excluded.message_count, ' +
        'has_images=excluded.has_images, messages_json=excluded.messages_json, updated_at=excluded.updated_at',
      [
        id,
        title,
        activePage,
        model,
        totalTokens,
        messageCount,
        hasImages ? 1 : 0,
        JSON.stringify(cleanMessages),
        now,
        now
      ]
    );
    this.flush();
    return {
      id,
      title,
      activePage,
      model,
      totalTokens,
      messageCount,
      hasImages,
      createdAt: now,
      updatedAt: now
    };
  }

  deleteMentorChatSession(id: string): boolean {
    if (!id) return false;
    this.db.run('DELETE FROM mentor_chat_sessions WHERE id = ?', [id]);
    this.flush();
    return true;
  }

  // --- Stage H2: Learning Track Personal Notes & Voluntary Progress ---

  listLearningTrackStates(): LearningTopicUserState[] {
    const result = this.db.exec(
      'SELECT topic_id, note_text, explored, updated_at FROM learning_track_notes ORDER BY updated_at DESC'
    );
    if (!result.length) return [];
    return result[0].values.map((row) => ({
      topicId: String(row[0] ?? ''),
      noteText: String(row[1] ?? ''),
      explored: Number(row[2] ?? 0) === 1,
      updatedAt: String(row[3] ?? '')
    }));
  }

  saveLearningTrackState(input: SaveLearningTopicStateInput): LearningTopicUserState {
    const topicId = (input.topicId ?? '').trim().slice(0, 80);
    if (!topicId) {
      throw new Error('Learning topic ID is required.');
    }
    const existingRes = this.db.exec(
      'SELECT note_text, explored FROM learning_track_notes WHERE topic_id = ?',
      [topicId]
    );
    const prevNote = existingRes.length && existingRes[0].values.length
      ? String(existingRes[0].values[0][0] ?? '')
      : '';
    const prevExplored = existingRes.length && existingRes[0].values.length
      ? Number(existingRes[0].values[0][1] ?? 0) === 1
      : false;

    const noteText =
      typeof input.noteText === 'string' ? input.noteText.slice(0, 8000) : prevNote;
    const explored = typeof input.explored === 'boolean' ? input.explored : prevExplored;
    const now = new Date().toISOString();

    this.db.run(
      'INSERT INTO learning_track_notes (topic_id, note_text, explored, updated_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(topic_id) DO UPDATE SET note_text=excluded.note_text, explored=excluded.explored, updated_at=excluded.updated_at',
      [topicId, noteText, explored ? 1 : 0, now]
    );
    this.flush();
    return { topicId, noteText, explored, updatedAt: now };
  }

  close(): void {
    this.db.close();
  }
}
