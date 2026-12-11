import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../src/app/store';
import { EventsPage } from '../src/features/events/EventsPage';
import type { BookingDto, EventDto } from '../src/lib/types';

const auth = {
  token: 'jwt-1',
  user: { id: 'u1', name: 'Asha', email: 'a@b.c', role: 'user' as const },
  sessionExpired: false,
};
const openEvent: EventDto = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'MUM-01',
  name: 'Brass Night',
  venue: 'Matunga Hall',
  category: 'concert',
  startsAt: '2026-12-20T14:00:00.000Z',
  ticketPrice: 500,
  seatsAvailable: 5,
  status: 'open',
  bookable: true,
};
const bookingOk: BookingDto = {
  id: 'abcdef12-3456-4789-abcd-1234567890ef',
  eventId: openEvent.id,
  eventName: openEvent.name,
  eventVenue: openEvent.venue,
  eventStartsAt: openEvent.startsAt,
  tickets: 2,
  unitPrice: 500,
  totalPrice: 1000,
  status: 'confirmed',
  bookedAt: '2026-12-11T10:00:00.000Z',
  cancelledAt: null,
  canCancel: true,
};
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function renderBookFlow() {
  const store = createAppStore(auth);
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <EventsPage />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('BookEventDialog and printed TicketStub', () => {
  it('opens on quantity stepper, prevents double submit, and prints ticket with 8-char ref', async () => {
    let resolveBook!: (res: Response) => void;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonRes({ data: [openEvent], page: 1, pageSize: 12, total: 1 }))
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolveBook = r;
          }),
      )
      .mockResolvedValueOnce(
        jsonRes({ data: [{ ...openEvent, seatsAvailable: 3 }], page: 1, pageSize: 12, total: 1 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderBookFlow();
    await user.click(await screen.findByRole('button', { name: 'Book' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('5 seats left')).toBeInTheDocument();
    expect(screen.getByText(/Total = price .* tickets\. Nothing is added\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    const submitBtn = screen.getByRole('button', { name: 'Book 2 tickets' });
    await user.click(submitBtn);
    expect(screen.getByRole('button', { name: /booking/i })).toBeDisabled();

    resolveBook(jsonRes(bookingOk, 201));
    expect(await screen.findByText('ABCDEF12')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View in My bookings' })).toHaveAttribute(
      'href',
      '/bookings',
    );
  });

  it('refreshes event on 409 INSUFFICIENT_SEATS and disables on 409 EVENT_STARTED', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonRes({ data: [openEvent], page: 1, pageSize: 12, total: 1 }))
      .mockResolvedValueOnce(
        jsonRes({ error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats' } }, 409),
      )
      .mockResolvedValueOnce(
        jsonRes({ data: [{ ...openEvent, seatsAvailable: 3 }], page: 1, pageSize: 12, total: 1 }),
      )
      .mockResolvedValueOnce(jsonRes({ error: { code: 'EVENT_STARTED', message: 'Started' } }, 409))
      .mockResolvedValueOnce(
        jsonRes({
          data: [{ ...openEvent, status: 'started', bookable: false }],
          page: 1,
          pageSize: 12,
          total: 1,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { user } = renderBookFlow();
    await user.click(await screen.findByRole('button', { name: 'Book' }));
    for (let i = 0; i < 4; i += 1)
      await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: 'Book 5 tickets' }));
    expect(await screen.findByText(/only 3 left now\./i)).toBeInTheDocument();

    await waitFor(() => expect(screen.getByLabelText('3 seats left')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /book 3 tickets/i }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already started/i);
    expect(within(dialog).getByRole('button', { name: /already started/i })).toBeDisabled();
  });
});
