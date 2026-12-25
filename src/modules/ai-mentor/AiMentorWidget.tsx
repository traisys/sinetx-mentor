import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import CloseIcon from '@mui/icons-material/Close';
import AddCommentOutlinedIcon from '@mui/icons-material/AddCommentOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import CloseFullscreenIcon from '@mui/icons-material/CloseFullscreen';
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined';
import BookmarkAddedIcon from '@mui/icons-material/BookmarkAdded';
import { useI18n } from '../../renderer/i18n';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH
} from '../../renderer/shell/Sidebar';
import { APP_CONFIG } from '../../shared/appConfig';
import type {
  AiChatMessage,
  AiMentorContext,
  AiMentorSettingsView,
  AiTokenUsage,
  MentorChatSessionRecord,
  PendingLoupeAttachment
} from '../../shared/aiTypes';
import { extractWikiTitleFromAnswer } from '../../shared/aiUtils';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { MentorMarkdown } from './MentorMarkdown';
import { AiMentorFloatingDock } from './AiMentorFloatingDock';

export interface AiMentorWidgetProps {
  aiSettings: AiMentorSettingsView | null;
  activePage: string;
  mentorContext?: AiMentorContext;
  resolvedTheme: ResolvedTheme;
  sidebarCollapsed: boolean;
  loupeActive: boolean;
  pendingLoupe: PendingLoupeAttachment | null;
  restoreSession: MentorChatSessionRecord | null;
  pendingPrompt: { id: string; text: string } | null;
  onConsumePendingLoupe: () => void;
  onConsumeRestoreSession: () => void;
  onConsumePendingPrompt: () => void;
  onStartLoupe: () => void;
  onOpenSettings: () => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
}

function createSessionId(): string {
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function AiMentorWidget({
  aiSettings,
  activePage,
  mentorContext,
  resolvedTheme,
  sidebarCollapsed,
  loupeActive,
  pendingLoupe,
  restoreSession,
  pendingPrompt,
  onConsumePendingLoupe,
  onConsumeRestoreSession,
  onConsumePendingPrompt,
  onStartLoupe,
  onOpenSettings,
  onOpenInConsole
}: AiMentorWidgetProps) {
  const { language, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [sessionId, setSessionId] = useState<string>(createSessionId);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [pastedImage, setPastedImage] = useState<{
    imageBase64: string;
    imageDataUrl: string;
    mimeType: string;
  } | null>(null);
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [savedWikiMsgIds, setSavedWikiMsgIds] = useState<Set<string>>(new Set());
  const [sessionUsage, setSessionUsage] = useState<AiTokenUsage>({
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0
  });

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const processedLoupeIdRef = useRef<string | null>(null);
  const processedPromptIdRef = useRef<string | null>(null);
  const prevPageRef = useRef(activePage);
  const tokens = THEME_COLORS[resolvedTheme];
  const hasKey = Boolean(aiSettings?.hasApiKey);

  useEffect(() => {
    if (prevPageRef.current !== activePage) {
      prevPageRef.current = activePage;
      if (expanded) {
        setExpanded(false);
      }
    }
  }, [activePage, expanded]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending, expanded]);

  const handleResetChat = useCallback(() => {
    setSessionId(createSessionId());
    setMessages([]);
    setPastedImage(null);
    setSavedWikiMsgIds(new Set());
    setSessionUsage({ promptTokens: 0, outputTokens: 0, totalTokens: 0 });
  }, []);

  const persistSession = useCallback(
    (
      id: string,
      allMessages: AiChatMessage[],
      totalTok: number,
      modelName: string
    ) => {
      const api = typeof window !== 'undefined' ? window.bava : undefined;
      if (!api || allMessages.length === 0) return;
      const firstAssistant = allMessages.find((m) => m.role === 'assistant' && !m.isError);
      const firstUser = allMessages.find((m) => m.role === 'user');
      const title = firstAssistant
        ? extractWikiTitleFromAnswer(firstAssistant.text, firstUser?.text.slice(0, 70) || 'AI Mentor Chat')
        : (firstUser?.text.slice(0, 70) || 'AI Mentor Chat');

      void api
        .saveMentorHistorySession({
          id,
          title,
          activePage,
          model: modelName,
          totalTokens: totalTok,
          messages: allMessages.filter((m) => !m.isError)
        })
        .catch(() => undefined);
    },
    [activePage]
  );

  const sendMessagePayload = useCallback(
    async (opts: {
      text: string;
      imageBase64?: string;
      imageDataUrl?: string;
      imageMimeType?: string;
      baseHistory: AiChatMessage[];
      targetSessionId: string;
      currentTotalTokens: number;
    }) => {
      const api = typeof window !== 'undefined' ? window.bava : undefined;
      const text = opts.text.trim();
      if ((!text && !opts.imageBase64) || !api) return;

      const effectiveText = text || t('ai.loupe.promptExplain');
      const userMsg: AiChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: text || t('ai.loupe.actionExplain'),
        imageDataUrl: opts.imageDataUrl,
        timestamp: new Date().toISOString()
      };

      const nextHistory = [...opts.baseHistory, userMsg];
      setMessages(nextHistory);
      setInput('');
      setPastedImage(null);
      setSending(true);

      try {
        const payloadMessages = nextHistory
          .filter((m) => !m.isError)
          .map((m, idx, arr) => {
            const isLatest = idx === arr.length - 1;
            return {
              role: m.role,
              text: isLatest ? effectiveText : m.text,
              imageBase64: isLatest ? opts.imageBase64 : undefined,
              imageMimeType:
                isLatest && opts.imageBase64 ? (opts.imageMimeType ?? 'image/png') : undefined
            };
          });

        const res = await api.sendAiChat({
          messages: payloadMessages,
          activePage,
          language,
          mentorContext
        });

        if (res.ok && res.reply) {
          const botMsg: AiChatMessage = {
            id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            text: res.reply,
            timestamp: new Date().toISOString(),
            model: res.model,
            usage: res.usage
          };
          const completedMessages = [...nextHistory, botMsg];
          setMessages(completedMessages);
          const addedTotal = res.usage?.totalTokens ?? 0;
          const nextTotalTokens = opts.currentTotalTokens + addedTotal;
          if (res.usage) {
            setSessionUsage((prev) => ({
              promptTokens: prev.promptTokens + (res.usage?.promptTokens ?? 0),
              outputTokens: prev.outputTokens + (res.usage?.outputTokens ?? 0),
              totalTokens: prev.totalTokens + addedTotal
            }));
          }
          persistSession(
            opts.targetSessionId,
            completedMessages,
            nextTotalTokens,
            res.model ?? aiSettings?.model ?? ''
          );
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${Date.now()}`,
              role: 'assistant',
              text: res.error ?? 'Unknown AI Mentor error.',
              timestamp: new Date().toISOString(),
              isError: true
            }
          ]);
        }
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: error instanceof Error ? error.message : String(error),
            timestamp: new Date().toISOString(),
            isError: true
          }
        ]);
      } finally {
        setSending(false);
      }
    },
    [activePage, aiSettings?.model, language, mentorContext, persistSession, t]
  );

  // Consume Visual Loupe capture directly inside the chat
  useEffect(() => {
    if (!pendingLoupe || processedLoupeIdRef.current === pendingLoupe.id) return;
    processedLoupeIdRef.current = pendingLoupe.id;
    setOpen(true);
    onConsumePendingLoupe();

    if (pendingLoupe.resetHistory) {
      setSessionId(createSessionId());
      setMessages([]);
      setSavedWikiMsgIds(new Set());
      setSessionUsage({ promptTokens: 0, outputTokens: 0, totalTokens: 0 });
    }

    setPastedImage({
      imageBase64: pendingLoupe.imageBase64,
      imageDataUrl: pendingLoupe.imageDataUrl,
      mimeType: 'image/png'
    });

    setTimeout(() => inputRef.current?.focus(), 60);
  }, [onConsumePendingLoupe, pendingLoupe]);

  // Restore a saved session from History tab ("Continue in Chat")
  useEffect(() => {
    if (!restoreSession) return;
    setSessionId(restoreSession.id);
    setMessages(restoreSession.messages);
    setSessionUsage({
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: restoreSession.totalTokens
    });
    setPastedImage(null);
    setOpen(true);
    setExpanded(true);
    onConsumeRestoreSession();
  }, [onConsumeRestoreSession, restoreSession]);

  // Handle "Ask Mentor More" from Wiki tab
  useEffect(() => {
    if (!pendingPrompt || processedPromptIdRef.current === pendingPrompt.id) return;
    processedPromptIdRef.current = pendingPrompt.id;
    const freshId = createSessionId();
    setSessionId(freshId);
    setMessages([]);
    setSessionUsage({ promptTokens: 0, outputTokens: 0, totalTokens: 0 });
    setOpen(true);
    onConsumePendingPrompt();
    if (hasKey) {
      void sendMessagePayload({
        text: pendingPrompt.text,
        baseHistory: [],
        targetSessionId: freshId,
        currentTotalTokens: 0
      });
    } else {
      setInput(pendingPrompt.text);
    }
  }, [hasKey, onConsumePendingPrompt, pendingPrompt, sendMessagePayload]);

  const handleSendText = useCallback(
    async (rawText: string) => {
      if (sending) return;
      await sendMessagePayload({
        text: rawText,
        imageBase64: pastedImage?.imageBase64,
        imageDataUrl: pastedImage?.imageDataUrl,
        imageMimeType: pastedImage?.mimeType,
        baseHistory: messages,
        targetSessionId: sessionId,
        currentTotalTokens: sessionUsage.totalTokens
      });
    },
    [messages, pastedImage, sendMessagePayload, sending, sessionId, sessionUsage.totalTokens]
  );

  const handleSaveMessageToWiki = useCallback(
    async (msg: AiChatMessage) => {
      const api = typeof window !== 'undefined' ? window.bava : undefined;
      if (!api || savedWikiMsgIds.has(msg.id)) return;
      const title = extractWikiTitleFromAnswer(msg.text, 'Saved Mentor Explanation');
      // Find the closest preceding user message with a Loupe/pasted screenshot
      const msgIdx = messages.findIndex((m) => m.id === msg.id);
      let sourceImageUrl: string | undefined;
      for (let i = msgIdx - 1; i >= 0; i -= 1) {
        if (messages[i].role === 'user' && messages[i].imageDataUrl) {
          sourceImageUrl = messages[i].imageDataUrl;
          break;
        }
      }
      try {
        await api.upsertMentorWiki({
          category: 'saved',
          title,
          summary: msg.text.replace(/[#*`]/g, '').trim().slice(0, 180),
          contentMarkdown: msg.text,
          tags: [activePage, 'ai-mentor'].filter(Boolean),
          sourceType: 'chat',
          isFavorite: true,
          imageDataUrl: sourceImageUrl
        });
        setSavedWikiMsgIds((prev) => new Set(prev).add(msg.id));
      } catch {
        // ignore
      }
    },
    [activePage, messages, savedWikiMsgIds]
  );

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const commaIdx = dataUrl.indexOf(',');
          if (commaIdx > 0) {
            setPastedImage({
              imageBase64: dataUrl.slice(commaIdx + 1),
              imageDataUrl: dataUrl,
              mimeType: file.type || 'image/png'
            });
          }
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  }, []);

  const handleConsoleHandoff = useCallback(
    (payload: ConsolePrefillPayload) => {
      setExpanded(false);
      onOpenInConsole(payload);
    },
    [onOpenInConsole]
  );

  if (loupeActive) {
    return null;
  }

  if (!open) {
    return (
      <AiMentorFloatingDock
        hasKey={hasKey}
        resolvedTheme={resolvedTheme}
        onStartLoupe={onStartLoupe}
        onOpenChat={() => setOpen(true)}
      />
    );
  }

  const sidebarWidth = sidebarCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <>
      <Paper
        elevation={expanded ? 4 : 10}
        sx={
          expanded
            ? {
                position: 'fixed',
                left: sidebarWidth,
                top: APP_CONFIG.window.titleBarHeight,
                right: 0,
                bottom: 28,
                zIndex: 1250,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                borderRadius: 0,
                borderLeft: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.default'
              }
            : {
                position: 'fixed',
                right: 18,
                bottom: 36,
                zIndex: 1300,
                width: 356,
                maxWidth: 'calc(100vw - 32px)',
                height: 430,
                maxHeight: 'calc(100vh - 90px)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor:
                  resolvedTheme === 'dark'
                    ? 'rgba(56, 139, 253, 0.32)'
                    : 'rgba(27, 111, 238, 0.25)',
                bgcolor: 'background.paper',
                boxShadow:
                  resolvedTheme === 'dark'
                    ? '0 16px 40px rgba(0, 0, 0, 0.65)'
                    : '0 14px 36px rgba(15, 23, 42, 0.18)'
              }
        }
      >
        {/* Header */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            px: expanded ? 2.5 : 1.35,
            py: expanded ? 1.1 : 0.85,
            borderBottom: '1px solid',
            borderColor: 'divider',
            background:
              resolvedTheme === 'dark'
                ? 'linear-gradient(90deg, rgba(27,111,238,0.18) 0%, rgba(217,38,169,0.16) 100%)'
                : 'linear-gradient(90deg, rgba(27,111,238,0.09) 0%, rgba(217,38,169,0.08) 100%)'
          }}
        >
          <Stack direction="row" spacing={0.85} alignItems="center" sx={{ minWidth: 0 }}>
            <SmartToyOutlinedIcon sx={{ fontSize: 19, color: 'primary.main' }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: 13 }} noWrap>
              {t('ai.title')}
            </Typography>
            {aiSettings?.model && (
              <Chip
                size="small"
                label={aiSettings.model}
                variant="outlined"
                sx={{
                  height: 20,
                  fontSize: 10,
                  maxWidth: expanded ? 240 : 128,
                  '& .MuiChip-label': { px: 0.7 }
                }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={0.2} alignItems="center">
            <Tooltip title={t('ai.chat.loupeButton')}>
              <IconButton size="small" color="secondary" onClick={onStartLoupe}>
                <SearchOutlinedIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('ai.chat.newChat')}>
              <IconButton
                size="small"
                onClick={handleResetChat}
                disabled={sending || (messages.length === 0 && !pastedImage)}
              >
                <AddCommentOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title={expanded ? t('ai.chat.compact') : t('ai.chat.expand')}>
              <IconButton size="small" onClick={() => setExpanded((prev) => !prev)}>
                {expanded ? (
                  <CloseFullscreenIcon sx={{ fontSize: 16 }} />
                ) : (
                  <OpenInFullIcon sx={{ fontSize: 15 }} />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title={t('ai.chat.openSettings')}>
              <IconButton
                size="small"
                onClick={() => {
                  setExpanded(false);
                  onOpenSettings();
                }}
              >
                <SettingsOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('ai.chat.close')}>
              <IconButton
                size="small"
                onClick={() => {
                  setExpanded(false);
                  setOpen(false);
                }}
              >
                <CloseIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        {/* Messages Viewport */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            px: expanded ? 3 : 1.35,
            py: expanded ? 2 : 1.1
          }}
        >
          <Box
            sx={{
              maxWidth: expanded ? 860 : '100%',
              mx: 'auto',
              minHeight: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.25
            }}
          >
            {!hasKey ? (
              <Box
                sx={{
                  m: 'auto',
                  p: 2,
                  maxWidth: 340,
                  borderRadius: 2,
                  border: '1px dashed',
                  borderColor: 'divider',
                  textAlign: 'center'
                }}
              >
                <SmartToyOutlinedIcon sx={{ fontSize: 32, color: 'primary.main', mb: 0.75 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  {t('ai.chat.notConfiguredTitle')}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                  {t('ai.chat.notConfiguredDesc')}
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<SettingsOutlinedIcon sx={{ fontSize: 15 }} />}
                  onClick={() => {
                    setExpanded(false);
                    onOpenSettings();
                  }}
                >
                  {t('ai.chat.goToSettings')}
                </Button>
              </Box>
            ) : messages.length === 0 ? (
              <Stack spacing={1.1} sx={{ my: 'auto', maxWidth: 460, mx: 'auto', width: '100%' }}>
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', px: 1 }}>
                  {t('ai.chat.welcome')}
                </Typography>
                {!pastedImage && (
                  <Stack spacing={0.65}>
                    {[t('ai.chat.quick1'), t('ai.chat.quick2'), t('ai.chat.quick3')].map(
                      (prompt) => (
                        <Button
                          key={prompt}
                          size="small"
                          variant="outlined"
                          onClick={() => void handleSendText(prompt)}
                          sx={{
                            justifyContent: 'flex-start',
                            textAlign: 'left',
                            textTransform: 'none',
                            fontSize: 12,
                            py: 0.6,
                            px: 1.15,
                            borderColor: 'divider',
                            color: 'text.primary'
                          }}
                        >
                          {prompt}
                        </Button>
                      )
                    )}
                  </Stack>
                )}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ textAlign: 'center', fontSize: 11, pt: 0.25 }}
                >
                  {t('ai.chat.pasteImageHint')}
                </Typography>
              </Stack>
            ) : (
              messages.map((msg) => {
                if (msg.isError) {
                  return (
                    <Alert key={msg.id} severity="error" sx={{ py: 0.5, fontSize: 12 }}>
                      {msg.text}
                    </Alert>
                  );
                }
                const isUser = msg.role === 'user';
                const isSavedToWiki = savedWikiMsgIds.has(msg.id);

                return (
                  <Box
                    key={msg.id}
                    sx={{
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: expanded ? '82%' : '93%',
                      px: expanded ? 1.75 : 1.25,
                      py: expanded ? 1.1 : 0.85,
                      borderRadius: 2,
                      bgcolor: isUser
                        ? resolvedTheme === 'dark'
                          ? 'rgba(56, 139, 253, 0.22)'
                          : 'rgba(27, 111, 238, 0.12)'
                        : resolvedTheme === 'dark'
                          ? 'rgba(255, 255, 255, 0.04)'
                          : 'rgba(15, 23, 42, 0.04)',
                      border: '1px solid',
                      borderColor: isUser
                        ? resolvedTheme === 'dark'
                          ? 'rgba(56, 139, 253, 0.4)'
                          : 'rgba(27, 111, 238, 0.28)'
                        : 'divider'
                    }}
                  >
                    <Stack spacing={0.75}>
                      {msg.imageDataUrl && (
                        <Box
                          component="img"
                          src={msg.imageDataUrl}
                          alt="Captured region"
                          onClick={() => setZoomedImageUrl(msg.imageDataUrl ?? null)}
                          sx={{
                            maxWidth: '100%',
                            maxHeight: expanded ? 240 : 130,
                            objectFit: 'contain',
                            borderRadius: 1,
                            border: '1px solid',
                            borderColor: 'divider',
                            cursor: 'zoom-in',
                            bgcolor: resolvedTheme === 'dark' ? '#0B0F17' : '#FFFFFF'
                          }}
                        />
                      )}
                      {isUser ? (
                        <Typography
                          variant="body2"
                          sx={{
                            fontSize: expanded ? 13.5 : 12.5,
                            lineHeight: 1.55,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word'
                          }}
                        >
                          {msg.text}
                        </Typography>
                      ) : (
                        <>
                          <MentorMarkdown
                            content={msg.text}
                            resolvedTheme={resolvedTheme}
                            fontSize={expanded ? 13.5 : 12.5}
                            onOpenInConsole={handleConsoleHandoff}
                          />
                          <Stack direction="row" justifyContent="flex-end" sx={{ pt: 0.25 }}>
                            <Button
                              size="small"
                              variant={isSavedToWiki ? 'outlined' : 'text'}
                              color={isSavedToWiki ? 'success' : 'secondary'}
                              disabled={isSavedToWiki}
                              startIcon={
                                isSavedToWiki ? (
                                  <BookmarkAddedIcon sx={{ fontSize: 14 }} />
                                ) : (
                                  <BookmarkAddOutlinedIcon sx={{ fontSize: 14 }} />
                                )
                              }
                              onClick={() => void handleSaveMessageToWiki(msg)}
                              sx={{
                                minWidth: 0,
                                px: 0.85,
                                py: 0.15,
                                fontSize: 11,
                                textTransform: 'none'
                              }}
                            >
                              {isSavedToWiki ? t('ai.chat.savedToWiki') : t('ai.chat.saveToWiki')}
                            </Button>
                          </Stack>
                        </>
                      )}
                    </Stack>
                  </Box>
                );
              })
            )}

            {sending && (
              <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 0.5 }}>
                <CircularProgress size={14} />
                <Typography variant="caption" color="text.secondary">
                  {t('ai.chat.thinking')}
                </Typography>
              </Stack>
            )}
            <div ref={scrollEndRef} />
          </Box>
        </Box>

        {/* Input & Attachment Footer */}
        <Box
          sx={{
            px: expanded ? 3 : 1.25,
            py: expanded ? 1.5 : 1.05,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: expanded ? 'background.paper' : 'transparent'
          }}
        >
          <Box sx={{ maxWidth: expanded ? 860 : '100%', mx: 'auto' }}>
            {pastedImage && (
              <Box
                sx={{
                  mb: 0.85,
                  p: 0.85,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: tokens.primary,
                  bgcolor: resolvedTheme === 'dark' ? '#0B0F17' : '#F4F6FA'
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                  <Box
                    component="img"
                    src={pastedImage.imageDataUrl}
                    alt="Attached screenshot"
                    onClick={() => setZoomedImageUrl(pastedImage.imageDataUrl)}
                    sx={{
                      height: 44,
                      maxWidth: 110,
                      objectFit: 'contain',
                      borderRadius: 0.75,
                      border: '1px solid',
                      borderColor: 'divider',
                      cursor: 'zoom-in'
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ flex: 1, fontSize: 11 }}>
                    {t('ai.loupe.popoverTitle')}
                  </Typography>
                  <Tooltip title={t('ai.chat.removeImage')}>
                    <IconButton size="small" onClick={() => setPastedImage(null)}>
                      <CloseIcon sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Tooltip>
                </Stack>
                <Stack direction="row" spacing={0.6} sx={{ flexWrap: 'wrap', gap: 0.6 }}>
                  <Button
                    size="small"
                    variant="contained"
                    disabled={!hasKey || sending}
                    onClick={() => void handleSendText(t('ai.loupe.promptExplain'))}
                    sx={{ textTransform: 'none', fontSize: 11.5, py: 0.25, px: 1 }}
                  >
                    {t('ai.loupe.actionExplain')}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    disabled={!hasKey || sending}
                    onClick={() => void handleSendText(t('ai.loupe.promptError'))}
                    sx={{ textTransform: 'none', fontSize: 11.5, py: 0.25, px: 1 }}
                  >
                    {t('ai.loupe.actionError')}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!hasKey || sending}
                    onClick={() => void handleSendText(t('ai.loupe.promptPs'))}
                    sx={{ textTransform: 'none', fontSize: 11.5, py: 0.25, px: 1 }}
                  >
                    {t('ai.loupe.actionPs')}
                  </Button>
                </Stack>
              </Box>
            )}

            <Stack direction="row" spacing={0.75} alignItems="flex-end">
              <TextField
                inputRef={inputRef}
                fullWidth
                multiline
                maxRows={4}
                size="small"
                disabled={!hasKey || sending}
                placeholder={
                  pastedImage ? t('ai.loupe.inputPlaceholder') : t('ai.chat.inputPlaceholder')
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendText(input);
                  }
                }}
                sx={{
                  '& .MuiInputBase-root': { fontSize: expanded ? 13 : 12.5 }
                }}
              />
              <Tooltip title={t('ai.chat.send')}>
                <span>
                  <IconButton
                    color="primary"
                    disabled={!hasKey || sending || (!input.trim() && !pastedImage)}
                    onClick={() => void handleSendText(input)}
                    sx={{
                      bgcolor: 'primary.main',
                      color: '#FFFFFF',
                      borderRadius: 1.5,
                      '&:hover': { bgcolor: 'primary.dark' },
                      '&.Mui-disabled': { bgcolor: 'action.disabledBackground' }
                    }}
                  >
                    <SendRoundedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              sx={{ mt: 0.55, fontSize: 10.5 }}
            >
              {sessionUsage.totalTokens > 0
                ? t('ai.chat.tokens', {
                    total: sessionUsage.totalTokens.toLocaleString(),
                    input: sessionUsage.promptTokens.toLocaleString(),
                    output: sessionUsage.outputTokens.toLocaleString()
                  })
                : t('ai.chat.noTokensYet')}
            </Typography>
          </Box>
        </Box>
      </Paper>

      <Dialog
        open={Boolean(zoomedImageUrl)}
        onClose={() => setZoomedImageUrl(null)}
        maxWidth="md"
      >
        <DialogContent sx={{ p: 1, bgcolor: resolvedTheme === 'dark' ? '#0B0F17' : '#F4F6FA' }}>
          {zoomedImageUrl && (
            <Box
              component="img"
              src={zoomedImageUrl}
              alt="Zoomed capture"
              sx={{ maxWidth: '80vw', maxHeight: '80vh', display: 'block' }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
