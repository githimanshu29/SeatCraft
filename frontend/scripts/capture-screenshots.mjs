import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const screenshotsDir = path.join(repoRoot, 'reports/screenshots');
const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const apiUrl = process.env.E2E_API_URL ?? 'http://localhost:4000';

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      out[trimmed.slice(0, eq).trim()] = val;
    }
  }
  return out;
}

const envVars = {
  ...readEnvFile(path.join(repoRoot, 'backend/.env.example')),
  ...readEnvFile(path.join(repoRoot, 'backend/.env')),
};
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? envVars.ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? envVars.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error('Missing ADMIN_EMAIL / ADMIN_PASSWORD for screenshot capture');
}

const loginRes = await fetch(`${apiUrl}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: adminEmail, password: adminPassword }),
});
if (!loginRes.ok) {
  throw new Error(`Admin login failed (${loginRes.status}): ${await loginRes.text()}`);
}
const session = await loginRes.json();

fs.mkdirSync(screenshotsDir, { recursive: true });
const browser = await chromium.launch();

try {
  // 1. Desktop 1440px Events with expanded filter bar and active category filter
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await desktopCtx.addInitScript((s) => {
    window.localStorage.setItem('seatcraft-theme', 'light');
    window.sessionStorage.setItem('seatcraft-session', JSON.stringify(s));
  }, session);
  const page = await desktopCtx.newPage();
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Upcoming events' }).waitFor();

  await page.getByLabel('Category').selectOption('concert');
  await page.waitForSelector('button:has-text("Clear filters"):not([disabled])');
  await page.waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0);
  await page.screenshot({
    path: path.join(screenshotsDir, 'events-filters-1440-light.png'),
    fullPage: false,
  });

  // 2. Book dialog with quantity chooser (stepped to 2 tickets)
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0);
  const firstBook = page.locator('article button:has-text("Book"):not([disabled])').first();
  await firstBook.click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('button', { name: 'Increase tickets' }).click();
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(screenshotsDir, 'book-dialog-1440-light.png'),
    fullPage: false,
  });
  await desktopCtx.close();

  // 3. Mobile 320px Events viewport with fixed bottom tabs and Filters trigger
  const mobileCtx = await browser.newContext({ viewport: { width: 320, height: 680 } });
  await mobileCtx.addInitScript((s) => {
    window.localStorage.setItem('seatcraft-theme', 'light');
    window.sessionStorage.setItem('seatcraft-session', JSON.stringify(s));
  }, session);
  const mobilePage = await mobileCtx.newPage();
  await mobilePage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await mobilePage.getByRole('heading', { name: 'Upcoming events' }).waitFor();
  await mobilePage.waitForFunction(
    () => document.querySelectorAll('[aria-busy="true"]').length === 0,
  );
  await mobilePage.screenshot({
    path: path.join(screenshotsDir, 'events-320-light.png'),
    fullPage: false,
  });
  await mobileCtx.close();

  console.log(
    'Captured screenshots: events-filters-1440-light.png, book-dialog-1440-light.png, events-320-light.png',
  );
} finally {
  await browser.close();
}
