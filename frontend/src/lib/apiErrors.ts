export interface MappedApiError {
  code: string;
  message: string;
  requestId: string | null;
  fieldErrors: Record<string, string>;
}

/** Compile-only stub replaced during P2 GREEN. */
export function mapApiError(_error: unknown): MappedApiError {
  return {
    code: 'UNKNOWN',
    message: '',
    requestId: null,
    fieldErrors: {},
  };
}
