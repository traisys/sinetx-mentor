/**
 * Shared types for SiNETx v1.2.0 Network Knowledge Base (extensible to Windows/Server & AI RAG).
 */

export type KnowledgeDomain = 'networking' | 'windows' | 'windows-server' | 'custom';

export type KnowledgeCategory =
  | 'interfaces-ip'
  | 'dns'
  | 'routing-arp'
  | 'ports-sockets'
  | 'firewall'
  | 'wifi-netsh'
  | 'repair-reset'
  | 'tshark-cli';

export type KnowledgeShell = 'powershell' | 'cmd' | 'tshark';

export type KnowledgeRiskLevel = 'read-only' | 'fix' | 'admin';

export interface KnowledgeParamDef {
  key: string;
  labelEn: string;
  labelRu: string;
  defaultValue: string;
  placeholder?: string;
}

export interface KnowledgeEntryRecord {
  id: string;
  domain: KnowledgeDomain;
  category: KnowledgeCategory;
  shell: KnowledgeShell;
  riskLevel: KnowledgeRiskLevel;
  titleEn: string;
  titleRu: string;
  summaryEn: string;
  summaryRu: string;
  whereDataComesFromEn: string;
  whereDataComesFromRu: string;
  howToReadEn: string;
  howToReadRu: string;
  commandTemplate: string;
  params: KnowledgeParamDef[];
  tags: string[];
  isBuiltIn: boolean;
  isFavorite: boolean;
  updatedAt: string;
}

export interface UpsertKnowledgeEntryInput {
  id?: string;
  domain?: KnowledgeDomain;
  category: KnowledgeCategory;
  shell: KnowledgeShell;
  riskLevel: KnowledgeRiskLevel;
  titleEn: string;
  titleRu?: string;
  summaryEn: string;
  summaryRu?: string;
  whereDataComesFromEn?: string;
  whereDataComesFromRu?: string;
  howToReadEn?: string;
  howToReadRu?: string;
  commandTemplate: string;
  params?: KnowledgeParamDef[];
  tags?: string[];
  isFavorite?: boolean;
}

export interface KnowledgeImportResult {
  ok: boolean;
  canceled?: boolean;
  importedCount: number;
  message: string;
}
