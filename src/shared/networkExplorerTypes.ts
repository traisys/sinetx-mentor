/**
 * Shared types for Mentorium Network Explorer (Stage D).
 */
import type {
  LiveLabJumpTarget,
  LocalizedText,
  PracticeCommandSpec
} from './windowsArchitectureTypes';

export type NetworkExplorerViewMode = 'stack' | 'journey' | 'enterprise';

export type NetworkLayerId =
  | 'l7-application'
  | 'l4-transport'
  | 'l3-internet'
  | 'l2-link'
  | 'packet-journey'
  | 'enterprise';

export interface NetworkLiveLabLink {
  label: LocalizedText;
  target: LiveLabJumpTarget;
}

export interface NetworkExplorerNode {
  id: string;
  view: NetworkExplorerViewMode;
  layer: NetworkLayerId;
  badge: string;
  title: LocalizedText;
  shortSubtitle: LocalizedText;
  purpose: LocalizedText;
  protocolDetails: string[];
  commonConfusions: LocalizedText;
  /** Related nodes inside Network Explorer */
  relatedNodeIds: string[];
  /** Direct deep-link node IDs into Windows Architecture Explorer (Section 10 bridge) */
  windowsBridgeIds: string[];
  /** Direct jumps into Mentorium Live Lab workspaces */
  liveLabLinks: NetworkLiveLabLink[];
  /** Safe read-only PowerShell / CMD observation commands */
  practiceCommands: PracticeCommandSpec[];
  troubleshooting: LocalizedText;
  enterpriseContext: LocalizedText;
}

export interface NetworkLayerMeta {
  id: NetworkLayerId;
  title: LocalizedText;
  subtitle: LocalizedText;
  accent: 'primary' | 'secondary' | 'info' | 'warning';
}
