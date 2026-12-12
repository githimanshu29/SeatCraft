import { afterEach, describe, expect, it, vi } from 'vitest';

function createJsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('seatcraftApi baseUrl configuration', () => {
  it('uses trimmed VITE_API_BASE_URL when configured', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '  https://api.seatcraft.test/api/  ');
    vi.resetModules();

    const response = createJsonResponse({ data: [], page: 1, pageSize: 12, total: 0 });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);

    const { createAppStore } = await import('../src/app/store');
    const { eventsApi } = await import('../src/features/events/eventsApi');
    const store = createAppStore();

    await store.dispatch(eventsApi.endpoints.getUpcomingEvents.initiate());

    const firstArg = fetchMock.mock.calls[0]?.[0];
    const requestedUrl = firstArg instanceof Request ? firstArg.url : String(firstArg);
    expect(requestedUrl).toBe('https://api.seatcraft.test/api/events?page=1&pageSize=12');
  });

  it('falls back to window.location.origin /api when VITE_API_BASE_URL is blank', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '   ');
    vi.resetModules();

    const response = createJsonResponse({ data: [], page: 1, pageSize: 12, total: 0 });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);

    const { createAppStore } = await import('../src/app/store');
    const { eventsApi } = await import('../src/features/events/eventsApi');
    const store = createAppStore();

    await store.dispatch(eventsApi.endpoints.getUpcomingEvents.initiate());

    const firstArg = fetchMock.mock.calls[0]?.[0];
    const requestedUrl = firstArg instanceof Request ? firstArg.url : String(firstArg);
    expect(requestedUrl).toBe(`${window.location.origin}/api/events?page=1&pageSize=12`);
  });
});
