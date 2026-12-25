/**
 * Shared types for SiNETx Mentor AI Connector & Floating Chat Widget (v1.5.0).
 * Multimodal-ready (`imageBase64`) so Step 2 (Live Visual Loupe) plugs directly in.
 */

export type AiProviderId = 'gemini' | 'claude' | 'openai';

export interface AiModelInfo {
  id: string;
  displayName: string;
  description?: string;
  supportsVision?: boolean;
  recommended?: boolean;
}

export interface AiMentorSettingsView {
  provider: AiProviderId;
  model: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  customInstructions: string;
  encryptionAvailable: boolean;
  updatedAt: string | null;
}

export interface SaveAiMentorSettingsInput {
  provider?: AiProviderId;
  model?: string;
  apiKey?: string;
  clearApiKey?: boolean;
  customInstructions?: string;
}

export interface LoupeCaptureRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LoupeCaptureResult {
  ok: boolean;
  imageBase64?: string;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  error?: string;
}

export interface PendingLoupeAttachment {
  id: string;
  imageBase64: string;
  imageDataUrl: string;
  prompt: string;
  resetHistory?: boolean;
}

export type AiChatRole = 'user' | 'assistant';

export interface AiTokenUsage {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AiChatInputMessage {
  role: AiChatRole;
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface AiChatMessage {
  id: string;
  role: AiChatRole;
  text: string;
  imageDataUrl?: string;
  timestamp: string;
  model?: string;
  usage?: AiTokenUsage;
  isError?: boolean;
}

export interface AiMentorContext {
  domain: 'windows' | 'network' | 'studio';
  view?: string;
  level?: number;
  subsystemId?: string;
  subsystemTitle?: string;
  componentId?: string;
  componentTitle?: string;
  componentSummary?: string;
  relatedTechnologies?: string[];
  liveCheckOutput?: string;
}

export interface AiChatRequest {
  messages: AiChatInputMessage[];
  activePage?: string;
  language?: 'en' | 'ru';
  mentorContext?: AiMentorContext;
}

export interface AiChatResponse {
  ok: boolean;
  reply?: string;
  model?: string;
  usage?: AiTokenUsage;
  latencyMs?: number;
  error?: string;
}

export interface AiModelsListResult {
  ok: boolean;
  models: AiModelInfo[];
  error?: string;
}

export interface AiTestConnectionResult {
  ok: boolean;
  model: string;
  latencyMs: number;
  message: string;
  error?: string;
}

export interface ParsedMessageSegment {
  kind: 'text' | 'code';
  content: string;
  language?: string;
}

export type MentorWikiCategory =
  | 'protocols'
  | 'tcpip-routing'
  | 'dns-dhcp-ad'
  | 'windows-tools'
  | 'security'
  | 'saved';

export type MentorWikiSourceType = 'builtin' | 'chat' | 'manual';

export interface MentorWikiEntry {
  id: string;
  category: MentorWikiCategory;
  title: string;
  summary: string;
  contentMarkdown: string;
  confusedWith: string;
  tags: string[];
  sourceType: MentorWikiSourceType;
  isFavorite: boolean;
  imageDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertMentorWikiInput {
  id?: string;
  category: MentorWikiCategory;
  title: string;
  summary?: string;
  contentMarkdown: string;
  confusedWith?: string;
  tags?: string[];
  sourceType?: MentorWikiSourceType;
  isFavorite?: boolean;
  imageDataUrl?: string;
}

export interface MentorChatSessionSummary {
  id: string;
  title: string;
  activePage: string;
  model: string;
  totalTokens: number;
  messageCount: number;
  hasImages: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MentorChatSessionRecord extends MentorChatSessionSummary {
  messages: AiChatMessage[];
}

export interface SaveMentorSessionInput {
  id: string;
  title: string;
  activePage: string;
  model: string;
  totalTokens: number;
  messages: AiChatMessage[];
}

export type MentorDatasetExportFormat = 'jsonl' | 'json';
