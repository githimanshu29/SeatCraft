import { expect, test } from '@playwright/test';
import { registerUserViaUi, trackPageErrors } from './helpers';

test('tampered JWT 401 from live backend clears session, opens session-expired modal, and allows re-auth', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page, [401]);
  const stamp = Date.now();

  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem('e2e-seeded')) {
      window.sessionStorage.setItem('e2e-seeded', '1');
      window.sessionStorage.setItem(
        'seatcraft-session',
        JSON.stringify({
          token: 'tampered.jwt.token',
          user: { id: 'u1', name: 'Stale User', email: 'stale@seatcraft.local', role: 'user' },
        }),
      );
    }
  });

  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/your session has ended/i);

  await dialog.getByRole('button', { name: 'Sign in again' }).click();
  await expect(dialog).toBeHidden();

  const storedAfter = await page.evaluate(() => window.sessionStorage.getItem('seatcraft-session'));
  expect(storedAfter).toBeNull();

  await registerUserViaUi(page, {
    name: 'Recovered User',
    email: `e2e.exp.${stamp}@seatcraft.local`,
    password: 'UserPass123!',
  });
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

  expect(getErrors()).toEqual([]);
});
