import { expect, test } from '@playwright/test';
import { cleanupEventByCode, getAdminCredentials, trackPageErrors } from './helpers';

function toLocalDatetimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

test('admin create, edit, add seats, and code-confirmed delete against live backend', async ({
  page,
}) => {
  const getErrors = trackPageErrors(page);
  const stamp = Date.now();
  const code = `E2E-ADM-${stamp}`;
  const eventName = `Admin Opera ${stamp}`;
  const soonLocal = toLocalDatetimeInput(new Date(Date.now() + 30 * 60 * 1000));
  const { email, password } = getAdminCredentials();

  try {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
    await page.getByRole('link', { name: 'Admin' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('tab', { name: 'Add event' }).click();
    const codeInput = page.getByLabel('Event code');
    await codeInput.fill(code.toLowerCase());
    await expect(codeInput).toHaveValue(code);

    await page.getByLabel('Category').selectOption('theatre');
    await page.getByLabel('Event name').fill(eventName);
    await page.getByLabel('Venue').fill('Bhabha Theatre');
    await page.getByLabel('Date and time').fill(soonLocal);
    await page.getByLabel('Ticket price (INR)').fill('1500.00');
    await page.getByLabel('Seats available').fill('20');
    await page.getByRole('button', { name: 'Add event' }).click();

    await expect(page.getByRole('tab', { name: 'Events' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const row = page.locator('table tbody tr', { hasText: code });
    await expect(row).toBeVisible();
    await expect(row).toContainText('20 seats');

    await row.getByRole('button', { name: 'Edit' }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Venue').fill('Studio Hall Updated');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await expect(row).toContainText('Studio Hall Updated');

    await row.getByRole('button', { name: 'Add seats' }).click();
    const seatsDialog = page.getByRole('dialog');
    await expect(seatsDialog.getByLabel('20 seats')).toBeVisible();
    await seatsDialog.getByLabel('Seats to add').fill('15');
    await expect(seatsDialog).toContainText('35 seats');
    await seatsDialog.getByRole('button', { name: 'Add 15 seats' }).click();
    await expect(seatsDialog.getByLabel('35 seats')).toBeVisible();
    await seatsDialog.getByRole('button', { name: 'Done' }).click();
    await expect(row).toContainText('35 seats');

    await row.getByRole('button', { name: 'Delete' }).click();
    const deleteDialog = page.getByRole('dialog');
    const deleteBtn = deleteDialog.getByRole('button', { name: 'Delete event' });
    await expect(deleteBtn).toBeDisabled();
    await deleteDialog.getByLabel('Event code').fill(code);
    await expect(deleteBtn).toBeEnabled();
    await deleteBtn.click();
    await expect(deleteDialog).toBeHidden();
    await expect(row).toHaveCount(0);
  } finally {
    cleanupEventByCode(code);
  }

  expect(getErrors()).toEqual([]);
});
