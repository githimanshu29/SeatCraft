import type { DestinationStream, Logger } from 'pino';

export type AppLogger = Pick<Logger, 'info' | 'warn' | 'error'>;

/** Compile-only stub for structured redacted logger (Gap Slice 2 RED). */
export function createLogger(_options?: {
  level?: string;
  destination?: DestinationStream;
}): AppLogger {
  return {
    info: () => {},
    warn: () => {},
    error: () => {},
  };
}
