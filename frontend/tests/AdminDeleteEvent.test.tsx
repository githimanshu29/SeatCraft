import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../src/app/store';
import { AdminPage } from '../src/features/admin/AdminPage';

const adminAuth = {
  token: 'jwt-admin',
  user: { id: 'a1', name: 'Admin', email: 'admin@seatcraft.local', role: 'admin' as const },
  sessionExpired: false,
};
const sampleEvent = {
  id: 'e1',
  code: 'MUM-01',
  name: 'Jazz Night',
  venue: 'Matunga Hall',
  category: 'concert' as const,
  startsAt: '2026-12-20T14:00:00.000Z',
  ticketPrice: 1250,
  seatsAvailable: 40,
  status: 'open' as const,
  bookable: true,
};
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('AdminPage delete event', () => {
  it('requires typing the event code, maps 409 EVENT_HAS_BOOKINGS, and closes on 204 delete', async () => {
    let deleteCount = 0;
    let deleted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        if (req.method === 'DELETE' && req.url.includes('/api/events/e1')) {
          deleteCount += 1;
          if (deleteCount === 1) {
            return jsonRes(
              {
                error: {
                  code: 'EVENT_HAS_BOOKINGS',
                  message: 'Cannot delete an event that has bookings.',
                },
              },
              409,
            );
          }
          deleted = true;
          return new Response(null, { status: 204 });
        }
        return jsonRes({
          data: deleted ? [] : [sampleEvent],
          page: 1,
          pageSize: 12,
          total: deleted ? 0 : 1,
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <Provider store={createAppStore(adminAuth)}>
        <AdminPage />
      </Provider>,
    );

    const [delBtn] = await screen.findAllByRole('button', { name: 'Delete' });
    expect(delBtn).toBeDefined();
    if (delBtn) await user.click(delBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Jazz Night/)).toBeInTheDocument();
    const confirmBtn = within(dialog).getByRole('button', { name: 'Delete event' });
    expect(confirmBtn).toBeDisabled();

    const codeInput = within(dialog).getByLabelText(/event code/i);
    await user.type(codeInput, 'MUM-99');
    expect(confirmBtn).toBeDisabled();

    await user.clear(codeInput);
    await user.type(codeInput, 'MUM-01');
    expect(confirmBtn).toBeEnabled();

    await user.click(confirmBtn);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/has bookings/i);

    await user.click(confirmBtn);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText('Jazz Night')).not.toBeInTheDocument());
  });
});
