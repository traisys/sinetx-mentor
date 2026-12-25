import { Box, Stack, Tab, Tabs, Typography } from '@mui/material';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import LibraryBooksOutlinedIcon from '@mui/icons-material/LibraryBooksOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import PsychologyOutlinedIcon from '@mui/icons-material/PsychologyOutlined';
import { useI18n } from '../../renderer/i18n';
import type { MentorChatSessionRecord } from '../../shared/aiTypes';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import type { ResolvedTheme } from '../../shared/types';
import { MentorWikiView } from '../ai-mentor/MentorWikiView';
import { KnowledgeBaseView } from '../knowledge-base/KnowledgeBaseView';

export type KnowledgeHubTab = 'wiki' | 'commands' | 'history' | 'profile';

export interface KnowledgeHubViewProps {
  activeTab: KnowledgeHubTab;
  onTabChange: (tab: KnowledgeHubTab) => void;
  resolvedTheme: ResolvedTheme;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onContinueSession: (session: MentorChatSessionRecord) => void;
  onAskMentorPrompt: (prompt: string) => void;
}

export function KnowledgeHubView({
  activeTab,
  onTabChange,
  resolvedTheme,
  onOpenInConsole,
  onContinueSession,
  onAskMentorPrompt
}: KnowledgeHubViewProps) {
  const { t } = useI18n();

  return (
    <Stack spacing={1.5} sx={{ height: '100%', minHeight: 0 }}>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
          {t('knowledgeHub.title')}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t('knowledgeHub.subtitle')}
        </Typography>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <Tabs
          value={activeTab}
          onChange={(_e, next: KnowledgeHubTab) => onTabChange(next)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ minHeight: 38 }}
        >
          <Tab
            value="wiki"
            icon={<MenuBookOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label={t('knowledgeHub.tab.wiki')}
            sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="commands"
            icon={<LibraryBooksOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label={t('knowledgeHub.tab.commands')}
            sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="history"
            icon={<HistoryOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label={t('knowledgeHub.tab.history')}
            sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="profile"
            icon={<PsychologyOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label={t('knowledgeHub.tab.profile')}
            sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
          />
        </Tabs>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {activeTab === 'commands' ? (
          <KnowledgeBaseView onOpenInConsole={onOpenInConsole} />
        ) : (
          <MentorWikiView
            resolvedTheme={resolvedTheme}
            onOpenInConsole={onOpenInConsole}
            onContinueSession={onContinueSession}
            onAskMentorPrompt={onAskMentorPrompt}
            controlledSubTab={activeTab}
            hideHeader
          />
        )}
      </Box>
    </Stack>
  );
}
