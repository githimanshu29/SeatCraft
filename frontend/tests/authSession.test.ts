import { afterEach, describe, expect, it, vi } from 'vitest';
import { seatcraftApi } from '../src/app/api';
import { createAppStore } from '../src/app/store';
import { setCredentials, signOut } from '../src/features/auth/authSlice';
import { clearSession, loadSession, saveSession } from '../src/features/auth/tokenStorage';

const demoUser = { id: 'u-1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' as const };
const testApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    probeEvents: build.query<unknown, void>({ query: () => '/events' }),
    probeLogin: build.mutation<unknown, void>({
      query: () => ({ url: '/auth/login', method: 'POST' }),
    }),
  }),
});

afterEach(() => {
  clearSession();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('auth session and RTK Query 401 handling', () => {
  it('stores session in sessionStorage and memory fallback, then clears cleanly', () => {
    saveSession({ token: 'tok-1', user: demoUser });
    expect(JSON.parse(sessionStorage.getItem('seatcraft-session') ?? 'null')).toEqual({
      token: 'tok-1',
      user: demoUser,
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadSession()).toEqual({ token: 'tok-1', user: demoUser });
    clearSession();
    expect(loadSession()).toBeNull();
  });

  it('attaches Bearer token and marks sessionExpired on protected 401 only', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Expired' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const store = createAppStore();
    store.dispatch(setCredentials({ token: 'jwt-abc', user: demoUser }));
    await store.dispatch(testApi.endpoints.probeEvents.initiate(undefined, { forceRefetch: true }));
    expect(
      new Headers((fetchMock.mock.calls[0]?.[0] as Request).headers).get('Authorization'),
    ).toBe('Bearer jwt-abc');
    expect(store.getState().auth.token).toBeNull();
    expect(store.getState().auth.sessionExpired).toBe(true);

    store.dispatch(signOut());
    await store.dispatch(testApi.endpoints.probeLogin.initiate());
    expect(store.getState().auth.sessionExpired).toBe(false);
  });
});
