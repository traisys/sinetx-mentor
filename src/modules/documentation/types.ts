/**
 * Types for SiNETx v1.1.0 Built-in Interactive Documentation & Learning Center.
 */

export type DocBadgeLevel = 'basics' | 'guide' | 'deep-dive' | 'playbook';

export type DocTargetPageId =
  | 'dashboard'
  | 'packet-analyzer'
  | 'network-scanner'
  | 'connections'
  | 'wireless'
  | 'topology'
  | 'http-analyzer'
  | 'security-reports'
  | 'network-diagnostics'
  | 'settings';

export type DocBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'bullets'; items: Array<{ term?: string; text: string }> }
  | { kind: 'steps'; items: string[] }
  | { kind: 'code'; label?: string; code: string }
  | { kind: 'table'; columns: string[]; rows: string[][] }
  | { kind: 'callout'; severity: 'info' | 'tip' | 'warning'; title: string; text: string };

export interface DocArticle {
  id: string;
  title: string;
  summary: string;
  level: DocBadgeLevel;
  keywords: string[];
  targetPage?: DocTargetPageId;
  blocks: DocBlock[];
}

export interface DocSection {
  id: string;
  title: string;
  /** Optional mapping to an application module for contextual `?` help. */
  modulePageId?: DocTargetPageId;
  articles: DocArticle[];
}
