import { useEffect, useState } from 'react';
import type { ResolvedTheme, ThemeName } from '../../shared/types';

function readInitialPreference(): ThemeName {
  if (typeof window === 'undefined') return 'light';
  const param = new URLSearchParams(window.location.search).get('pref');
  if (param === 'light' || param === 'dark' || param === 'system') return param;
  const theme = new URLSearchParams(window.location.search).get('theme');
  if (theme === 'light' || theme === 'dark') return theme;
  return 'light';
}

function readInitialSystemDark(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('theme');
  if (param === 'dark') return true;
  if (param === 'light') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/**
 * Manages Light / Dark / System theme preference with zero startup flash.
 * Reads initial state synchronously from the window query parameters passed by
 * the main process and stays in sync with OS theme updates in "system" mode.
 */
export function useThemeMode() {
  const [themePreference, setThemePreference] = useState<ThemeName>(readInitialPreference);
  const [systemDark, setSystemDark] = useState<boolean>(readInitialSystemDark);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    themePreference === 'system' ? (systemDark ? 'dark' : 'light') : themePreference;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.colorScheme = resolvedTheme;
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  return {
    themePreference,
    setThemePreference,
    resolvedTheme,
    setSystemResolved: (resolved: ResolvedTheme) => setSystemDark(resolved === 'dark')
  };
}
