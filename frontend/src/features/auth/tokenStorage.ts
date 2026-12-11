import type { UserDto } from '../../lib/types';

export const SESSION_STORAGE_KEY = 'seatcraft-session';

export interface StoredSession {
  token: string;
  user: UserDto;
}

let memorySession: StoredSession | null = null;

function isValidSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.token !== 'string' || candidate.token.length === 0) {
    return false;
  }
  if (typeof candidate.user !== 'object' || candidate.user === null) {
    return false;
  }
  const user = candidate.user as Record<string, unknown>;
  return (
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    (user.role === 'user' || user.role === 'admin')
  );
}

/** Reads the authenticated session from sessionStorage with in-memory fallback. */
export function loadSession(): StoredSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidSession(parsed)) {
        memorySession = parsed;
        return parsed;
      }
    }
  } catch {
    // Blocked or unavailable storage falls back cleanly to memorySession.
  }
  return memorySession;
}

/** Persists the authenticated session in memory and sessionStorage. */
export function saveSession(session: StoredSession): void {
  memorySession = session;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Keep in-memory session even when browser storage rejects writes.
  }
}

/** Clears the stored session from both memory and sessionStorage. */
export function clearSession(): void {
  memorySession = null;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access failures on cleanup.
  }
}
