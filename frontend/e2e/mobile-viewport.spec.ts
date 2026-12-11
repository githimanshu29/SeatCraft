import { expect, test } from '@playwright/test';
import {
  cleanupEventByCode,
  createEventViaApi,
  getMemberSessionViaApi,
  injectSessionInBrowser,
  loginAsAdminApi,
  trackPageErrors,
} from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

test('mobile viewport flow uses bottom tab bar, collapsed Filters toggle, bottom-sheet booking, and zero horizontal overflow', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const stamp = Date.now();
  const code = `E2E-MOB-${stamp}`;
  const eventName = `Mobile Matinee ${stamp}`;
  const adminToken = await loginAsAdminApi();
  const memberSession = await getMemberSessionViaApi();

  await createEventViaApi(adminToken, {
    code,
    name: eventName,
    venue: 'Prithvi Juhu',
    category: 'theatre',
    startsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 550,
    seatsAvailable: 8,
  });

  const assertNoOverflow = async () => {
    const dims = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(dims.scrollW).toBeLessThanOrEqual(dims.clientW);
  };

  try {
    await injectSessionInBrowser(page, memberSession);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
    await assertNoOverflow();

    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeHidden();
    const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(mobileNav).toBeVisible();
    const tabBox = await mobileNav.getByRole('link', { name: 'My bookings' }).boundingBox();
    expect(tabBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    const filterToggle = page.getByRole('button', { name: /^Filters/ });
    await expect(filterToggle).toHaveAttribute('aria-expanded', 'false');
    await filterToggle.click();
    await expect(filterToggle).toHaveAttribute('aria-expanded', 'true');

    await page.getByLabel('Event name').fill(eventName);
    const row = page.locator('article', { hasText: eventName });
    await expect(row).toBeVisible();
    await assertNoOverflow();

    await row.getByRole('button', { name: 'Book' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Book 1 ticket' }).click();
    await expect(dialog.getByText('Your ticket')).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await assertNoOverflow();

    await mobileNav.getByRole('link', { name: 'My bookings' }).click();
    await expect(page).toHaveURL(/\/bookings$/);
    await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
    await assertNoOverflow();
  } finally {
    cleanupEventByCode(code);
  }

  expect(getErrors()).toEqual([]);
});
