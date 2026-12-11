export type ThemeName = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'seatcraft-theme';

/** Compile-only theme stub replaced during P4 GREEN. */
export function getCurrentTheme(): ThemeName {
  return 'light';
}

/** Compile-only theme stub replaced during P4 GREEN. */
export function toggleTheme(): ThemeName {
  return 'light';
}
