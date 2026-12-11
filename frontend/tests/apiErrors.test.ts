import { describe, expect, it } from 'vitest';
import { mapApiError } from '../src/lib/apiErrors';

describe('mapApiError', () => {
  it('maps validation details[] to fieldErrors and hides requestId on 4xx', () => {
    const mapped = mapApiError({
      status: 400,
      data: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          requestId: 'req-400',
          details: [
            { field: 'email', message: 'Invalid email address' },
            { field: 'password', message: 'At least 8 characters' },
          ],
        },
      },
    });
    expect(mapped).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      requestId: null,
      fieldErrors: { email: 'Invalid email address', password: 'At least 8 characters' },
    });
  });

  it('exposes requestId on 5xx and maps FETCH_ERROR network failures', () => {
    const serverErr = mapApiError({
      status: 500,
      data: { error: { code: 'INTERNAL', message: 'Unexpected error', requestId: 'req-500' } },
    });
    expect(serverErr.requestId).toBe('req-500');
    expect(mapApiError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' })).toEqual({
      code: 'NETWORK_ERROR',
      message: 'Unable to reach Seatcraft. Check your connection and retry.',
      requestId: null,
      fieldErrors: {},
    });
  });
});
