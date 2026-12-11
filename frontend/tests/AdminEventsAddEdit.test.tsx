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

function renderAdmin() {
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={createAppStore(adminAuth)}>
        <AdminPage />
      </Provider>,
    ),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('AdminPage add and edit event', () => {
  it('prefills Edit dialog from Events tab and sends only changed fields on PUT', async () => {
    const calls: Array<{ url: string; method: string; body: unknown }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        const raw = req.method === 'GET' ? '' : await req.clone().text();
        calls.push({ url: req.url, method: req.method, body: raw ? JSON.parse(raw) : null });
        if (req.method === 'PUT') return jsonRes({ ...sampleEvent, venue: 'Prithvi Hall' });
        return jsonRes({ data: [sampleEvent], page: 1, pageSize: 12, total: 1 });
      }),
    );

    const { user } = renderAdmin();
    expect(await screen.findByRole('tab', { name: 'Events' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Add event' })).toBeInTheDocument();
    const [editBtn] = await screen.findAllByRole('button', { name: 'Edit' });
    expect(editBtn).toBeDefined();
    if (editBtn) await user.click(editBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/event code/i)).toHaveValue('MUM-01');
    expect(within(dialog).getByLabelText(/ticket price/i)).toHaveValue('1250.00');
    const venueInput = within(dialog).getByLabelText(/venue/i);
    await user.clear(venueInput);
    await user.type(venueInput, 'Prithvi Hall');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(calls.some((c) => c.method === 'PUT' && c.url.includes('/api/events/e1'))).toBe(true),
    );
    const putCall = calls.find((c) => c.method === 'PUT')!;
    expect(putCall.body).toEqual({ venue: 'Prithvi Hall' });
  });

  it('validates Add event, uppercases code, converts datetime-local to ISO, and maps EVENT_CODE_TAKEN', async () => {
    let postAttempt = 0;
    const postBodies: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        if (req.method === 'POST') {
          postBodies.push(JSON.parse(await req.clone().text()));
          postAttempt += 1;
          if (postAttempt === 1)
            return jsonRes(
              { error: { code: 'EVENT_CODE_TAKEN', message: 'Code already used' } },
              409,
            );
          return jsonRes({ ...sampleEvent, id: 'e2', code: 'DEL-02' }, 201);
        }
        return jsonRes({ data: [sampleEvent], page: 1, pageSize: 12, total: 1 });
      }),
    );

    const { user } = renderAdmin();
    await user.click(await screen.findByRole('tab', { name: 'Add event' }));
    await user.click(screen.getByRole('button', { name: 'Add event' }));
    expect(await screen.findByLabelText(/event code/i)).toHaveAttribute('aria-invalid', 'true');

    const codeInput = screen.getByLabelText(/event code/i);
    await user.type(codeInput, 'del-02');
    expect(codeInput).toHaveValue('DEL-02');
    await user.type(screen.getByLabelText(/event name/i), 'Stage Play');
    await user.type(screen.getByLabelText(/venue/i), 'Kamani Hall');
    await user.selectOptions(screen.getByLabelText(/category/i), 'theatre');
    await user.type(screen.getByLabelText(/date and time/i), '2027-02-15T19:30');
    await user.type(screen.getByLabelText(/ticket price/i), '450.50');
    await user.type(screen.getByLabelText(/seats available/i), '80');

    await user.click(screen.getByRole('button', { name: 'Add event' }));
    await waitFor(() => expect(screen.getByText(/code already used/i)).toBeInTheDocument());
    expect(codeInput).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Add event' }));
    await waitFor(() => expect(postBodies).toHaveLength(2));
    expect(postBodies[1]).toMatchObject({
      code: 'DEL-02',
      name: 'Stage Play',
      venue: 'Kamani Hall',
      category: 'theatre',
      ticketPrice: 450.5,
      seatsAvailable: 80,
    });
    expect(String((postBodies[1] as { startsAt: string }).startsAt)).toMatch(
      /^\d{4}-\d{2}-\d{2}T.*Z$/,
    );
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Events' })).toHaveAttribute('aria-selected', 'true'),
    );
  });
});
