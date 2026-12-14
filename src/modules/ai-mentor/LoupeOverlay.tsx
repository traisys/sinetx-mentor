import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  IconButton,
  Paper,
  Typography
} from '@mui/material';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { useI18n } from '../../renderer/i18n';
import type { LoupeCaptureRect, PendingLoupeAttachment } from '../../shared/aiTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

export interface LoupeOverlayProps {
  active: boolean;
  resolvedTheme: ResolvedTheme;
  onCancel: () => void;
  onComplete: (attachment: PendingLoupeAttachment) => void;
}

interface DragState {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

function normalizeRect(drag: DragState, viewportW: number, viewportH: number): LoupeCaptureRect {
  const dx = Math.abs(drag.curX - drag.startX);
  const dy = Math.abs(drag.curY - drag.startY);

  // Single click (< 12px drag): capture a smart box centered around the click point
  if (dx < 12 && dy < 12) {
    const defaultW = Math.min(440, Math.max(220, Math.round(viewportW * 0.36)));
    const defaultH = Math.min(210, Math.max(130, Math.round(viewportH * 0.26)));
    const x = Math.max(0, Math.min(viewportW - defaultW, Math.round(drag.startX - defaultW / 2)));
    const y = Math.max(0, Math.min(viewportH - defaultH, Math.round(drag.startY - defaultH / 2)));
    return { x, y, width: defaultW, height: defaultH };
  }

  const x = Math.max(0, Math.round(Math.min(drag.startX, drag.curX)));
  const y = Math.max(0, Math.round(Math.min(drag.startY, drag.curY)));
  const width = Math.max(32, Math.min(viewportW - x, Math.round(dx)));
  const height = Math.max(32, Math.min(viewportH - y, Math.round(dy)));
  return { x, y, width, height };
}

export function LoupeOverlay({
  active,
  resolvedTheme,
  onCancel,
  onComplete
}: LoupeOverlayProps) {
  const { t } = useI18n();
  const [capturing, setCapturing] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const tokens = THEME_COLORS[resolvedTheme];

  useEffect(() => {
    if (!active) {
      setCapturing(false);
      setDrag(null);
      setErrorText(null);
    }
  }, [active]);

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onCancel]);

  const executeCapture = useCallback(
    async (rect: LoupeCaptureRect) => {
      const api = typeof window !== 'undefined' ? window.bava : undefined;
      if (!api) return;

      // Hide overlay completely before capturePage so the PNG is crystal clear
      setCapturing(true);
      setErrorText(null);

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(resolve, 40);
          });
        });
      });

      try {
        const result = await api.captureLoupeRegion(rect);
        if (result.ok && result.imageBase64 && result.imageDataUrl) {
          onComplete({
            id: `loupe-${Date.now()}`,
            imageBase64: result.imageBase64,
            imageDataUrl: result.imageDataUrl,
            prompt: '',
            resetHistory: true
          });
        } else {
          setErrorText(result.error ?? 'Failed to capture screen region.');
          setCapturing(false);
        }
      } catch (error) {
        setErrorText(error instanceof Error ? error.message : String(error));
        setCapturing(false);
      }
    },
    [onComplete]
  );

  if (!active || capturing) {
    return null;
  }

  const previewRect =
    drag && (Math.abs(drag.curX - drag.startX) >= 8 || Math.abs(drag.curY - drag.startY) >= 8)
      ? {
          left: Math.min(drag.startX, drag.curX),
          top: Math.min(drag.startY, drag.curY),
          width: Math.abs(drag.curX - drag.startX),
          height: Math.abs(drag.curY - drag.startY)
        }
      : null;

  return (
    <Box
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        setDrag({
          startX: e.clientX,
          startY: e.clientY,
          curX: e.clientX,
          curY: e.clientY
        });
      }}
      onMouseMove={(e) => {
        if (!drag) return;
        setDrag((prev) => (prev ? { ...prev, curX: e.clientX, curY: e.clientY } : null));
      }}
      onMouseUp={(e) => {
        if (!drag) return;
        const finalDrag = { ...drag, curX: e.clientX, curY: e.clientY };
        setDrag(null);
        const rect = normalizeRect(finalDrag, window.innerWidth, window.innerHeight);
        void executeCapture(rect);
      }}
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        cursor: 'crosshair',
        userSelect: 'none',
        bgcolor: 'rgba(10, 15, 28, 0.24)'
      }}
    >
      {/* Top guidance pill */}
      <Paper
        elevation={6}
        onMouseDown={(e) => e.stopPropagation()}
        sx={{
          position: 'fixed',
          top: 48,
          left: '50%',
          transform: 'translateX(-50%)',
          px: 2,
          py: 0.75,
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          border: '1px solid',
          borderColor: tokens.primary,
          bgcolor: 'background.paper'
        }}
      >
        <SearchOutlinedIcon sx={{ fontSize: 17, color: 'primary.main' }} />
        <Typography variant="caption" sx={{ fontWeight: 600, fontSize: 12 }}>
          {t('ai.loupe.banner')}
        </Typography>
        <IconButton size="small" onClick={onCancel} sx={{ ml: 0.5, p: 0.25 }}>
          <CloseIcon sx={{ fontSize: 15 }} />
        </IconButton>
      </Paper>

      {errorText && (
        <Alert
          severity="error"
          onClose={() => setErrorText(null)}
          onMouseDown={(e) => e.stopPropagation()}
          sx={{
            position: 'fixed',
            top: 96,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1510
          }}
        >
          {errorText}
        </Alert>
      )}

      {/* Active drag rectangle */}
      {previewRect && (
        <Box
          sx={{
            position: 'fixed',
            left: previewRect.left,
            top: previewRect.top,
            width: previewRect.width,
            height: previewRect.height,
            border: `2px solid ${tokens.accentMagenta}`,
            bgcolor: 'rgba(37, 99, 235, 0.12)',
            boxShadow: `0 0 0 1px ${tokens.primary}`,
            pointerEvents: 'none'
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              right: 4,
              bottom: 4,
              px: 0.65,
              py: 0.15,
              borderRadius: 0.75,
              bgcolor: 'rgba(15, 20, 25, 0.85)',
              color: '#FFFFFF',
              fontSize: 10.5,
              fontFamily: 'monospace'
            }}
          >
            {Math.round(previewRect.width)}×{Math.round(previewRect.height)}
          </Box>
        </Box>
      )}
    </Box>
  );
}
