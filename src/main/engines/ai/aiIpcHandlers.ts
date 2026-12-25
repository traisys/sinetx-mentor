import { dialog, ipcMain, type BrowserWindow } from 'electron';
import path from 'node:path';
import type { AppDatabase } from '../../database';
import { IPC_CHANNELS } from '../../../shared/ipcChannels';
import type {
  MentorDatasetExportFormat,
  SaveMentorSessionInput,
  UpsertMentorWikiInput
} from '../../../shared/aiTypes';
import { serializeMentorDatasetJsonl } from '../../../shared/aiUtils';
import type { ActionResult } from '../../../shared/types';
import { AiMentorEngine } from './aiMentorEngine';
import { MentorMediaStore } from './mentorMediaStore';

export interface RegisterAiIpcDeps {
  db: () => AppDatabase;
  getWindow: () => BrowserWindow | null;
  appendLog: (message: string) => void;
  writeTextFile: (filePath: string, content: string) => Promise<void>;
}

export function registerAiMentorIpcHandlers({
  db,
  getWindow,
  appendLog,
  writeTextFile
}: RegisterAiIpcDeps): void {
  const getAiEngine = (): AiMentorEngine => new AiMentorEngine(db());
  const mediaStore = new MentorMediaStore();

  ipcMain.handle(IPC_CHANNELS.aiSettingsGet, async () => getAiEngine().getSettings());

  ipcMain.handle(IPC_CHANNELS.aiSettingsSave, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid AI Mentor settings input.');
    }
    const candidate = rawInput as {
      provider?: 'gemini' | 'claude' | 'openai';
      model?: string;
      apiKey?: string;
      clearApiKey?: boolean;
      customInstructions?: string;
    };
    const updated = getAiEngine().saveSettings({
      provider: candidate.provider,
      model: candidate.model,
      apiKey: candidate.apiKey,
      clearApiKey: candidate.clearApiKey,
      customInstructions: candidate.customInstructions
    });
    appendLog(
      `AI Mentor settings saved (provider=${updated.provider}, model=${updated.model}, hasKey=${updated.hasApiKey})`
    );
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.aiModelsList, async () => getAiEngine().listModels());

  ipcMain.handle(IPC_CHANNELS.aiTestConnection, async () => getAiEngine().testConnection());

  ipcMain.handle(IPC_CHANNELS.aiChatSend, async (_event, rawRequest: unknown) => {
    if (!rawRequest || typeof rawRequest !== 'object') {
      throw new Error('Invalid AI chat request.');
    }
    const req = rawRequest as {
      messages?: Array<{
        role: 'user' | 'assistant';
        text: string;
        imageBase64?: string;
        imageMimeType?: string;
      }>;
      activePage?: string;
      language?: 'en' | 'ru';
      mentorContext?: {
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
      };
    };
    return getAiEngine().chat({
      messages: Array.isArray(req.messages) ? req.messages : [],
      activePage: req.activePage,
      language: req.language,
      mentorContext: req.mentorContext
    });
  });

  ipcMain.handle(IPC_CHANNELS.aiLoupeCapture, async (_event, rawRect: unknown) => {
    const win = getWindow();
    if (!win || win.isDestroyed()) {
      return { ok: false, error: 'Application window is not available.' };
    }
    if (!rawRect || typeof rawRect !== 'object') {
      return { ok: false, error: 'Invalid capture region.' };
    }
    const r = rawRect as { x?: number; y?: number; width?: number; height?: number };
    const bounds = win.getContentBounds();
    const x = Math.max(0, Math.min(bounds.width - 16, Math.round(Number(r.x ?? 0))));
    const y = Math.max(0, Math.min(bounds.height - 16, Math.round(Number(r.y ?? 0))));
    const width = Math.max(24, Math.min(bounds.width - x, Math.round(Number(r.width ?? 240))));
    const height = Math.max(24, Math.min(bounds.height - y, Math.round(Number(r.height ?? 160))));

    try {
      const image = await win.webContents.capturePage({ x, y, width, height });
      const pngBuffer = image.toPNG();
      if (!pngBuffer || pngBuffer.length === 0) {
        return { ok: false, error: 'Captured image was empty.' };
      }
      const imageBase64 = pngBuffer.toString('base64');
      return {
        ok: true,
        imageBase64,
        imageDataUrl: `data:image/png;base64,${imageBase64}`,
        width,
        height
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  });

  // Wiki Glossary (externalized JPEG screenshot support)
  ipcMain.handle(IPC_CHANNELS.aiWikiList, async () =>
    db()
      .listMentorWikiEntries()
      .map((entry) => ({
        ...entry,
        imageDataUrl: mediaStore.hydrateToDataUrl(entry.imageDataUrl)
      }))
  );

  ipcMain.handle(IPC_CHANNELS.aiWikiUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid Wiki entry payload.');
    }
    const candidate = rawInput as UpsertMentorWikiInput;
    const storedImageRef = candidate.imageDataUrl
      ? mediaStore.externalizeDataUrl(candidate.imageDataUrl)
      : undefined;
    const saved = db().upsertMentorWikiEntry({
      ...candidate,
      imageDataUrl: storedImageRef
    });
    appendLog(`Mentor Wiki entry saved: ${saved.id} (${saved.title})`);
    return {
      ...saved,
      imageDataUrl: mediaStore.hydrateToDataUrl(saved.imageDataUrl)
    };
  });

  ipcMain.handle(IPC_CHANNELS.aiWikiDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.startsWith('user-wiki-')) {
      throw new Error('Only user-created Wiki entries can be deleted.');
    }
    const existing = db()
      .listMentorWikiEntries()
      .find((e) => e.id === rawId);
    const ok = db().deleteMentorWikiEntry(rawId);
    if (ok && existing?.imageDataUrl) {
      mediaStore.deleteRef(existing.imageDataUrl);
    }
    return { ok };
  });

  ipcMain.handle(IPC_CHANNELS.aiWikiFavoriteToggle, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new Error('Invalid Wiki entry id.');
    }
    return { isFavorite: db().toggleMentorWikiFavorite(rawId.trim()) };
  });

  // Auto-saved Chat History (externalized JPEG screenshots)
  ipcMain.handle(IPC_CHANNELS.aiHistoryList, async () => db().listMentorChatSessions(100));

  ipcMain.handle(IPC_CHANNELS.aiHistoryGet, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) return null;
    const session = db().getMentorChatSession(rawId.trim());
    if (!session) return null;
    return {
      ...session,
      messages: session.messages.map((m) => ({
        ...m,
        imageDataUrl: mediaStore.hydrateToDataUrl(m.imageDataUrl)
      }))
    };
  });

  ipcMain.handle(IPC_CHANNELS.aiHistorySave, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid chat session payload.');
    }
    const input = rawInput as SaveMentorSessionInput;
    const compactMessages = (input.messages ?? []).map((m) => ({
      ...m,
      imageDataUrl: m.imageDataUrl ? mediaStore.externalizeDataUrl(m.imageDataUrl) : undefined
    }));
    return db().saveMentorChatSession({
      ...input,
      messages: compactMessages
    });
  });

  ipcMain.handle(IPC_CHANNELS.aiHistoryDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) return { ok: false };
    const existing = db().getMentorChatSession(rawId.trim());
    const ok = db().deleteMentorChatSession(rawId.trim());
    if (ok && existing) {
      for (const m of existing.messages) {
        if (m.imageDataUrl) mediaStore.deleteRef(m.imageDataUrl);
      }
    }
    return { ok };
  });

  // Dataset / Backup Export
  ipcMain.handle(
    IPC_CHANNELS.aiDatasetExport,
    async (_event, rawFormat: unknown): Promise<ActionResult> => {
      const win = getWindow();
      if (!win) throw new Error('No application window is available.');
      const format: MentorDatasetExportFormat = rawFormat === 'json' ? 'json' : 'jsonl';
      const sessions = db().listAllMentorChatSessionsFull(250);
      const wikiEntries = db().listMentorWikiEntries();
      const stamp = new Date().toISOString().slice(0, 10);
      const defaultName =
        format === 'jsonl'
          ? `mentorium-dataset-${stamp}.jsonl`
          : `mentorium-wiki-backup-${stamp}.json`;

      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        title:
          format === 'jsonl'
            ? 'Export AI Mentor Dataset (JSONL)'
            : 'Export Mentor Wiki & History (JSON)',
        defaultPath: defaultName,
        filters:
          format === 'jsonl'
            ? [{ name: 'JSON Lines Dataset (*.jsonl)', extensions: ['jsonl'] }]
            : [{ name: 'JSON Backup (*.json)', extensions: ['json'] }]
      });
      if (canceled || !filePath) {
        return { ok: false, message: 'Export cancelled.' };
      }

      const content =
        format === 'jsonl'
          ? serializeMentorDatasetJsonl(sessions, wikiEntries)
          : JSON.stringify(
              {
                schema: 'mentorium/wiki-backup/v1',
                exportedAt: new Date().toISOString(),
                wikiEntries: wikiEntries.filter((w) => w.sourceType !== 'builtin'),
                sessions
              },
              null,
              2
            );

      await writeTextFile(filePath, content);
      appendLog(`Mentor dataset exported (${format}): ${filePath}`);
      return { ok: true, message: `Exported to ${path.basename(filePath)}` };
    }
  );
}
