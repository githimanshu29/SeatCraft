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
const baseEvent = {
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

describe('AdminPage add seats', () => {
  it('shows current and projected seats before confirming, validates input, and updates split-flap after POST', async () => {
    let seats = 40;
    const calls: Array<{ url: string; method: string; body: unknown }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        const raw = req.method === 'GET' ? '' : await req.clone().text();
        calls.push({ url: req.url, method: req.method, body: raw ? JSON.parse(raw) : null });
        if (req.method === 'POST' && req.url.includes('/api/events/e1/add-seats')) {
          seats = 90;
          return jsonRes({ ...baseEvent, seatsAvailable: 90 });
        }
        return jsonRes({
          data: [{ ...baseEvent, seatsAvailable: seats }],
          page: 1,
          pageSize: 12,
          total: 1,
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <Provider store={createAppStore(adminAuth)}>
        <AdminPage />
      </Provider>,
    );

    const [addBtn] = await screen.findAllByRole('button', { name: 'Add seats' });
    expect(addBtn).toBeDefined();
    if (addBtn) await user.click(addBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('40 seats')).toBeInTheDocument();

    const input = within(dialog).getByLabelText(/seats to add/i);
    await user.type(input, '0');
    await user.click(within(dialog).getByRole('button', { name: /add seats/i }));
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);

    await user.clear(input);
    await user.type(input, '50');
    expect(within(dialog).getByText(/90/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /add 50 seats/i }));
    await waitFor(() =>
      expect(
        calls.some((c) => c.method === 'POST' && c.url.includes('/api/events/e1/add-seats')),
      ).toBe(true),
    );
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ seats: 50 });
    expect(await within(dialog).findByLabelText('90 seats')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect((await screen.findAllByText('90 seats')).length).toBeGreaterThan(0);
  });
});
