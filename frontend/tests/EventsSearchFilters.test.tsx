import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../src/app/store';
import { EventsPage } from '../src/features/events/EventsPage';

const auth = {
  token: 'jwt-1',
  user: { id: 'u1', name: 'Asha', email: 'a@b.c', role: 'user' as const },
  sessionExpired: false,
};
const emptyRes = () =>
  new Response(JSON.stringify({ data: [], page: 1, pageSize: 12, total: 0 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

function LocationSpy() {
  const loc = useLocation();
  return <output data-testid="loc-search">{loc.search}</output>;
}

function renderWithRouter(initialEntry = '/') {
  const store = createAppStore(auth);
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <EventsPage />
          <LocationSpy />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EventsPage search and filters', () => {
  it('hydrates URL filters into /api/events/search and supports Past events + Clear filters', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => emptyRes());
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderWithRouter('/?category=sports&minPrice=200');
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const firstUrl = String((fetchMock.mock.calls[0]?.[0] as Request).url);
    expect(firstUrl).toContain('/api/events/search');
    expect(firstUrl).toContain('category=sports');
    expect(firstUrl).toContain('minPrice=200');
    expect(await screen.findByText(/no events match these filters/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      const last = String(
        (fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as Request).url,
      );
      expect(last).toContain('/api/events?');
      expect(last).not.toContain('/search');
    });

    await user.click(screen.getByRole('switch', { name: /past events/i }));
    await waitFor(() => {
      const last = String(
        (fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as Request).url,
      );
      expect(last).toContain('/api/events/search');
      expect(last).toContain('dateFrom=1970-01-01');
    });
  });

  it('debounces text filters, syncs URL query string, and blocks invalid minPrice > maxPrice', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => emptyRes());
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderWithRouter('/');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1500 });
    expect(String((fetchMock.mock.calls[1]?.[0] as Request).url)).toContain('name=Jazz');
    expect(screen.getByTestId('loc-search').textContent).toContain('name=Jazz');

    await user.type(screen.getByLabelText(/min price/i), '900');
    await user.type(screen.getByLabelText(/max price/i), '200');
    expect(await screen.findByText(/min price must not exceed max price/i)).toBeInTheDocument();
  });
});
