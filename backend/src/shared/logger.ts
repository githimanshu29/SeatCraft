import pino, { type DestinationStream, type Logger } from 'pino';

export type AppLogger = Pick<Logger, 'info' | 'warn' | 'error'>;

/** Creates a structured JSON logger that redacts authorization headers, passwords, and tokens. */
export function createLogger(options?: {
  level?: string;
  destination?: DestinationStream;
}): AppLogger {
  const defaultLevel = options?.destination || process.env.NODE_ENV !== 'test' ? 'info' : 'silent';
  const pinoOptions = {
    level: options?.level ?? defaultLevel,
    redact: {
      paths: [
        'req.headers.authorization',
        'headers.authorization',
        'authorization',
        'req.headers.cookie',
        'headers.cookie',
        'cookie',
        '*.cookie',
        '*.password',
        '*.passwordHash',
        '*.token',
      ],
      censor: '[Redacted]',
    },
  };

  return options?.destination ? pino(pinoOptions, options.destination) : pino(pinoOptions);
}
