import { Fragment, type ReactNode, useState } from 'react';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import { useI18n } from '../../renderer/i18n';
import { isConsoleExecutableLanguage, parseMessageSegments } from '../../shared/aiUtils';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import type { ResolvedTheme } from '../../shared/types';

export interface MentorMarkdownProps {
  content: string;
  resolvedTheme: ResolvedTheme;
  fontSize?: number;
  onOpenInConsole?: (payload: ConsolePrefillPayload) => void;
}

function renderInline(text: string, resolvedTheme: ResolvedTheme): ReactNode {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <Box component="strong" key={idx} sx={{ fontWeight: 700 }}>
          {part.slice(2, -2)}
        </Box>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <Box
          component="code"
          key={idx}
          sx={{
            fontFamily: 'Consolas, "Courier New", monospace',
            fontSize: '0.9em',
            px: 0.45,
            py: 0.1,
            borderRadius: 0.75,
            bgcolor:
              resolvedTheme === 'dark'
                ? 'rgba(255, 255, 255, 0.09)'
                : 'rgba(15, 23, 42, 0.08)'
          }}
        >
          {part.slice(1, -1)}
        </Box>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <Box component="em" key={idx}>
          {part.slice(1, -1)}
        </Box>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderTextBlock(text: string, resolvedTheme: ResolvedTheme, fontSize: number): ReactNode {
  const lines = text.split(/\r?\n/);
  return (
    <Stack spacing={0.45}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <Box key={idx} sx={{ height: 4 }} />;
        }
        if (/^---+$/.test(line)) {
          return <Divider key={idx} sx={{ my: 0.6 }} />;
        }
        const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
        if (headingMatch) {
          const level = headingMatch[1].length;
          return (
            <Typography
              key={idx}
              variant={level <= 2 ? 'subtitle1' : 'subtitle2'}
              sx={{
                fontWeight: 700,
                fontSize: level <= 2 ? fontSize + 2 : fontSize + 1,
                mt: idx === 0 ? 0 : 0.6,
                color: 'primary.main'
              }}
            >
              {renderInline(headingMatch[2], resolvedTheme)}
            </Typography>
          );
        }
        const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
        if (bulletMatch) {
          return (
            <Stack key={idx} direction="row" spacing={0.85} alignItems="flex-start" sx={{ pl: 0.75 }}>
              <Typography component="span" sx={{ fontSize, lineHeight: 1.55, color: 'primary.main' }}>
                •
              </Typography>
              <Typography
                variant="body2"
                component="div"
                sx={{ fontSize, lineHeight: 1.55, wordBreak: 'break-word' }}
              >
                {renderInline(bulletMatch[1], resolvedTheme)}
              </Typography>
            </Stack>
          );
        }
        return (
          <Typography
            key={idx}
            variant="body2"
            component="div"
            sx={{ fontSize, lineHeight: 1.58, wordBreak: 'break-word' }}
          >
            {renderInline(rawLine, resolvedTheme)}
          </Typography>
        );
      })}
    </Stack>
  );
}

export function MentorMarkdown({
  content,
  resolvedTheme,
  fontSize = 13,
  onOpenInConsole
}: MentorMarkdownProps) {
  const { t } = useI18n();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const segments = parseMessageSegments(content);

  const handleCopy = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      setTimeout(() => {
        setCopiedIdx((current) => (current === idx ? null : current));
      }, 1500);
    } catch {
      // ignore
    }
  };

  return (
    <Stack spacing={0.85}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return <Box key={idx}>{renderTextBlock(seg.content.trim(), resolvedTheme, fontSize)}</Box>;
        }
        const canRun = Boolean(onOpenInConsole) && isConsoleExecutableLanguage(seg.language);
        return (
          <Box
            key={idx}
            sx={{
              borderRadius: 1.25,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: resolvedTheme === 'dark' ? '#0B0F17' : '#F4F6FA'
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{
                px: 1,
                py: 0.35,
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor:
                  resolvedTheme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)'
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontFamily: 'monospace', fontSize: 10.5 }}
              >
                {seg.language ?? 'code'}
              </Typography>
              <Stack direction="row" spacing={0.5}>
                <Button
                  size="small"
                  variant="text"
                  startIcon={
                    copiedIdx === idx ? (
                      <CheckIcon sx={{ fontSize: 13 }} />
                    ) : (
                      <ContentCopyIcon sx={{ fontSize: 13 }} />
                    )
                  }
                  onClick={() => void handleCopy(seg.content, idx)}
                  sx={{ minWidth: 0, px: 0.6, py: 0.15, fontSize: 10.5, textTransform: 'none' }}
                >
                  {copiedIdx === idx ? t('ai.chat.copied') : t('ai.chat.copyCode')}
                </Button>
                {canRun && onOpenInConsole && (
                  <Button
                    size="small"
                    variant="text"
                    color="secondary"
                    startIcon={<TerminalOutlinedIcon sx={{ fontSize: 13 }} />}
                    onClick={() =>
                      onOpenInConsole({
                        command: seg.content.trim(),
                        shell: seg.language === 'cmd' || seg.language === 'bat' ? 'cmd' : 'powershell',
                        sourceTitle: t('ai.title'),
                        knowledgeId: 'ai-mentor'
                      })
                    }
                    sx={{ minWidth: 0, px: 0.6, py: 0.15, fontSize: 10.5, textTransform: 'none' }}
                  >
                    {t('ai.chat.sendToConsole')}
                  </Button>
                )}
              </Stack>
            </Stack>
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.1,
                overflowX: 'auto',
                fontFamily: 'Consolas, "Courier New", monospace',
                fontSize: Math.max(11.5, fontSize - 1),
                lineHeight: 1.48
              }}
            >
              {seg.content}
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
}
