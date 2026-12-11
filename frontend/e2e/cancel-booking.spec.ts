import { expect, test } from '@playwright/test';
import {
  cleanupEventByCode,
  createEventViaApi,
  loginAsAdminApi,
  registerUserViaUi,
  trackPageErrors,
} from './helpers';

test('book tickets, open My bookings, confirm cancel, verify stub Cancelled and seats restored', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const stamp = Date.now();
  const code = `E2E-CNC-${stamp}`;
  const eventName = `Chamber Strings ${stamp}`;
  const adminToken = await loginAsAdminApi();

  await createEventViaApi(adminToken, {
    code,
    name: eventName,
    venue: 'Chowdiah Hall',
    category: 'concert',
    startsAt: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 900,
    seatsAvailable: 5,
  });

  try {
    await registerUserViaUi(page, {
      name: 'Nikhil Rao',
      email: `e2e.cnc.${stamp}@seatcraft.local`,
      password: 'UserPass123!',
    });

    await page.getByLabel('Event name').fill(eventName);
    const row = page.locator('article', { hasText: eventName });
    await expect(row).toContainText('Only 5 left');

    await row.getByRole('button', { name: 'Book' }).click();
    const bookDialog = page.getByRole('dialog');
    await bookDialog.getByRole('button', { name: 'Increase tickets' }).click();
    await bookDialog.getByRole('button', { name: 'Book 2 tickets' }).click();

    await expect(bookDialog.getByText('Your ticket')).toBeVisible();
    await bookDialog.getByRole('link', { name: 'View in My bookings' }).click();

    await expect(page).toHaveURL(/\/bookings$/);
    await expect(page.getByRole('heading', { name: 'My bookings' })).toBeVisible();

    const stub = page.locator('article', { hasText: eventName });
    await expect(stub.getByText('Confirmed', { exact: true })).toBeVisible();

    await stub.getByRole('button', { name: 'Cancel booking' }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toContainText(eventName);
    await expect(confirmDialog).toContainText('2 tickets');
    await expect(confirmDialog).toContainText(/seats will return to the event/i);

    await confirmDialog.getByRole('button', { name: 'Cancel booking' }).click();
    await expect(confirmDialog).toBeHidden();
    await expect(stub).toHaveAttribute('data-tearing', 'true');
    await expect(stub.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(stub.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Events' }).click();
    await page.getByLabel('Event name').fill(eventName);
    await expect(page.locator('article', { hasText: eventName })).toContainText('Only 5 left');
  } finally {
    cleanupEventByCode(code);
  }

  expect(getErrors()).toEqual([]);
});
