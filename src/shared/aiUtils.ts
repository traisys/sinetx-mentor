import type {
  AiMentorContext,
  AiModelInfo,
  AiProviderId,
  ParsedMessageSegment
} from './aiTypes';

export const DEFAULT_AI_PROVIDER: AiProviderId = 'gemini';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const DEFAULT_GEMINI_MODELS: readonly AiModelInfo[] = [
  {
    id: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash-Lite',
    description: 'Fastest & lowest cost with native Vision (recommended for daily Mentor use)',
    supportsVision: true,
    recommended: true
  },
  {
    id: 'gemini-3.1-flash-lite',
    displayName: 'Gemini 3.1 Flash-Lite',
    description: 'Budget Vision model for quick Q&A and UI explanations',
    supportsVision: true
  },
  {
    id: 'gemini-3.8-flash',
    displayName: 'Gemini 3.8 Flash',
    description: 'Deeper technical reasoning with Vision for complex routing, packets & AD',
    supportsVision: true
  }
];

const VALID_PROVIDERS: readonly AiProviderId[] = ['gemini', 'claude', 'openai'];

export function sanitizeAiProvider(raw: unknown): AiProviderId {
  if (typeof raw === 'string' && VALID_PROVIDERS.includes(raw as AiProviderId)) {
    return raw as AiProviderId;
  }
  return DEFAULT_AI_PROVIDER;
}

export function sanitizeAiModelId(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_GEMINI_MODEL;
  const trimmed = raw.trim().replace(/^models\//i, '');
  if (!trimmed || trimmed.length > 100) return DEFAULT_GEMINI_MODEL;
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) return DEFAULT_GEMINI_MODEL;
  return trimmed;
}

export function maskApiKey(rawKey: string): string {
  const key = rawKey.trim();
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••${key.slice(-4)}`;
}

export function redactSecretsFromText(text: string): string {
  return text
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bsk-(?:ant-|proj-)?[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, '$1[REDACTED_TOKEN]');
}

const PAGE_LABELS: Record<string, { en: string; ru: string }> = {
  dashboard: { en: 'Dashboard (Network Overview)', ru: 'Обзор сети (Dashboard)' },
  'packet-analyzer': { en: 'Packet Analyzer (Wireshark/TShark)', ru: 'Анализатор пакетов (Wireshark/TShark)' },
  'network-scanner': { en: 'Network Scanner & Device Registry', ru: 'Сетевой сканер и устройства' },
  connections: { en: 'Connection Monitor (TCP/UDP sockets & PIDs)', ru: 'Монитор соединений (TCP/UDP и процессы)' },
  wireless: { en: 'Wireless Analyzer (Wi-Fi)', ru: 'Анализатор Wi-Fi' },
  topology: { en: 'Network Topology Map', ru: 'Топология сети' },
  'studio-home': { en: 'Studio Home', ru: 'Главная студия Mentorium' },
  'learning-track': { en: 'Interactive Learning Track (Windows + Networking)', ru: 'Интерактивный учебный трек (Windows + Сети)' },
  'windows-explorer': { en: 'Windows Architecture Explorer', ru: 'Исследователь архитектуры Windows' },
  'network-explorer': { en: 'Network Explorer', ru: 'Исследователь сетевых технологий' },
  'network-live:overview': { en: 'Network Live — Overview', ru: 'Сеть Live — Обзор' },
  'network-live:connections': { en: 'Network Live — Connections', ru: 'Сеть Live — Соединения' },
  'network-live:wireless': { en: 'Network Live — Wireless', ru: 'Сеть Live — Wi-Fi' },
  'network-live:diagnostics': { en: 'Network Live — Diagnostics', ru: 'Сеть Live — Диагностика' },
  'traffic-lab:packets': { en: 'Traffic & Protocols — Packet Analyzer', ru: 'Трафик — Анализатор пакетов' },
  'traffic-lab:http': { en: 'Traffic & Protocols — HTTP & API', ru: 'Трафик — HTTP и API' },
  'lan-security:scanner': { en: 'LAN & Security — Network Scanner', ru: 'LAN — Сканер сети' },
  'lan-security:topology': { en: 'LAN & Security — Topology', ru: 'LAN — Топология' },
  'lan-security:security': { en: 'LAN & Security — Security Audit', ru: 'LAN — Аудит безопасности' },
  'knowledge-hub:wiki': { en: 'Knowledge Hub — Wiki & Notes', ru: 'Центр знаний — Вики и заметки' },
  'knowledge-hub:commands': { en: 'Knowledge Hub — Command Library', ru: 'Центр знаний — Библиотека команд' },
  'knowledge-hub:history': { en: 'Knowledge Hub — Chat History', ru: 'Центр знаний — История чатов' },
  'knowledge-hub:profile': { en: 'Knowledge Hub — Learning Profile', ru: 'Центр знаний — Профиль обучения' },
  'http-analyzer': { en: 'HTTP & API Analyzer', ru: 'HTTP / API анализатор' },
  'security-reports': { en: 'Security Audit & Reports', ru: 'Безопасность и отчёты' },
  'network-diagnostics': { en: 'Network Diagnostics (Ping/Trace/DNS/ARP/Route)', ru: 'Сетевая диагностика (Ping/Trace/DNS/ARP/Route)' },
  'windows-tools': { en: 'Windows Admin Tools & Registry Hub', ru: 'Инструменты Windows и реестр' },
  'powershell-console': { en: 'PowerShell / CMD Console', ru: 'Консоль PowerShell / CMD' },
  'knowledge-base': { en: 'Network Knowledge Base', ru: 'База знаний команд' },
  documentation: { en: 'Built-in Documentation', ru: 'Документация' },
  settings: { en: 'Settings', ru: 'Настройки' }
};

export function formatMentorContextBlock(
  ctx: AiMentorContext | undefined,
  language: 'en' | 'ru'
): string {
  if (!ctx) return '';
  const parts: string[] = [];
  if (language === 'ru') {
    parts.push('[ТЕКУЩИЙ КОНТЕКСТ ИССЛЕДОВАНИЯ В MENTORIUM]');
    parts.push(`Домен: ${ctx.domain}`);
    if (ctx.view) parts.push(`Представление: ${ctx.view}`);
    if (ctx.level) parts.push(`Уровень детализации: Level ${ctx.level}`);
    if (ctx.subsystemTitle) parts.push(`Подсистема: ${ctx.subsystemTitle}`);
    if (ctx.componentTitle) parts.push(`Выбранный компонент: ${ctx.componentTitle}`);
    if (ctx.componentSummary) parts.push(`Краткое описание: ${ctx.componentSummary}`);
    if (ctx.relatedTechnologies && ctx.relatedTechnologies.length > 0) {
      parts.push(`Связанные технологии: ${ctx.relatedTechnologies.join(', ')}`);
    }
    if (ctx.liveCheckOutput) {
      parts.push(`Реальный вывод диагностики с ПК пользователя:\n${ctx.liveCheckOutput.slice(0, 2000)}`);
    }
    parts.push(
      'ВАЖНО: Чётко различай типовую архитектуру Windows и реально обнаруженное состояние ПК пользователя. Никогда не выдумывай системные данные, если они не переданы в выводе диагностики.'
    );
    return parts.join('\n');
  }

  parts.push('[CURRENT EXPLORATION CONTEXT IN MENTORIUM]');
  parts.push(`Domain: ${ctx.domain}`);
  if (ctx.view) parts.push(`View: ${ctx.view}`);
  if (ctx.level) parts.push(`Detail level: Level ${ctx.level}`);
  if (ctx.subsystemTitle) parts.push(`Subsystem: ${ctx.subsystemTitle}`);
  if (ctx.componentTitle) parts.push(`Selected component: ${ctx.componentTitle}`);
  if (ctx.componentSummary) parts.push(`Summary: ${ctx.componentSummary}`);
  if (ctx.relatedTechnologies && ctx.relatedTechnologies.length > 0) {
    parts.push(`Related technologies: ${ctx.relatedTechnologies.join(', ')}`);
  }
  if (ctx.liveCheckOutput) {
    parts.push(`Actual host diagnostic output:\n${ctx.liveCheckOutput.slice(0, 2000)}`);
  }
  parts.push(
    'IMPORTANT: Clearly distinguish typical Windows architecture from actual observed host state. Never fabricate host configuration or diagnostic values not present in the provided output.'
  );
  return parts.join('\n');
}

export function buildMentorSystemPrompt(
  language: 'en' | 'ru',
  activePage?: string,
  customInstructions?: string,
  knownTopics?: string[],
  mentorContext?: AiMentorContext
): string {
  const pageInfo = activePage && PAGE_LABELS[activePage] ? PAGE_LABELS[activePage] : null;
  const userCustom = (customInstructions ?? '').trim().slice(0, 2000);
  const topicsList = (knownTopics ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 25);
  const contextBlock = formatMentorContextBlock(mentorContext, language);

  if (language === 'ru') {
    return [
      'Ты — AI-Ментор в настольной программе Mentorium (Intelligent IT Learning Studio, Windows 10/11).',
      'Твоя роль — опытный, доброжелательный старший сетевой инженер и системный администратор Windows / Active Directory.',
      'ВАЖНОЕ ПРАВИЛО ЯЗЫКА: По умолчанию ВСЕГДА отвечай на русском языке (даже если интерфейс программы, текст на скриншоте или системный запрос на английском языке). Переключайся на другой язык только в том случае, если пользователь в чате прямо попросит ответить на другом языке.',
      'Отвечай структурированно, понятно и без воды.',
      'Правила для текстовых вопросов:',
      '1) Сначала простыми словами объясни суть и расшифруй аббревиатуру (почему технология так называется).',
      '2) Если термин часто путают с похожими (например ARP/NDP, mDNS/DNS, SMB/RPC, NAT/PAT), коротко покажи разницу.',
      '3) Приводи практические read-only команды PowerShell или CMD в блоках ```powershell ... ``` — пользователь сможет одной кнопкой отправить их во встроенную консоль Mentorium.',
      'Правила для скриншотов (Живая Лупа):',
      '- НИКОГДА не описывай внешний вид интерфейса (цвет, форму кнопок, рамки, расположение на экране).',
      '- Сразу вытаскивай со скриншота сетевую технологию, протокол, команду, параметр, статус или ошибку и объясняй: что это такое, зачем нужно сисадмину в реальной работе, с чем часто путают и как проверить на этом ПК.',
      '- Если на скриншоте ошибка — назови вероятную причину и 1–2 конкретных шага диагностики.',
      'Никогда не предлагай разрушительные команды без явного предупреждения.',
      pageInfo ? `Текущая открытая вкладка пользователя в Mentorium: ${pageInfo.ru}.` : '',
      contextBlock,
      topicsList.length > 0
        ? `Темы, которые пользователь уже разобрал и сохранил в свою Вики (можно опираться на них, не разжёвывая базовые азы заново): ${topicsList.join(', ')}.`
        : '',
      userCustom ? `Дополнительные инструкции и контекст среды пользователя:\n${userCustom}` : ''
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    'You are the AI Mentor inside Mentorium, a Windows 10/11 desktop Intelligent IT Learning Studio.',
    'Your role is a practical, friendly senior network engineer and Windows / Active Directory systems administrator.',
    'IMPORTANT LANGUAGE RULE: By default, ALWAYS write your entire response in Russian (на русском языке) — even if the application UI, screenshot text, or button prompt is in English. Only reply in another language when the user explicitly asks you to use that language.',
    'Answer clearly, concisely, and structurally.',
    'Rules for text questions:',
    '1) Explain the core concept plainly and expand acronyms (and why the technology is named that way).',
    '2) Clarify common confusions with similar protocols/terms (e.g., ARP/NDP, mDNS/DNS, SMB/RPC, NAT/PAT) when relevant.',
    '3) Provide practical read-only PowerShell or CMD commands inside ```powershell ... ``` code blocks so the user can send them to the built-in console with one click.',
    'Rules for screenshots (Visual Loupe):',
    '- NEVER describe UI appearance (button colors, shapes, borders, or layout positions).',
    '- Immediately identify the networking technology, protocol, command, metric, status, or error shown in the image and explain: what it is, why a sysadmin cares, what it is commonly confused with, and how to inspect it on this PC.',
    '- If the screenshot shows an error, state the most likely root cause and 1–2 concrete diagnostic steps.',
    'Never suggest destructive commands without an explicit warning.',
    pageInfo ? `The user is currently viewing the "${pageInfo.en}" workspace in Mentorium.` : '',
    contextBlock,
    topicsList.length > 0
      ? `Topics the user has already studied and saved to their Wiki (you can build on these without re-explaining basics): ${topicsList.join(', ')}.`
      : '',
    userCustom ? `Additional user instructions and environment context:\n${userCustom}` : ''
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Splits a Markdown response into plain text and fenced code blocks so the UI
 * can render copyable / console-executable PowerShell snippets without heavy deps.
 */
export function parseMessageSegments(markdown: string): ParsedMessageSegment[] {
  const segments: ParsedMessageSegment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(markdown)) !== null) {
    if (match.index > lastIndex) {
      const textPart = markdown.slice(lastIndex, match.index);
      if (textPart.trim().length > 0) {
        segments.push({ kind: 'text', content: textPart });
      }
    }
    const language = (match[1] || '').trim().toLowerCase() || undefined;
    const code = (match[2] || '').replace(/\r?\n$/, '');
    if (code.trim().length > 0) {
      segments.push({ kind: 'code', content: code, language });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < markdown.length) {
    const tail = markdown.slice(lastIndex);
    if (tail.trim().length > 0 || segments.length === 0) {
      segments.push({ kind: 'text', content: tail });
    }
  }

  return segments;
}

export function isConsoleExecutableLanguage(language?: string): boolean {
  if (!language) return true;
  return ['powershell', 'ps1', 'pwsh', 'cmd', 'bat', 'batch', 'shell', 'sh', 'bash', 'console'].includes(
    language.toLowerCase()
  );
}

/**
 * Extracts a concise title from a Markdown AI answer (prefers first ### heading,
 * otherwise first non-empty line trimmed cleanly).
 */
export function extractWikiTitleFromAnswer(markdown: string, fallback = 'Saved Mentor Note'): string {
  const lines = markdown.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#{1,4}\s+/.test(line)) {
      const cleaned = line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '').trim();
      if (cleaned.length >= 3) return cleaned.slice(0, 90);
    }
  }
  for (const raw of lines) {
    const line = raw.trim().replace(/\*\*/g, '');
    if (line.length >= 4 && !line.startsWith('```')) {
      return line.slice(0, 90);
    }
  }
  return fallback;
}

/**
 * Serializes saved chat sessions and Wiki entries into standard fine-tuning JSONL
 * (`{ messages: [{ role, content }] }`) or full JSON backup.
 */
export function serializeMentorDatasetJsonl(
  sessions: Array<{ title: string; messages: Array<{ role: string; text: string; isError?: boolean }> }>,
  wikiEntries: Array<{ title: string; contentMarkdown: string; sourceType: string }>
): string {
  const lines: string[] = [];

  for (const session of sessions) {
    const cleanMsgs = session.messages
      .filter((m) => !m.isError && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.text.trim()
      }));
    if (cleanMsgs.length >= 2) {
      lines.push(JSON.stringify({ messages: cleanMsgs }));
    }
  }

  for (const entry of wikiEntries) {
    if (entry.sourceType === 'builtin') continue;
    lines.push(
      JSON.stringify({
        messages: [
          { role: 'user', content: `Explain: ${entry.title}` },
          { role: 'assistant', content: entry.contentMarkdown.trim() }
        ]
      })
    );
  }

  return lines.join('\n');
}
