import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppRoutes } from '../src/app/router';
import { createAppStore } from '../src/app/store';

const userAuth = {
  token: 'jwt-1',
  user: { id: 'u1', name: 'Asha', email: 'a@b.c', role: 'user' as const },
  sessionExpired: false,
};
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function renderRoute(initialEntry: string, auth = userAuth, customChild?: () => never) {
  const routes = createAppRoutes();
  if (customChild && routes[1]?.children) {
    routes[1].children.push({ path: 'boom', Component: customChild });
  }
  const store = createAppStore(auth);
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  return {
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>,
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Global states and route recovery', () => {
  it('shows offline banner on network drop and removes it when back online', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonRes({ data: [], page: 1, pageSize: 12, total: 0 })),
    );
    renderRoute('/');
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/you are offline/i)).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.queryByText(/you are offline/i)).not.toBeInTheDocument());
  });

  it('opens session-expired dialog when an API call returns 401 and supports dismiss', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonRes({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401)),
    );
    const { user } = renderRoute('/');

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/session has ended/i);
    await user.click(screen.getByRole('button', { name: /sign in again/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('routes /events to programme, unknown paths to 404 copy, and thrown errors to ErrorBoundary', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonRes({ data: [], page: 1, pageSize: 12, total: 0 })),
    );
    renderRoute('/events');
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();

    renderRoute('/unknown-hall');
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute('href', '/');

    const Boom = (): never => {
      throw new Error('Render crash');
    };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderRoute('/boom', userAuth, Boom);
    expect(
      await screen.findByRole('heading', { name: /something went wrong/i }),
    ).toBeInTheDocument();
    spy.mockRestore();
  });
});
