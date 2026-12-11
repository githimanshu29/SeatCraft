import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../src/app/store';
import { BookingsPage } from '../src/features/bookings/BookingsPage';
import type { BookingDto } from '../src/lib/types';

const makeBooking = (over: Partial<BookingDto>): BookingDto => ({
  id: 'b1111111-1111-4111-8111-111111111111',
  eventId: 'e1',
  eventName: 'Jazz Night',
  eventVenue: 'Matunga Hall',
  eventStartsAt: '2026-12-20T14:00:00.000Z',
  tickets: 2,
  unitPrice: 1250,
  totalPrice: 2500,
  status: 'confirmed',
  bookedAt: '2026-12-01T09:00:00.000Z',
  cancelledAt: null,
  canCancel: true,
  ...over,
});
const auth = {
  token: 'jwt-1',
  user: { id: 'u1', name: 'Asha', email: 'a@b.c', role: 'user' as const },
  sessionExpired: false,
};
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function renderBookings() {
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={createAppStore(auth)}>
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('BookingsPage', () => {
  it('shows skeleton, paginates stubs, restricts Cancel by canCancel, and tears on confirm', async () => {
    let resolveP1!: (res: Response) => void;
    const cancelledAt = '2026-12-11T16:30:00.000Z';
    const b1 = makeBooking({});
    const b2 = makeBooking({
      id: 'b2222222-2222-4222-8222-222222222222',
      eventName: 'Door Gala',
      tickets: 1,
      canCancel: false,
    });
    const b3 = makeBooking({
      id: 'b3333333-3333-4333-8333-333333333333',
      eventName: 'Old Play',
      status: 'cancelled',
      cancelledAt: '2026-12-02T10:00:00.000Z',
      canCancel: false,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolveP1 = r;
          }),
      )
      .mockResolvedValueOnce(jsonRes({ data: [b3], page: 2, pageSize: 12, total: 3 }))
      .mockResolvedValueOnce(jsonRes({ ...b1, status: 'cancelled', cancelledAt, canCancel: false }))
      .mockResolvedValue(jsonRes({ data: [b3], page: 2, pageSize: 12, total: 3 }));
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderBookings();
    expect(screen.getByLabelText(/loading bookings/i)).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    resolveP1(jsonRes({ data: [b1, b2], page: 1, pageSize: 12, total: 3 }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 bookings')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /show more/i }));
    expect(await screen.findByText('Old Play')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Jazz Night/)).toBeInTheDocument();
    expect(within(dialog).getByText(/2 tickets/)).toBeInTheDocument();
    expect(within(dialog).getByText(/seats.*return to the event/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/refund|payment/i)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /cancel booking/i }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((c) =>
          (c[0] instanceof Request ? c[0].url : String(c[0])).includes(
            `/api/bookings/${b1.id}/cancel`,
          ),
        ),
      ).toBe(true),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText('Cancelled')).toHaveLength(2);
    expect(document.querySelector('[data-tearing="true"]')).toBeInTheDocument();
  });

  it('shows error with retry and empty state inviting user to browse events', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonRes({ error: { code: 'INTERNAL_ERROR', message: 'Boom', requestId: 'req-9' } }, 500),
      )
      .mockResolvedValueOnce(jsonRes({ data: [], page: 1, pageSize: 12, total: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderBookings();
    await user.click(await screen.findByRole('button', { name: /retry/i }));
    const browseLink = await screen.findByRole('link', { name: /browse events/i });
    expect(browseLink).toHaveAttribute('href', '/events');
  });
});
