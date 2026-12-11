export type ThemeName = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'seatcraft-theme';

/** Reads active theme from DOM, localStorage, or prefers-color-scheme with light fallback. */
export function getCurrentTheme(): ThemeName {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') {
      return attr;
    }
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Blocked storage falls through to system preference.
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  }
  return 'light';
}

/** Applies the chosen theme attribute to <html> and persists it safely in localStorage. */
export function applyTheme(theme: ThemeName): ThemeName {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors in restricted browsing modes.
  }
  return theme;
}

/** Toggles between Matinee (light) and House lights down (dark) themes. */
export function toggleTheme(): ThemeName {
  const next: ThemeName = getCurrentTheme() === 'light' ? 'dark' : 'light';
  return applyTheme(next);
}
