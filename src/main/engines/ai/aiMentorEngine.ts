import { safeStorage } from 'electron';
import type { AppDatabase } from '../../database';
import type {
  AiChatRequest,
  AiChatResponse,
  AiMentorSettingsView,
  AiModelInfo,
  AiModelsListResult,
  AiTestConnectionResult,
  AiTokenUsage,
  SaveAiMentorSettingsInput
} from '../../../shared/aiTypes';
import {
  DEFAULT_GEMINI_MODELS,
  buildMentorSystemPrompt,
  maskApiKey,
  redactSecretsFromText,
  sanitizeAiModelId,
  sanitizeAiProvider
} from '../../../shared/aiUtils';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 45_000;
const LIST_MODELS_TIMEOUT_MS = 15_000;

interface GeminiModelRaw {
  name?: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function canUseSafeStorage(): boolean {
  try {
    return Boolean(safeStorage && safeStorage.isEncryptionAvailable());
  } catch {
    return false;
  }
}

function encryptSecret(plain: string): { encoded: string; encrypted: boolean } {
  if (!plain) return { encoded: '', encrypted: false };
  if (canUseSafeStorage()) {
    try {
      const buf = safeStorage.encryptString(plain);
      return { encoded: buf.toString('base64'), encrypted: true };
    } catch {
      // Fallback below if OS keyring is unavailable
    }
  }
  return { encoded: Buffer.from(plain, 'utf8').toString('base64'), encrypted: false };
}

function decryptSecret(encoded: string, encrypted: boolean): string {
  if (!encoded) return '';
  try {
    const buf = Buffer.from(encoded, 'base64');
    if (encrypted && canUseSafeStorage()) {
      return safeStorage.decryptString(buf);
    }
    if (!encrypted) {
      return buf.toString('utf8');
    }
    return '';
  } catch {
    return '';
  }
}

function formatHttpError(status: number, bodyMessage?: string): string {
  const detail = bodyMessage?.trim();
  if (status === 400) {
    return detail ? `Bad request (400): ${detail}` : 'Bad request (400): check model name and API key.';
  }
  if (status === 401 || status === 403) {
    return detail
      ? `Authentication failed (${status}): ${detail}`
      : `Authentication failed (${status}): invalid or restricted API key.`;
  }
  if (status === 404) {
    return detail
      ? `Model not found (404): ${detail}`
      : 'Model not found (404): click "Load Models" to pick an active model.';
  }
  if (status === 429) {
    return detail
      ? `Rate limit / quota exceeded (429): ${detail}`
      : 'Rate limit or quota exceeded (429). Please wait or check Gemini API billing.';
  }
  return detail ? `API error (${status}): ${detail}` : `API error (${status}).`;
}

export class AiMentorEngine {
  constructor(private readonly db: AppDatabase) {}

  private getDecryptedKey(): string {
    const raw = this.db.getAiMentorSettingsRaw();
    return decryptSecret(raw.apiKeyEnc, raw.apiKeyEncrypted);
  }

  getSettings(): AiMentorSettingsView {
    const raw = this.db.getAiMentorSettingsRaw();
    const key = decryptSecret(raw.apiKeyEnc, raw.apiKeyEncrypted);
    return {
      provider: sanitizeAiProvider(raw.provider),
      model: sanitizeAiModelId(raw.model),
      hasApiKey: key.length > 0,
      apiKeyMasked: maskApiKey(key),
      customInstructions: raw.customInstructions,
      encryptionAvailable: canUseSafeStorage(),
      updatedAt: raw.updatedAt
    };
  }

  saveSettings(input: SaveAiMentorSettingsInput): AiMentorSettingsView {
    const current = this.db.getAiMentorSettingsRaw();
    const provider =
      input.provider !== undefined ? sanitizeAiProvider(input.provider) : sanitizeAiProvider(current.provider);
    const model =
      input.model !== undefined ? sanitizeAiModelId(input.model) : sanitizeAiModelId(current.model);
    const customInstructions =
      typeof input.customInstructions === 'string'
        ? input.customInstructions.trim().slice(0, 2000)
        : current.customInstructions;

    let apiKeyEnc = current.apiKeyEnc;
    let apiKeyEncrypted = current.apiKeyEncrypted;

    if (input.clearApiKey) {
      apiKeyEnc = '';
      apiKeyEncrypted = false;
    } else if (typeof input.apiKey === 'string' && input.apiKey.trim().length > 0) {
      const secret = encryptSecret(input.apiKey.trim());
      apiKeyEnc = secret.encoded;
      apiKeyEncrypted = secret.encrypted;
    }

    this.db.saveAiMentorSettingsRaw({
      provider,
      model,
      apiKeyEnc,
      apiKeyEncrypted,
      customInstructions
    });

    return this.getSettings();
  }

  async listModels(): Promise<AiModelsListResult> {
    const settings = this.getSettings();
    const apiKey = this.getDecryptedKey();

    if (settings.provider !== 'gemini') {
      return {
        ok: false,
        models: [...DEFAULT_GEMINI_MODELS],
        error: `Provider "${settings.provider}" is not active yet. Select Google Gemini.`
      };
    }

    if (!apiKey) {
      return {
        ok: false,
        models: [...DEFAULT_GEMINI_MODELS],
        error: 'API key is not configured. Save your Gemini API key in Settings first.'
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LIST_MODELS_TIMEOUT_MS);
    try {
      const url = `${GEMINI_API_BASE}/models?pageSize=100`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'x-goog-api-key': apiKey
        },
        signal: controller.signal
      });
      const json = (await response.json().catch(() => ({}))) as {
        models?: GeminiModelRaw[];
        error?: { message?: string };
      };
      if (!response.ok) {
        return {
          ok: false,
          models: [...DEFAULT_GEMINI_MODELS],
          error: formatHttpError(response.status, json.error?.message)
        };
      }

      const rawModels = Array.isArray(json.models) ? json.models : [];
      const filtered: AiModelInfo[] = [];

      for (const item of rawModels) {
        const methods = item.supportedGenerationMethods ?? [];
        if (!methods.includes('generateContent')) continue;
        const id = sanitizeAiModelId(item.name ?? '');
        if (!id.toLowerCase().startsWith('gemini-')) continue;
        // Skip non-chat/embedding/tts/imagen specialized variants
        const lower = id.toLowerCase();
        if (
          lower.includes('embedding') ||
          lower.includes('tts') ||
          lower.includes('image-generation') ||
          lower.includes('imagen') ||
          lower.includes('robotics')
        ) {
          continue;
        }
        filtered.push({
          id,
          displayName: item.displayName?.trim() || id,
          description: item.description?.trim()?.slice(0, 140),
          supportsVision: true,
          recommended: lower.includes('flash-lite')
        });
      }

      if (filtered.length === 0) {
        return { ok: true, models: [...DEFAULT_GEMINI_MODELS] };
      }

      // Put flash-lite first, then flash, then pro, newest version first within each tier
      const tierScore = (id: string): number => {
        const l = id.toLowerCase();
        if (l.includes('flash-lite')) return 0;
        if (l.includes('flash')) return 1;
        if (l.includes('pro')) return 2;
        return 3;
      };
      filtered.sort((a, b) => {
        const diff = tierScore(a.id) - tierScore(b.id);
        if (diff !== 0) return diff;
        return b.id.localeCompare(a.id);
      });

      return { ok: true, models: filtered };
    } catch (error) {
      const msg =
        error instanceof Error && error.name === 'AbortError'
          ? 'Request timed out while loading Gemini models.'
          : error instanceof Error
            ? error.message
            : String(error);
      return {
        ok: false,
        models: [...DEFAULT_GEMINI_MODELS],
        error: msg
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async testConnection(): Promise<AiTestConnectionResult> {
    const settings = this.getSettings();
    const apiKey = this.getDecryptedKey();
    const started = Date.now();

    if (settings.provider !== 'gemini') {
      return {
        ok: false,
        model: settings.model,
        latencyMs: 0,
        message: 'Provider not yet enabled.',
        error: `Provider "${settings.provider}" is planned for a future update. Use Google Gemini.`
      };
    }

    if (!apiKey) {
      return {
        ok: false,
        model: settings.model,
        latencyMs: 0,
        message: 'API key missing.',
        error: 'Please enter and save your Gemini API key first.'
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LIST_MODELS_TIMEOUT_MS);
    try {
      const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(settings.model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
          generationConfig: { maxOutputTokens: 16, temperature: 0 }
        }),
        signal: controller.signal
      });
      const latencyMs = Date.now() - started;
      const json = (await response.json().catch(() => ({}))) as GeminiGenerateResponse;
      if (!response.ok) {
        const err = formatHttpError(response.status, json.error?.message);
        return { ok: false, model: settings.model, latencyMs, message: err, error: err };
      }
      const reply =
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() || 'OK';
      return {
        ok: true,
        model: settings.model,
        latencyMs,
        message: `Connected to ${settings.model} (${latencyMs} ms): "${reply.slice(0, 40)}"`
      };
    } catch (error) {
      const latencyMs = Date.now() - started;
      const err =
        error instanceof Error && error.name === 'AbortError'
          ? 'Connection test timed out.'
          : error instanceof Error
            ? error.message
            : String(error);
      return { ok: false, model: settings.model, latencyMs, message: err, error: err };
    } finally {
      clearTimeout(timeout);
    }
  }

  async chat(request: AiChatRequest): Promise<AiChatResponse> {
    const settings = this.getSettings();
    const apiKey = this.getDecryptedKey();
    const started = Date.now();

    if (settings.provider !== 'gemini') {
      return {
        ok: false,
        error: `Provider "${settings.provider}" is not enabled yet. Select Google Gemini in Settings.`
      };
    }

    if (!apiKey) {
      return {
        ok: false,
        error: 'Gemini API key is not configured. Open Settings -> AI Mentor to add your key.'
      };
    }

    const recentMessages = (request.messages ?? []).slice(-16);
    if (recentMessages.length === 0) {
      return { ok: false, error: 'Message list is empty.' };
    }

    const language = request.language === 'ru' ? 'ru' : 'en';
    const knownTopics = this.db.getMentorKnownTopicTitles(25);
    const systemPrompt = buildMentorSystemPrompt(
      language,
      request.activePage,
      settings.customInstructions,
      knownTopics,
      request.mentorContext
    );

    const contents = recentMessages.map((msg) => {
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (msg.imageBase64) {
        parts.push({
          inlineData: {
            mimeType: msg.imageMimeType || 'image/png',
            data: msg.imageBase64
          }
        });
      }
      const safeText = redactSecretsFromText(msg.text || '').slice(0, 12_000);
      if (safeText) {
        parts.push({ text: safeText });
      }
      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts
      };
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(settings.model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 2048
          }
        }),
        signal: controller.signal
      });
      const latencyMs = Date.now() - started;
      const json = (await response.json().catch(() => ({}))) as GeminiGenerateResponse;

      if (!response.ok) {
        return {
          ok: false,
          model: settings.model,
          latencyMs,
          error: formatHttpError(response.status, json.error?.message)
        };
      }

      const reply = (json.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? '')
        .join('')
        .trim();

      if (!reply) {
        return {
          ok: false,
          model: settings.model,
          latencyMs,
          error: 'Model returned an empty response.'
        };
      }

      const usage: AiTokenUsage = {
        promptTokens: Number(json.usageMetadata?.promptTokenCount ?? 0),
        outputTokens: Number(json.usageMetadata?.candidatesTokenCount ?? 0),
        totalTokens: Number(json.usageMetadata?.totalTokenCount ?? 0)
      };

      return {
        ok: true,
        reply,
        model: settings.model,
        usage,
        latencyMs
      };
    } catch (error) {
      const latencyMs = Date.now() - started;
      const err =
        error instanceof Error && error.name === 'AbortError'
          ? 'AI Mentor request timed out.'
          : error instanceof Error
            ? error.message
            : String(error);
      return { ok: false, model: settings.model, latencyMs, error: err };
    } finally {
      clearTimeout(timeout);
    }
  }
}
