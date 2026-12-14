import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import WifiTetheringIcon from '@mui/icons-material/WifiTethering';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useI18n } from '../../renderer/i18n';
import type {
  AiMentorSettingsView,
  AiModelInfo,
  AiProviderId
} from '../../shared/aiTypes';
import { DEFAULT_GEMINI_MODELS } from '../../shared/aiUtils';

export interface AiMentorSettingsCardProps {
  aiSettings: AiMentorSettingsView | null;
  onAiSettingsUpdated: (next: AiMentorSettingsView) => void;
}

export function AiMentorSettingsCard({
  aiSettings,
  onAiSettingsUpdated
}: AiMentorSettingsCardProps) {
  const { t } = useI18n();
  const [aiProviderDraft, setAiProviderDraft] = useState<AiProviderId>(
    aiSettings?.provider ?? 'gemini'
  );
  const [aiModelDraft, setAiModelDraft] = useState<string>(
    aiSettings?.model ?? 'gemini-3.5-flash-lite'
  );
  const [aiKeyDraft, setAiKeyDraft] = useState('');
  const [aiInstructionsDraft, setAiInstructionsDraft] = useState(
    aiSettings?.customInstructions ?? ''
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiModels, setAiModels] = useState<AiModelInfo[]>([...DEFAULT_GEMINI_MODELS]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiModelsLoading, setAiModelsLoading] = useState(false);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    severity: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (aiSettings) {
      setAiProviderDraft(aiSettings.provider);
      setAiModelDraft(aiSettings.model);
      setAiInstructionsDraft(aiSettings.customInstructions ?? '');
    }
  }, [aiSettings]);

  const handleSaveAiSettings = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setAiBusy(true);
    setAiFeedback(null);
    try {
      const updated = await api.saveAiMentorSettings({
        provider: aiProviderDraft,
        model: aiModelDraft,
        apiKey: aiKeyDraft.trim() ? aiKeyDraft.trim() : undefined,
        customInstructions: aiInstructionsDraft
      });
      onAiSettingsUpdated(updated);
      setAiKeyDraft('');
      setAiFeedback({ severity: 'success', text: t('ai.settings.savedBanner') });
    } catch (error) {
      setAiFeedback({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setAiBusy(false);
    }
  };

  const handleClearAiKey = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setAiBusy(true);
    setAiFeedback(null);
    try {
      const updated = await api.saveAiMentorSettings({ clearApiKey: true });
      onAiSettingsUpdated(updated);
      setAiKeyDraft('');
      setAiFeedback({ severity: 'info', text: t('ai.settings.clearedBanner') });
    } catch (error) {
      setAiFeedback({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setAiBusy(false);
    }
  };

  const handleLoadAiModels = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setAiModelsLoading(true);
    setAiFeedback(null);
    try {
      if (aiKeyDraft.trim()) {
        const updated = await api.saveAiMentorSettings({
          provider: aiProviderDraft,
          model: aiModelDraft,
          apiKey: aiKeyDraft.trim()
        });
        onAiSettingsUpdated(updated);
        setAiKeyDraft('');
      }
      const res = await api.listAiModels();
      setAiModels(res.models);
      if (res.ok) {
        if (res.models.length > 0 && !res.models.some((m) => m.id === aiModelDraft)) {
          setAiModelDraft(res.models[0].id);
        }
        setAiFeedback({
          severity: 'success',
          text: t('ai.settings.modelsLoaded', { count: res.models.length })
        });
      } else {
        setAiFeedback({ severity: 'error', text: res.error ?? 'Failed to load models.' });
      }
    } catch (error) {
      setAiFeedback({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setAiModelsLoading(false);
    }
  };

  const handleTestAiConnection = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    setAiTesting(true);
    setAiFeedback(null);
    try {
      const updated = await api.saveAiMentorSettings({
        provider: aiProviderDraft,
        model: aiModelDraft,
        apiKey: aiKeyDraft.trim() ? aiKeyDraft.trim() : undefined,
        customInstructions: aiInstructionsDraft
      });
      onAiSettingsUpdated(updated);
      setAiKeyDraft('');

      const res = await api.testAiConnection();
      setAiFeedback({
        severity: res.ok ? 'success' : 'error',
        text: res.ok ? res.message : (res.error ?? res.message)
      });
    } catch (error) {
      setAiFeedback({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setAiTesting(false);
    }
  };

  const modelChoices: AiModelInfo[] = aiModels.some((m) => m.id === aiModelDraft)
    ? aiModels
    : [{ id: aiModelDraft, displayName: aiModelDraft }, ...aiModels];

  return (
    <Card>
      <CardContent>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.75 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <SmartToyOutlinedIcon sx={{ fontSize: 20, color: 'primary.main' }} />
            <Typography variant="subtitle2">{t('ai.settings.title')}</Typography>
          </Stack>
          <Chip
            size="small"
            icon={
              aiSettings?.hasApiKey ? (
                <CheckCircleOutlineIcon sx={{ fontSize: 14 }} />
              ) : (
                <ErrorOutlineIcon sx={{ fontSize: 14 }} />
              )
            }
            label={
              aiSettings?.hasApiKey
                ? t('ai.settings.statusConnected')
                : t('ai.settings.statusMissing')
            }
            color={aiSettings?.hasApiKey ? 'success' : 'warning'}
            variant="outlined"
            sx={{ height: 22 }}
          />
        </Stack>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
          {t('ai.settings.subtitle')}
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={1.75}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1.4fr' },
              gap: 1.5
            }}
          >
            <FormControl size="small" fullWidth>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('ai.settings.provider')}
              </Typography>
              <Select
                value={aiProviderDraft}
                onChange={(e) => setAiProviderDraft(e.target.value as AiProviderId)}
              >
                <MenuItem value="gemini">{t('ai.settings.providerGemini')}</MenuItem>
                <MenuItem value="claude" disabled>
                  {t('ai.settings.providerClaudeSoon')}
                </MenuItem>
                <MenuItem value="openai" disabled>
                  {t('ai.settings.providerOpenAiSoon')}
                </MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('ai.settings.model')}
              </Typography>
              <Stack direction="row" spacing={1}>
                <Select
                  fullWidth
                  size="small"
                  value={aiModelDraft}
                  onChange={(e) => setAiModelDraft(String(e.target.value))}
                >
                  {modelChoices.map((m) => (
                    <MenuItem key={m.id} value={m.id}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ width: '100%' }}>
                        <span>{m.id}</span>
                        {m.recommended && (
                          <Chip
                            size="small"
                            label={t('ai.settings.recommended')}
                            color="primary"
                            variant="outlined"
                            sx={{ height: 18, fontSize: 10 }}
                          />
                        )}
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={aiModelsLoading || aiBusy}
                  startIcon={
                    aiModelsLoading ? (
                      <CircularProgress size={14} />
                    ) : (
                      <RefreshIcon fontSize="small" />
                    )
                  }
                  onClick={() => void handleLoadAiModels()}
                  sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  {aiModelsLoading ? t('ai.settings.loadingModels') : t('ai.settings.loadModels')}
                </Button>
              </Stack>
            </FormControl>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
              {t('ai.settings.apiKey')}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                size="small"
                fullWidth
                type={showApiKey ? 'text' : 'password'}
                value={aiKeyDraft}
                onChange={(e) => setAiKeyDraft(e.target.value)}
                placeholder={t('ai.settings.apiKeyPlaceholder')}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowApiKey((v) => !v)} edge="end">
                        {showApiKey ? (
                          <VisibilityOffOutlinedIcon fontSize="small" />
                        ) : (
                          <VisibilityOutlinedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
              <Button
                size="small"
                variant="contained"
                disabled={aiBusy || aiTesting}
                onClick={() => void handleSaveAiSettings()}
                sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              >
                {t('ai.settings.saveKey')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="secondary"
                disabled={aiTesting || aiBusy}
                startIcon={
                  aiTesting ? (
                    <CircularProgress size={14} />
                  ) : (
                    <WifiTetheringIcon fontSize="small" />
                  )
                }
                onClick={() => void handleTestAiConnection()}
                sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              >
                {aiTesting ? t('ai.settings.testing') : t('ai.settings.testConnection')}
              </Button>
              {aiSettings?.hasApiKey && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  disabled={aiBusy || aiTesting}
                  startIcon={<DeleteOutlineIcon fontSize="small" />}
                  onClick={() => void handleClearAiKey()}
                  sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  {t('ai.settings.clearKey')}
                </Button>
              )}
            </Stack>
            {aiSettings?.hasApiKey && (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                {t('ai.settings.apiKeySavedHint', {
                  masked: aiSettings.apiKeyMasked,
                  storage: aiSettings.encryptionAvailable
                    ? t('ai.settings.storageEncrypted')
                    : t('ai.settings.storageLocal')
                })}
              </Typography>
            )}
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
              {t('ai.settings.customInstructions')}
            </Typography>
            <TextField
              size="small"
              fullWidth
              multiline
              minRows={2}
              maxRows={5}
              value={aiInstructionsDraft}
              onChange={(e) => setAiInstructionsDraft(e.target.value)}
              placeholder={t('ai.settings.customInstructionsPlaceholder')}
              sx={{ '& .MuiInputBase-root': { fontSize: 12.5 } }}
            />
          </Box>

          {aiFeedback && (
            <Alert severity={aiFeedback.severity} onClose={() => setAiFeedback(null)} sx={{ py: 0.4 }}>
              {aiFeedback.text}
            </Alert>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
