import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { BUILTIN_KNOWLEDGE_ENTRIES } from '../src/shared/knowledgeSeed';
import {
  VALID_KNOWLEDGE_CATEGORIES,
  extractTemplateParamKeys,
  filterKnowledgeEntries,
  parseKnowledgeImportText,
  renderCommandTemplate,
  serializeKnowledgeExport
} from '../src/shared/knowledgeUtils';

describe('Network Knowledge Base seed, utilities & SQLite persistence (v1.2.0)', () => {
  it('provides 44 curated bilingual EN/RU commands covering all 8 networking categories', () => {
    expect(BUILTIN_KNOWLEDGE_ENTRIES.length).toBe(44);
    const ids = new Set(BUILTIN_KNOWLEDGE_ENTRIES.map((e) => e.id));
    expect(ids.size).toBe(44);

    const coveredCategories = new Set(BUILTIN_KNOWLEDGE_ENTRIES.map((e) => e.category));
    for (const cat of VALID_KNOWLEDGE_CATEGORIES) {
      expect(coveredCategories.has(cat)).toBe(true);
    }

    for (const entry of BUILTIN_KNOWLEDGE_ENTRIES) {
      expect(entry.titleEn.trim().length).toBeGreaterThan(3);
      expect(entry.titleRu.trim().length).toBeGreaterThan(3);
      expect(entry.summaryEn.trim().length).toBeGreaterThan(5);
      expect(entry.summaryRu.trim().length).toBeGreaterThan(5);
      expect(entry.whereDataComesFromEn.trim().length).toBeGreaterThan(5);
      expect(entry.whereDataComesFromRu.trim().length).toBeGreaterThan(5);
      expect(entry.commandTemplate.trim().length).toBeGreaterThan(3);
    }
  });

  it('extracts template placeholders and renders parameterized commands accurately', () => {
    const template = 'Test-NetConnection -ComputerName <host> -Port <port>';
    expect(extractTemplateParamKeys(template)).toEqual(['host', 'port']);

    const params = [
      { key: 'host', labelEn: 'Host', labelRu: 'Хост', defaultValue: '1.1.1.1' },
      { key: 'port', labelEn: 'Port', labelRu: 'Порт', defaultValue: '443' }
    ];

    expect(renderCommandTemplate(template, {}, params)).toBe(
      'Test-NetConnection -ComputerName 1.1.1.1 -Port 443'
    );
    expect(renderCommandTemplate(template, { host: '192.168.0.1', port: '22' }, params)).toBe(
      'Test-NetConnection -ComputerName 192.168.0.1 -Port 22'
    );
  });

  it('filters entries cleanly and round-trips sinetx/knowledge-base v1 JSON export/import', () => {
    const dnsFix = filterKnowledgeEntries([...BUILTIN_KNOWLEDGE_ENTRIES], {
      category: 'dns',
      riskLevel: 'fix'
    });
    expect(dnsFix).toHaveLength(1);
    expect(dnsFix[0].id).toBe('kb-dns-flush');

    const ruSearch = filterKnowledgeEntries([...BUILTIN_KNOWLEDGE_ENTRIES], {
      query: 'брандмауэр'
    });
    expect(ruSearch.length).toBeGreaterThanOrEqual(2);

    const exported = serializeKnowledgeExport([BUILTIN_KNOWLEDGE_ENTRIES[0]], '1.2.0');
    const imported = parseKnowledgeImportText(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.entries).toHaveLength(1);
      expect(imported.entries[0].titleEn).toBe(BUILTIN_KNOWLEDGE_ENTRIES[0].titleEn);
    }

    expect(parseKnowledgeImportText('{"schema":"other","entries":[]}').ok).toBe(false);
    expect(parseKnowledgeImportText('{broken json').ok).toBe(false);
  });

  it('persists custom knowledge entries and favorites in SQLite across reopen', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-kb-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    const fav1 = db1.toggleKnowledgeFavorite('kb-net-adapter');
    expect(fav1).toBe(true);

    const created = db1.upsertKnowledgeEntry({
      category: 'dns',
      shell: 'powershell',
      riskLevel: 'read-only',
      titleEn: 'Check BavaNET Internal DNS',
      titleRu: 'Проверка внутреннего DNS BavaNET',
      summaryEn: 'Queries local BavaNET DNS server.',
      commandTemplate: 'Resolve-DnsName <host> -Server <dns>',
      tags: ['bavanet', 'dns'],
      isFavorite: true
    });
    expect(created.id.startsWith('custom-')).toBe(true);
    expect(created.params.map((p) => p.key)).toEqual(['host', 'dns']);
    expect(db1.deleteKnowledgeEntry('kb-net-adapter')).toBe(false); // built-in protected
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const all = db2.listKnowledgeEntries();
    expect(all).toHaveLength(BUILTIN_KNOWLEDGE_ENTRIES.length + 1);
    expect(all.find((e) => e.id === 'kb-net-adapter')?.isFavorite).toBe(true);
    const loadedCustom = all.find((e) => e.id === created.id);
    expect(loadedCustom?.isBuiltIn).toBe(false);
    expect(loadedCustom?.isFavorite).toBe(true);

    expect(db2.deleteKnowledgeEntry(created.id)).toBe(true);
    expect(db2.listKnowledgeEntries()).toHaveLength(BUILTIN_KNOWLEDGE_ENTRIES.length);
    db2.close();
  });
});
