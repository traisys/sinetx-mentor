import { describe, expect, it } from 'vitest';
import { DEFAULT_WINDOW_BOUNDS, sanitizeWindowBounds } from '../src/main/windowState';

const primaryDisplay = { x: 0, y: 0, width: 1920, height: 1040 };

describe('sanitizeWindowBounds', () => {
  it('returns default size when no bounds were saved', () => {
    const result = sanitizeWindowBounds(null, [primaryDisplay]);
    expect(result).toEqual({
      width: DEFAULT_WINDOW_BOUNDS.width,
      height: DEFAULT_WINDOW_BOUNDS.height,
      isMaximized: false
    });
  });

  it('preserves valid on-screen bounds and maximized state', () => {
    const saved = { x: 120, y: 80, width: 1200, height: 800, isMaximized: true };
    const result = sanitizeWindowBounds(saved, [primaryDisplay]);
    expect(result).toEqual(saved);
  });

  it('drops off-screen coordinates when a secondary monitor is disconnected', () => {
    const saved = { x: 2400, y: 100, width: 1100, height: 740, isMaximized: false };
    const result = sanitizeWindowBounds(saved, [primaryDisplay]);
    expect(result.x).toBeUndefined();
    expect(result.y).toBeUndefined();
    expect(result.width).toBe(1100);
    expect(result.height).toBe(740);
  });

  it('clamps dimensions below the minimum window size', () => {
    const saved = { x: 50, y: 50, width: 300, height: 200, isMaximized: false };
    const result = sanitizeWindowBounds(saved, [primaryDisplay]);
    expect(result.width).toBe(DEFAULT_WINDOW_BOUNDS.minWidth);
    expect(result.height).toBe(DEFAULT_WINDOW_BOUNDS.minHeight);
  });
});
