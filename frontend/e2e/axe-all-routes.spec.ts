import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { getAdminSessionViaApi, injectSessionInBrowser, trackPageErrors } from './helpers';

test('axe accessibility sweep passes with zero violations across every live route in light and dark themes', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const adminSession = await getAdminSessionViaApi();

  const scan = async (label: string) => {
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
    });
    const res = await new AxeBuilder({ page }).analyze();
    expect(res.violations, `${label} axe violations`).toEqual([]);
  };

  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await scan('/login light');

  await injectSessionInBrowser(page, adminSession);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await scan('/ light');

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByRole('heading', { name: 'My bookings' })).toBeVisible();
  await scan('/bookings light');

  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Admin console' })).toBeVisible();
  await scan('/admin Events tab light');

  await page.getByRole('tab', { name: 'Add event' }).click();
  await expect(page.getByLabel('Event code')).toBeVisible();
  await scan('/admin Add event tab light');

  await page.getByRole('button', { name: /seatcraft admin/i }).click();
  await page.getByRole('menuitem', { name: 'House lights down' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await scan('/admin dark');

  await page.getByRole('link', { name: 'Events' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await scan('/ dark');

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByRole('heading', { name: 'My bookings' })).toBeVisible();
  await scan('/bookings dark');

  await page.goto('/does-not-exist-404');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await scan('/404 dark');

  expect(getErrors()).toEqual([]);
});
