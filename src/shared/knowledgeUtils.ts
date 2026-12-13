import type { AppLanguage } from './types';
import type {
  KnowledgeCategory,
  KnowledgeDomain,
  KnowledgeEntryRecord,
  KnowledgeParamDef,
  KnowledgeRiskLevel,
  KnowledgeShell,
  UpsertKnowledgeEntryInput
} from './knowledgeTypes';

export const VALID_KNOWLEDGE_DOMAINS: readonly KnowledgeDomain[] = [
  'networking',
  'windows',
  'windows-server',
  'custom'
];

export const VALID_KNOWLEDGE_CATEGORIES: readonly KnowledgeCategory[] = [
  'interfaces-ip',
  'dns',
  'routing-arp',
  'ports-sockets',
  'firewall',
  'wifi-netsh',
  'repair-reset',
  'tshark-cli'
];

export const VALID_KNOWLEDGE_SHELLS: readonly KnowledgeShell[] = ['powershell', 'cmd', 'tshark'];

export const VALID_KNOWLEDGE_RISKS: readonly KnowledgeRiskLevel[] = ['read-only', 'fix', 'admin'];

export function sanitizeKnowledgeDomain(raw: unknown): KnowledgeDomain {
  if (typeof raw === 'string' && VALID_KNOWLEDGE_DOMAINS.includes(raw as KnowledgeDomain)) {
    return raw as KnowledgeDomain;
  }
  return 'networking';
}

export function sanitizeKnowledgeCategory(raw: unknown): KnowledgeCategory {
  if (typeof raw === 'string' && VALID_KNOWLEDGE_CATEGORIES.includes(raw as KnowledgeCategory)) {
    return raw as KnowledgeCategory;
  }
  return 'interfaces-ip';
}

export function sanitizeKnowledgeShell(raw: unknown): KnowledgeShell {
  if (typeof raw === 'string' && VALID_KNOWLEDGE_SHELLS.includes(raw as KnowledgeShell)) {
    return raw as KnowledgeShell;
  }
  return 'powershell';
}

export function sanitizeKnowledgeRisk(raw: unknown): KnowledgeRiskLevel {
  if (typeof raw === 'string' && VALID_KNOWLEDGE_RISKS.includes(raw as KnowledgeRiskLevel)) {
    return raw as KnowledgeRiskLevel;
  }
  return 'read-only';
}

/** Extracts `<param>` placeholder keys from a command template. */
export function extractTemplateParamKeys(template: string): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const regex = /<([a-zA-Z0-9_-]{1,32})>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    const k = match[1];
    if (!seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  return keys;
}

/** Substitutes `<key>` placeholders with user-provided values or defaults. */
export function renderCommandTemplate(
  template: string,
  values: Record<string, string>,
  params: KnowledgeParamDef[]
): string {
  const defaults = new Map<string, string>();
  for (const p of params) defaults.set(p.key, p.defaultValue);

  return template.replace(/<([a-zA-Z0-9_-]{1,32})>/g, (full, key: string) => {
    const val = (values[key] ?? '').trim();
    if (val) return val;
    const def = (defaults.get(key) ?? '').trim();
    return def || full;
  });
}

export interface KnowledgeFilterCriteria {
  query?: string;
  category?: 'ALL' | KnowledgeCategory;
  riskLevel?: 'ALL' | KnowledgeRiskLevel;
  shell?: 'ALL' | KnowledgeShell;
  onlyFavorites?: boolean;
  onlyCustom?: boolean;
  language?: AppLanguage;
}

/** Filters knowledge entries across EN/RU text, command templates, and tags. */
export function filterKnowledgeEntries(
  entries: KnowledgeEntryRecord[],
  criteria: KnowledgeFilterCriteria
): KnowledgeEntryRecord[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  return entries.filter((entry) => {
    if (criteria.category && criteria.category !== 'ALL' && entry.category !== criteria.category) {
      return false;
    }
    if (
      criteria.riskLevel &&
      criteria.riskLevel !== 'ALL' &&
      entry.riskLevel !== criteria.riskLevel
    ) {
      return false;
    }
    if (criteria.shell && criteria.shell !== 'ALL' && entry.shell !== criteria.shell) {
      return false;
    }
    if (criteria.onlyFavorites && !entry.isFavorite) return false;
    if (criteria.onlyCustom && entry.isBuiltIn) return false;
    if (q) {
      const hay = [
        entry.titleEn,
        entry.titleRu,
        entry.summaryEn,
        entry.summaryRu,
        entry.whereDataComesFromEn,
        entry.whereDataComesFromRu,
        entry.howToReadEn,
        entry.howToReadRu,
        entry.commandTemplate,
        entry.tags.join(' ')
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** Exports Knowledge Base entries as structured JSON (`sinetx/knowledge-base` v1) for sharing or AI RAG. */
export function serializeKnowledgeExport(
  entries: KnowledgeEntryRecord[],
  appVersion: string
): string {
  return JSON.stringify(
    {
      schema: 'sinetx/knowledge-base',
      schemaVersion: 1,
      applicationVersion: appVersion,
      exportedAt: new Date().toISOString(),
      entryCount: entries.length,
      entries
    },
    null,
    2
  );
}

/** Validates and parses a `sinetx/knowledge-base` v1 JSON import file. */
export function parseKnowledgeImportText(
  rawText: string
): { ok: true; entries: UpsertKnowledgeEntryInput[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Knowledge Base JSON must be an object.' };
  }

  const obj = parsed as { schema?: unknown; entries?: unknown };
  if (obj.schema !== 'sinetx/knowledge-base' || !Array.isArray(obj.entries)) {
    return {
      ok: false,
      error: 'Unsupported file format. Expected schema "sinetx/knowledge-base" with an entries array.'
    };
  }

  const sanitized: UpsertKnowledgeEntryInput[] = [];
  for (const item of obj.entries.slice(0, 500)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const commandTemplate = String(raw.commandTemplate ?? '').trim();
    const titleEn = String(raw.titleEn ?? raw.titleRu ?? '').trim();
    const titleRu = String(raw.titleRu ?? raw.titleEn ?? '').trim();
    if (!commandTemplate || !titleEn) continue;

    const tags = Array.isArray(raw.tags)
      ? raw.tags
          .map((t) => String(t).trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 12)
      : [];

    const params: KnowledgeParamDef[] = Array.isArray(raw.params)
      ? raw.params
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .map((p) => ({
            key: String(p.key ?? '').trim().slice(0, 32),
            labelEn: String(p.labelEn ?? p.key ?? '').trim().slice(0, 64),
            labelRu: String(p.labelRu ?? p.labelEn ?? p.key ?? '').trim().slice(0, 64),
            defaultValue: String(p.defaultValue ?? '').trim().slice(0, 128),
            placeholder: typeof p.placeholder === 'string' ? p.placeholder.slice(0, 128) : undefined
          }))
          .filter((p) => /^[a-zA-Z0-9_-]+$/.test(p.key))
          .slice(0, 8)
      : [];

    sanitized.push({
      id: typeof raw.id === 'string' && raw.id.trim().startsWith('custom-') ? raw.id.trim() : undefined,
      domain: sanitizeKnowledgeDomain(raw.domain),
      category: sanitizeKnowledgeCategory(raw.category),
      shell: sanitizeKnowledgeShell(raw.shell),
      riskLevel: sanitizeKnowledgeRisk(raw.riskLevel),
      titleEn: titleEn.slice(0, 140),
      titleRu: titleRu.slice(0, 140),
      summaryEn: String(raw.summaryEn ?? raw.summaryRu ?? '').trim().slice(0, 500),
      summaryRu: String(raw.summaryRu ?? raw.summaryEn ?? '').trim().slice(0, 500),
      whereDataComesFromEn: String(raw.whereDataComesFromEn ?? '').trim().slice(0, 300),
      whereDataComesFromRu: String(raw.whereDataComesFromRu ?? '').trim().slice(0, 300),
      howToReadEn: String(raw.howToReadEn ?? '').trim().slice(0, 400),
      howToReadRu: String(raw.howToReadRu ?? '').trim().slice(0, 400),
      commandTemplate: commandTemplate.slice(0, 1000),
      params,
      tags,
      isFavorite: Boolean(raw.isFavorite)
    });
  }

  if (sanitized.length === 0) {
    return { ok: false, error: 'No valid Knowledge Base entries were found in the file.' };
  }
  return { ok: true, entries: sanitized };
}
