import { expect, test } from '@playwright/test';
import {
  backdateEventByCode,
  cleanupEventByCode,
  createEventViaApi,
  getMemberSessionViaApi,
  injectSessionInBrowser,
  loginAsAdminApi,
  trackPageErrors,
} from './helpers';

test('sold-out and started events show disabled buttons with explicit reasons against live DB', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const stamp = Date.now();
  const soldCode = `E2E-SOLD-${stamp}`;
  const startedCode = `E2E-PAST-${stamp}`;
  const soldName = `Full House Jazz ${stamp}`;
  const startedName = `Curtain Fallen ${stamp}`;
  const adminToken = await loginAsAdminApi();
  const memberSession = await getMemberSessionViaApi();

  await createEventViaApi(adminToken, {
    code: soldCode,
    name: soldName,
    venue: 'NCPA Annex',
    category: 'concert',
    startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 600,
    seatsAvailable: 0,
  });

  await createEventViaApi(adminToken, {
    code: startedCode,
    name: startedName,
    venue: 'Tagore Hall',
    category: 'theatre',
    startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 400,
    seatsAvailable: 25,
  });
  backdateEventByCode(startedCode);

  try {
    await injectSessionInBrowser(page, memberSession);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

    await page.getByLabel('Event name').fill(soldName);
    const soldRow = page.locator('article', { hasText: soldName });
    await expect(soldRow).toBeVisible();
    await expect(soldRow.getByRole('button', { name: 'Sold out' })).toBeDisabled();

    await page.getByRole('switch', { name: /past events/i }).click();
    await page.getByLabel('Event name').fill(startedName);
    const startedRow = page.locator('article', { hasText: startedName });
    await expect(startedRow).toBeVisible();
    await expect(startedRow.getByRole('button', { name: 'Already started' })).toBeDisabled();
  } finally {
    cleanupEventByCode(soldCode);
    cleanupEventByCode(startedCode);
  }

  expect(getErrors()).toEqual([]);
});
