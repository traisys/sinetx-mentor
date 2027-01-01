/**
 * Shared types for Mentorium Windows Architecture Explorer (Stage B).
 */

export type WindowsExplorerViewMode = 'architecture' | 'physical' | 'filesystem';

export type ArchitectureLayerId =
  | 'user-mode'
  | 'syscall-boundary'
  | 'kernel-mode'
  | 'hardware'
  | 'storage-chain'
  | 'filesystem';

export type LiveLabJumpTarget =
  | 'network-live:overview'
  | 'network-live:connections'
  | 'network-live:wireless'
  | 'network-live:diagnostics'
  | 'traffic-lab:packets'
  | 'traffic-lab:http'
  | 'lan-security:scanner'
  | 'lan-security:topology'
  | 'lan-security:security'
  | 'windows-tools'
  | 'powershell-console';

export interface LocalizedText {
  en: string;
  ru: string;
}

export interface PracticeCommandSpec {
  id: string;
  title: LocalizedText;
  command: string;
  shell: 'powershell' | 'cmd';
  requiresAdmin?: boolean;
  explanation: LocalizedText;
}

export interface NetworkCrossLink {
  technology: string;
  label: LocalizedText;
  target: LiveLabJumpTarget;
}

export interface WindowsArchNode {
  id: string;
  view: WindowsExplorerViewMode;
  layer: ArchitectureLayerId;
  /** Parent node ID when this node belongs to a Level 2 subsystem drill-down map. */
  parentId?: string;
  /** True if this node has a Level 2 drill-down map of child nodes. */
  hasDrilldown?: boolean;
  /** Short badge tag (e.g. "Ring 3", "Ring 0", "GPT", "System32"). */
  badge: string;
  title: LocalizedText;
  shortSubtitle: LocalizedText;
  /** Section 8: Purpose */
  purpose: LocalizedText;
  /** Section 8: Architectural position */
  architecturalPosition: LocalizedText;
  /** Section 8: Internal components (processes, services, drivers, DLLs, registry) */
  components: string[];
  /** Section 8: Physical file/registry locations */
  fileLocations: string[];
  /** Section 8: Related node IDs (for highlighting and quick jump) */
  relatedNodeIds: string[];
  /** Section 10: Related networking technologies & Live Lab shortcuts */
  networkLinks?: NetworkCrossLink[];
  /** Section 8 & 13: Safe read-only practical observation commands */
  practiceCommands: PracticeCommandSpec[];
  /** Section 8: Common failures & diagnostic approach */
  troubleshooting: LocalizedText;
  /** Section 8: Enterprise / sysadmin / Application Support usage */
  enterpriseContext: LocalizedText;
  /** Optional list of functional subsystem labels (especially useful in File System View). */
  mappedSubsystems?: string[];
}

export interface ArchitectureLayerMeta {
  id: ArchitectureLayerId;
  title: LocalizedText;
  subtitle: LocalizedText;
  accent: 'primary' | 'secondary' | 'info' | 'warning' | 'success';
}

/**
 * Structured on-demand read-only Live Check snapshot for Windows Firewall (Stage C Level 4).
 */
export interface FirewallServiceStatusItem {
  name: string;
  displayName: string;
  status: string;
  startType: string;
}

export interface FirewallProfileStatusItem {
  name: string;
  enabled: boolean;
  defaultInboundAction: string;
  defaultOutboundAction: string;
}

export interface NetworkConnectionProfileItem {
  interfaceAlias: string;
  name: string;
  networkCategory: string;
}

export interface FirewallLiveCheckSnapshot {
  ok: boolean;
  collectedAt: string;
  durationMs: number;
  services: FirewallServiceStatusItem[];
  profiles: FirewallProfileStatusItem[];
  connectionProfiles: NetworkConnectionProfileItem[];
  enabledInboundAllowCount: number;
  enabledInboundBlockCount: number;
  listeningTcpCount: number;
  rawSummaryText: string;
  error?: string;
}

export type SubsystemLiveCheckKind =
  | 'boot'
  | 'services'
  | 'networking'
  | 'memory'
  | 'storage'
  | 'registry'
  | 'security'
  | 'eventlog'
  | 'updates';

export const VALID_SUBSYSTEM_LIVE_CHECK_KINDS: readonly SubsystemLiveCheckKind[] = [
  'boot',
  'services',
  'networking',
  'memory',
  'storage',
  'registry',
  'security',
  'eventlog',
  'updates'
] as const;

export function isValidSubsystemLiveCheckKind(value: unknown): value is SubsystemLiveCheckKind {
  return (
    typeof value === 'string' &&
    (VALID_SUBSYSTEM_LIVE_CHECK_KINDS as readonly string[]).includes(value)
  );
}

export interface LiveCheckMetricChip {
  label: string;
  tone?: 'success' | 'warning' | 'error' | 'primary' | 'secondary' | 'default';
}

export interface LiveCheckSection {
  title: LocalizedText;
  items: LiveCheckMetricChip[];
}

export interface SubsystemLiveCheckSnapshot {
  ok: boolean;
  kind: SubsystemLiveCheckKind;
  collectedAt: string;
  durationMs: number;
  sections: LiveCheckSection[];
  rawSummaryText: string;
  error?: string;
}
