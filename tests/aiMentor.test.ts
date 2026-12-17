import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { migrateLegacyUserData } from '../src/main/dataMigration';
import {
  buildMentorSystemPrompt,
  extractWikiTitleFromAnswer,
  isConsoleExecutableLanguage,
  maskApiKey,
  parseMessageSegments,
  redactSecretsFromText,
  sanitizeAiModelId,
  sanitizeAiProvider,
  serializeMentorDatasetJsonl
} from '../src/shared/aiUtils';
import { BUILTIN_MENTOR_WIKI_ENTRIES } from '../src/shared/mentorWikiSeed';

describe('AI Mentor utilities & SQLite settings persistence (v1.5.0)', () => {
  it('sanitizes provider and model identifiers safely', () => {
    expect(sanitizeAiProvider('gemini')).toBe('gemini');
    expect(sanitizeAiProvider('claude')).toBe('claude');
    expect(sanitizeAiProvider('unknown-provider')).toBe('gemini');

    expect(sanitizeAiModelId('models/gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
    expect(sanitizeAiModelId('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(sanitizeAiModelId('bad model/../../etc')).toBe('gemini-3.5-flash-lite');
  });

  it('masks API keys and redacts secrets from prompt text', () => {
    expect(maskApiKey('')).toBe('');
    expect(maskApiKey('short')).toBe('••••••••');
    expect(maskApiKey('AIzaSyABCDEF1234567890WXYZ')).toBe('AIza••••••WXYZ');

    const cleaned = redactSecretsFromText(
      'My key is AIzaSyABCDEF1234567890WXYZ and Bearer eyJhbGciOiJIUzI1NiJ9.abcdef123456'
    );
    expect(cleaned).not.toContain('AIzaSyABCDEF');
    expect(cleaned).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(cleaned).toContain('[REDACTED_API_KEY]');
    expect(cleaned).toContain('[REDACTED_TOKEN]');
  });

  it('builds localized mentor system prompts with active workspace context and custom instructions', () => {
    const ruPrompt = buildMentorSystemPrompt('ru', 'powershell-console', 'ПК в домене AD');
    expect(ruPrompt).toContain('Mentorium');
    expect(ruPrompt).toContain('Консоль PowerShell');
    expect(ruPrompt).toContain('Живая Лупа');
    expect(ruPrompt).toContain('ПК в домене AD');
    expect(ruPrompt).toContain('на русском языке');

    const enPrompt = buildMentorSystemPrompt('en', 'packet-analyzer', 'Lab LAN with Dell Server');
    expect(enPrompt).toContain('Mentorium');
    expect(enPrompt).toContain('Packet Analyzer');
    expect(enPrompt).toContain('Visual Loupe');
    expect(enPrompt).toContain('Lab LAN with Dell Server');
    expect(enPrompt).toContain('ALWAYS write your entire response in Russian');
  });

  it('extracts fenced PowerShell code blocks for one-click console handoff', () => {
    const md = [
      'Check your routes with:',
      '```powershell',
      'Get-NetRoute -AddressFamily IPv4',
      '```',
      'Lower metric wins.'
    ].join('\n');

    const segments = parseMessageSegments(md);
    expect(segments).toHaveLength(3);
    expect(segments[0].kind).toBe('text');
    expect(segments[1]).toEqual({
      kind: 'code',
      language: 'powershell',
      content: 'Get-NetRoute -AddressFamily IPv4'
    });
    expect(segments[2].kind).toBe('text');
    expect(isConsoleExecutableLanguage('powershell')).toBe(true);
    expect(isConsoleExecutableLanguage('cmd')).toBe(true);
    expect(isConsoleExecutableLanguage('json')).toBe(false);
  });

  it('persists AI Mentor provider settings in SQLite', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sinetx-mentor-ai-test-'));
    try {
      const db = await AppDatabase.open(dir);
      const initial = db.getAiMentorSettingsRaw();
      expect(initial.provider).toBe('gemini');
      expect(initial.model).toBe('gemini-3.5-flash-lite');
      expect(initial.apiKeyEnc).toBe('');

      db.saveAiMentorSettingsRaw({
        provider: 'gemini',
        model: 'gemini-3.8-flash',
        apiKeyEnc: Buffer.from('test-secret', 'utf8').toString('base64'),
        apiKeyEncrypted: false,
        customInstructions: 'My PC is in AD'
      });

      const saved = db.getAiMentorSettingsRaw();
      expect(saved.model).toBe('gemini-3.8-flash');
      expect(saved.customInstructions).toBe('My PC is in AD');
      expect(saved.apiKeyEnc.length).toBeGreaterThan(0);
      expect(saved.updatedAt).toBeTruthy();
      db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('persists Mentor Wiki entries, favorites, chat history sessions, and exports JSONL', async () => {
    expect(BUILTIN_MENTOR_WIKI_ENTRIES.length).toBeGreaterThanOrEqual(15);
    expect(extractWikiTitleFromAnswer('### Что такое ncpa.cpl?\nСуть...')).toBe('Что такое ncpa.cpl?');

    const dir = mkdtempSync(join(tmpdir(), 'sinetx-mentor-wiki-test-'));
    try {
      const db = await AppDatabase.open(dir);
      const initialWiki = db.listMentorWikiEntries();
      expect(initialWiki.length).toBe(BUILTIN_MENTOR_WIKI_ENTRIES.length);

      const created = db.upsertMentorWikiEntry({
        category: 'saved',
        title: 'ncpa.cpl — Network Connections',
        summary: 'Classic Windows adapter panel',
        contentMarkdown: '### ncpa.cpl\nOpens Network Connections.',
        tags: ['ncpa.cpl', 'windows'],
        sourceType: 'chat',
        isFavorite: true
      });
      expect(created.id.startsWith('user-wiki-')).toBe(true);
      expect(db.getMentorKnownTopicTitles()).toContain('ncpa.cpl — Network Connections');

      const promptWithMemory = buildMentorSystemPrompt(
        'ru',
        'windows-tools',
        '',
        db.getMentorKnownTopicTitles()
      );
      expect(promptWithMemory).toContain('ncpa.cpl — Network Connections');

      db.saveMentorChatSession({
        id: 'sess-test-1',
        title: 'What is ncpa.cpl?',
        activePage: 'windows-tools',
        model: 'gemini-3.1-flash-lite',
        totalTokens: 434,
        messages: [
          { id: 'm1', role: 'user', text: 'What is ncpa.cpl?', timestamp: new Date().toISOString() },
          { id: 'm2', role: 'assistant', text: '### ncpa.cpl\nNetwork Connections.', timestamp: new Date().toISOString() }
        ]
      });

      const sessions = db.listMentorChatSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].totalTokens).toBe(434);

      const jsonl = serializeMentorDatasetJsonl(
        db.listAllMentorChatSessionsFull(),
        db.listMentorWikiEntries()
      );
      const parsedLines = jsonl.split('\n').filter(Boolean).map((l) => JSON.parse(l));
      expect(parsedLines.length).toBe(2);

      expect(db.deleteMentorWikiEntry(created.id)).toBe(true);
      expect(db.deleteMentorChatSession('sess-test-1')).toBe(true);
      db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('non-destructively migrates SQLite DB and mentor-media files from sinetx-mentor to mentorium', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mentorium-migration-test-'));
    const legacyDir = join(root, 'sinetx-mentor');
    const targetDir = join(root, 'mentorium');
    try {
      mkdirSync(join(legacyDir, 'mentor-media'), { recursive: true });
      const legacyDb = await AppDatabase.open(legacyDir, undefined, join(legacyDir, 'sinetx-mentor.sqlite'));
      legacyDb.saveAiMentorSettingsRaw({
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        apiKeyEnc: 'encrypted-placeholder',
        apiKeyEncrypted: false,
        customInstructions: 'Keep short'
      });
      legacyDb.upsertMentorWikiEntry({
        category: 'saved',
        title: 'Migrated Wiki Topic',
        contentMarkdown: 'Preserved explanation',
        sourceType: 'chat'
      });
      legacyDb.close();
      writeFileSync(join(legacyDir, 'mentor-media', 'img-1.jpg'), 'fake-jpeg-bytes');

      const res = migrateLegacyUserData(targetDir, 'mentorium.sqlite');
      expect(res.migratedDb).toBe(true);
      expect(res.copiedMediaFiles).toBe(1);

      const migratedDb = await AppDatabase.open(targetDir, undefined, join(targetDir, 'mentorium.sqlite'));
      expect(migratedDb.getAiMentorSettingsRaw().customInstructions).toBe('Keep short');
      expect(migratedDb.getMentorKnownTopicTitles()).toContain('Migrated Wiki Topic');
      migratedDb.close();

      expect(readFileSync(join(targetDir, 'mentor-media', 'img-1.jpg'), 'utf8')).toBe('fake-jpeg-bytes');
      // Original legacy file must remain untouched
      expect(readFileSync(join(legacyDir, 'mentor-media', 'img-1.jpg'), 'utf8')).toBe('fake-jpeg-bytes');

      // Re-running migration must not overwrite existing mentorium.sqlite
      const secondRun = migrateLegacyUserData(targetDir, 'mentorium.sqlite');
      expect(secondRun.migratedDb).toBe(false);
      expect(secondRun.copiedMediaFiles).toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
