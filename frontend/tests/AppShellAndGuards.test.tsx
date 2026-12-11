import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppRoutes } from '../src/app/router';
import { createAppStore } from '../src/app/store';
import type { AuthState } from '../src/features/auth/authSlice';

function renderRoute(initialEntry: string, auth: AuthState) {
  const store = createAppStore(auth);
  const router = createMemoryRouter(createAppRoutes(), { initialEntries: [initialEntry] });
  return {
    store,
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>,
    ),
  };
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
  localStorage.clear();
});

describe('AppShell and route guards', () => {
  it('redirects signed-out users from protected routes to SignedOutPage', async () => {
    renderRoute('/bookings', { token: null, user: null, sessionExpired: false });
    expect(await screen.findByRole('tab', { name: 'Create account' })).toBeInTheDocument();
  });

  it('hides Admin nav, blocks /admin for user role, toggles theme, and signs out', async () => {
    const { user, store } = renderRoute('/', {
      token: 'tok-user',
      user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
      sessionExpired: false,
    });
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Events' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: 'My bookings' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();

    await user.click(screen.getByRole('button', { name: /asha rao/i }));
    expect(screen.getByText('user')).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /house lights down/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: /asha rao/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await waitFor(() => expect(store.getState().auth.token).toBeNull());
    expect(await screen.findByRole('tab', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('denies /admin for regular user and allows /admin + Admin nav for admin role', async () => {
    renderRoute('/admin', {
      token: 'tok-user',
      user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
      sessionExpired: false,
    });
    expect(
      await screen.findByRole('heading', { name: /admin access required/i }),
    ).toBeInTheDocument();

    renderRoute('/admin', {
      token: 'tok-admin',
      user: { id: 'a1', name: 'Kavya Nair', email: 'admin@example.com', role: 'admin' },
      sessionExpired: false,
    });
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Admin' }).length).toBeGreaterThanOrEqual(1);
  });
});
