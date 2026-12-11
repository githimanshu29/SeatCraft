import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../src/app/store';
import { EventsPage } from '../src/features/events/EventsPage';
import type { EventDto } from '../src/lib/types';

const makeEvent = (over: Partial<EventDto>): EventDto => ({
  id: 'e1',
  code: 'MUM-01',
  name: 'Jazz Night',
  venue: 'Matunga Hall',
  category: 'concert',
  startsAt: '2026-12-20T14:00:00.000Z',
  ticketPrice: 1250,
  seatsAvailable: 4,
  status: 'open',
  bookable: true,
  ...over,
});
const auth = {
  token: 'jwt-1',
  user: { id: 'u1', name: 'Asha', email: 'a@b.c', role: 'user' as const },
  sessionExpired: false,
};
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function renderEvents() {
  const store = createAppStore(auth);
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <EventsPage />
      </Provider>,
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EventsPage programme', () => {
  it('shows skeleton while loading, renders month groups, INR prices, seat states, and Show more', async () => {
    let resolveP1!: (res: Response) => void;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolveP1 = r;
          }),
      )
      .mockResolvedValueOnce(
        jsonRes({
          data: [
            makeEvent({
              id: 'e4',
              code: 'DEL-04',
              name: 'Final Play',
              startsAt: '2027-01-10T14:00:00.000Z',
              ticketPrice: 500,
              seatsAvailable: 40,
            }),
          ],
          page: 2,
          pageSize: 3,
          total: 4,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderEvents();
    expect(screen.getByLabelText(/loading events/i)).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    resolveP1(
      jsonRes({
        data: [
          makeEvent({ id: 'e1', name: 'Jazz Night', ticketPrice: 0, seatsAvailable: 4 }),
          makeEvent({
            id: 'e2',
            code: 'SPR-02',
            name: 'Mile Meet',
            category: 'sports',
            seatsAvailable: 0,
            status: 'sold_out',
            bookable: false,
          }),
          makeEvent({
            id: 'e3',
            code: 'CNF-03',
            name: 'Late Talk',
            category: 'conference',
            seatsAvailable: 20,
            status: 'started',
            bookable: false,
          }),
        ],
        page: 1,
        pageSize: 3,
        total: 4,
      }),
    );

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('Only 4 left')).toBeInTheDocument();
    expect(screen.getByText('3 of 4 events')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Final Play')).toBeInTheDocument();
    expect(screen.getByText('4 of 4 events')).toBeInTheDocument();
  });

  it('renders empty state and error state with working Try again retry', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonRes({ error: { code: 'INTERNAL', message: 'Server fault', requestId: 'req-9' } }, 500),
      )
      .mockResolvedValueOnce(jsonRes({ data: [], page: 1, pageSize: 12, total: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderEvents();
    expect(await screen.findByRole('alert')).toHaveTextContent(/req-9/);
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });
});
