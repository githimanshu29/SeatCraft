import { expect, test } from '@playwright/test';
import { trackPageErrors } from './helpers';

test('register, logout, wrong password error, login, and session persistence across reload', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page, [401]);
  const stamp = Date.now();
  const name = 'Maya Nair';
  const email = `e2e.${stamp}@seatcraft.local`;
  const password = 'UserPass123!';

  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Seatcraft');

  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  await page.getByRole('button', { name }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('WrongPassword999!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await expect(page.getByRole('button', { name })).toBeVisible();

  expect(getErrors()).toEqual([]);
});
