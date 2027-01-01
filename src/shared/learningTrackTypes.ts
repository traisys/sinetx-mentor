/**
 * Shared types for Mentorium Interactive Learning Track (Stage H1).
 * Unified Windows Internals + Networking engineering curriculum with direct
 * deep-links into Windows Explorer, Network Explorer, Live Lab, PowerShell Console, and AI Mentor.
 */
import type {
  LiveLabJumpTarget,
  LocalizedText,
  PracticeCommandSpec
} from './windowsArchitectureTypes';

export type LearningLevelNumber = 1 | 2 | 3 | 4 | 5;

export interface LearningLevelMeta {
  level: LearningLevelNumber;
  badge: string;
  title: LocalizedText;
  subtitle: LocalizedText;
}

export interface ClickableAiTerm {
  id: string;
  label: string;
  prompt: LocalizedText;
}

export interface LearningTrackTopic {
  id: string;
  level: LearningLevelNumber;
  order: number;
  title: LocalizedText;
  shortSubtitle: LocalizedText;
  summary: LocalizedText;
  /** Clickable terms/concepts that open immediately in AI Mentor chat */
  clickableTerms: ClickableAiTerm[];
  /** Direct deep-link node IDs into Windows Architecture Explorer */
  windowsNodeIds: string[];
  /** Direct deep-link node IDs into Network Explorer */
  networkNodeIds: string[];
  /** Direct jumps into Mentorium Live Lab workspaces */
  liveLabLinks: Array<{
    label: LocalizedText;
    target: LiveLabJumpTarget;
  }>;
  /** Safe read-only practical observation task on the user's PC */
  miniPractice: LocalizedText;
  /** Optional ready-to-run read-only command for PowerShell Console */
  practiceCommand?: PracticeCommandSpec;
}

export interface LearningTopicUserState {
  topicId: string;
  noteText: string;
  explored: boolean;
  updatedAt: string;
}

export interface SaveLearningTopicStateInput {
  topicId: string;
  noteText?: string;
  explored?: boolean;
}
