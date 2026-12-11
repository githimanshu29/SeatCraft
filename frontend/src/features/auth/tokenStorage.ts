import type { UserDto } from '../../lib/types';

export interface StoredSession {
  token: string;
  user: UserDto;
}

/** Compile-only stub replaced during P2 GREEN. */
export function loadSession(): StoredSession | null {
  return null;
}

/** Compile-only stub replaced during P2 GREEN. */
export function saveSession(_session: StoredSession): void {}

/** Compile-only stub replaced during P2 GREEN. */
export function clearSession(): void {}
