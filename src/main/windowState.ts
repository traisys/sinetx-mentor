import type { BrowserWindow, Rectangle } from 'electron';
import { APP_CONFIG } from '../shared/appConfig';
import type { WindowBounds } from '../shared/types';

export interface WindowDefaults {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
}

export const DEFAULT_WINDOW_BOUNDS: WindowDefaults = {
  width: APP_CONFIG.window.width,
  height: APP_CONFIG.window.height,
  minWidth: APP_CONFIG.window.minWidth,
  minHeight: APP_CONFIG.window.minHeight
};

function isFiniteInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function intersectsVisibleArea(bounds: Rectangle, workArea: Rectangle): boolean {
  const overlapX =
    Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
    Math.max(bounds.x, workArea.x);
  const overlapY =
    Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
    Math.max(bounds.y, workArea.y);
  // Require at least 120x60 px visible on an attached display so the title bar
  // and window controls remain reachable after a monitor change.
  return overlapX >= 120 && overlapY >= 60;
}

/**
 * Validates persisted window bounds against currently connected displays.
 * Pure helper so it can be unit-tested without an Electron process.
 */
export function sanitizeWindowBounds(
  saved: WindowBounds | null,
  workAreas: Rectangle[],
  defaults: WindowDefaults = DEFAULT_WINDOW_BOUNDS
): WindowBounds {
  if (!saved) {
    return { width: defaults.width, height: defaults.height, isMaximized: false };
  }

  const width = Math.max(
    defaults.minWidth,
    isFiniteInt(saved.width) ? Math.round(saved.width) : defaults.width
  );
  const height = Math.max(
    defaults.minHeight,
    isFiniteInt(saved.height) ? Math.round(saved.height) : defaults.height
  );
  const isMaximized = Boolean(saved.isMaximized);

  if (isFiniteInt(saved.x) && isFiniteInt(saved.y) && workAreas.length > 0) {
    const candidate: Rectangle = {
      x: Math.round(saved.x),
      y: Math.round(saved.y),
      width,
      height
    };
    const visible = workAreas.some((area) => intersectsVisibleArea(candidate, area));
    if (visible) {
      return { x: candidate.x, y: candidate.y, width, height, isMaximized };
    }
  }

  return { width, height, isMaximized };
}

export interface WindowBoundsStore {
  setWindowBounds(bounds: WindowBounds): void;
}

/** Tracks resize/move/maximize events and persists normal bounds cleanly. */
export function attachWindowStateTracking(
  window: BrowserWindow,
  store: WindowBoundsStore
): void {
  let timer: NodeJS.Timeout | null = null;

  const persist = () => {
    if (window.isDestroyed()) return;
    const isMaximized = window.isMaximized();
    const rect = isMaximized ? window.getNormalBounds() : window.getBounds();
    try {
      store.setWindowBounds({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        isMaximized
      });
    } catch {
      // Saving window geometry is best effort and must never crash the app.
    }
  };

  const schedulePersist = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(persist, 250);
  };

  window.on('resize', schedulePersist);
  window.on('move', schedulePersist);
  window.on('maximize', persist);
  window.on('unmaximize', persist);
  window.on('close', () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    persist();
  });
}
