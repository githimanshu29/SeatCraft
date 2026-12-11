import { expect, test } from '@playwright/test';
import {
  cleanupEventByCode,
  createEventViaApi,
  loginAsAdminApi,
  registerUserViaUi,
  trackPageErrors,
} from './helpers';

test('browse, search filters synced to URL, book stepper, printed stub, and seat decrement', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const stamp = Date.now();
  const code = `E2E-BSB-${stamp}`;
  const eventName = `Sitar Quartet ${stamp}`;
  const adminToken = await loginAsAdminApi();

  await createEventViaApi(adminToken, {
    code,
    name: eventName,
    venue: 'NCPA Tata Stage',
    category: 'concert',
    startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 750,
    seatsAvailable: 6,
  });

  try {
    await registerUserViaUi(page, {
      name: 'Rohan Iyer',
      email: `e2e.bsb.${stamp}@seatcraft.local`,
      password: 'UserPass123!',
    });

    await page.getByLabel('Event name').fill(eventName);
    await expect(page).toHaveURL(new RegExp(`name=Sitar\\+Quartet\\+${stamp}`));
    const row = page.locator('article', { hasText: eventName });
    await expect(row).toBeVisible();
    await expect(row).toContainText('Only 6 left');

    await row.getByRole('button', { name: 'Book' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('6 seats left')).toBeVisible();

    await dialog.getByRole('button', { name: 'Increase tickets' }).click();
    await dialog.getByRole('button', { name: 'Book 2 tickets' }).click();

    await expect(dialog.getByText('Your ticket')).toBeVisible();
    await expect(dialog.getByText('Confirmed', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: eventName })).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();

    await expect(row).toContainText('Only 4 left');
  } finally {
    cleanupEventByCode(code);
  }

  expect(getErrors()).toEqual([]);
});
