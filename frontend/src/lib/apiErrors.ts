import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { ApiErrorEnvelope } from './types';

export interface MappedApiError {
  code: string;
  message: string;
  requestId: string | null;
  fieldErrors: Record<string, string>;
}

const NETWORK_MESSAGE = 'Unable to reach Seatcraft. Check your connection and retry.';
const FALLBACK_MESSAGE = 'Something went wrong. Try again.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFetchBaseQueryError(error: unknown): error is FetchBaseQueryError {
  return isRecord(error) && 'status' in error;
}

function extractFieldErrors(details: unknown): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (!Array.isArray(details)) {
    return fieldErrors;
  }
  for (const item of details) {
    if (
      isRecord(item) &&
      typeof item.field === 'string' &&
      typeof item.message === 'string' &&
      item.field.length > 0 &&
      !(item.field in fieldErrors)
    ) {
      fieldErrors[item.field] = item.message;
    }
  }
  return fieldErrors;
}

/** Maps an RTK Query or backend error payload into UI message, requestId (5xx only), and fields. */
export function mapApiError(error: unknown): MappedApiError {
  if (!isFetchBaseQueryError(error)) {
    return {
      code: 'UNKNOWN',
      message: error instanceof Error && error.message ? error.message : FALLBACK_MESSAGE,
      requestId: null,
      fieldErrors: {},
    };
  }

  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
    return {
      code: 'NETWORK_ERROR',
      message: NETWORK_MESSAGE,
      requestId: null,
      fieldErrors: {},
    };
  }

  const httpStatus = typeof error.status === 'number' ? error.status : 0;
  const envelope = isRecord(error.data)
    ? (error.data as Partial<ApiErrorEnvelope>).error
    : undefined;

  if (!isRecord(envelope)) {
    return {
      code: httpStatus >= 500 ? 'INTERNAL' : 'UNKNOWN',
      message: FALLBACK_MESSAGE,
      requestId: null,
      fieldErrors: {},
    };
  }

  const code = typeof envelope.code === 'string' ? envelope.code : 'UNKNOWN';
  const message =
    typeof envelope.message === 'string' && envelope.message.length > 0
      ? envelope.message
      : FALLBACK_MESSAGE;
  const requestId =
    httpStatus >= 500 && typeof envelope.requestId === 'string' ? envelope.requestId : null;

  return {
    code,
    message,
    requestId,
    fieldErrors: extractFieldErrors(envelope.details),
  };
}
