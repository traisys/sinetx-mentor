export type ConsoleShellType = 'powershell' | 'cmd';

export type ConsoleRiskLevel = 'safe' | 'caution' | 'high-risk';

export type ConsoleRunStatus =
  | 'completed'
  | 'error'
  | 'cancelled'
  | 'timeout'
  | 'elevated-external';

export interface ConsoleEnvironmentStatus {
  isElevated: boolean;
  shellExe: string;
  powershellVersion: string;
  defaultCwd: string;
  running: boolean;
  activeRunId: string | null;
}

export interface ConsoleRunRequest {
  command: string;
  shell: ConsoleShellType;
  cwd?: string;
  timeoutSec?: number;
  sourceTitle?: string;
  knowledgeId?: string;
}

export interface ConsoleRunResult {
  runId: string;
  ok: boolean;
  status: ConsoleRunStatus;
  exitCode: number | null;
  durationMs: number;
  elevated: boolean;
  truncated: boolean;
  errorMessage?: string;
  historyEntry?: ConsoleHistoryRecord;
}

export interface ConsoleStreamEvent {
  runId: string;
  kind: 'meta' | 'stdout' | 'stderr' | 'exit';
  text?: string;
  exitCode?: number | null;
  durationMs?: number;
  status?: ConsoleRunStatus;
  elevated?: boolean;
  timestamp: string;
}

export interface ConsoleHistoryRecord {
  id: string;
  command: string;
  shell: ConsoleShellType;
  cwd: string;
  elevated: boolean;
  exitCode: number | null;
  durationMs: number;
  status: ConsoleRunStatus;
  sourceTitle: string;
  knowledgeId: string;
  outputSnippet: string;
  createdAt: string;
}

export interface ConsoleRiskAssessment {
  level: ConsoleRiskLevel;
  requiresAdminHint: boolean;
  reasonsEn: string[];
  reasonsRu: string[];
}

export interface ConsolePrefillPayload {
  command: string;
  shell: ConsoleShellType;
  sourceTitle?: string;
  knowledgeId?: string;
}
