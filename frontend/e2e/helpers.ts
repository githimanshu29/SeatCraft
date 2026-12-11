import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

function readEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const out: Record<string, string> = {};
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

export function getAdminCredentials(): { email: string; password: string } {
  const envVars = {
    ...readEnvFile(path.join(repoRoot, 'backend/.env.example')),
    ...readEnvFile(path.join(repoRoot, 'backend/.env')),
  };
  const email = process.env.E2E_ADMIN_EMAIL ?? envVars.ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD ?? envVars.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Missing ADMIN_EMAIL / ADMIN_PASSWORD for live E2E tests.');
  }
  return { email, password };
}

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:4000';

export async function loginAsAdminApi(): Promise<string> {
  const { email, password } = getAdminCredentials();
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(`Admin E2E login failed (${res.status}): ${await res.text()}`);
  }
  const body = (await res.json()) as { token: string };
  return body.token;
}

export async function createEventViaApi(
  token: string,
  input: {
    code: string;
    name: string;
    venue: string;
    category: 'concert' | 'conference' | 'sports' | 'theatre';
    startsAt: string;
    ticketPrice: number;
    seatsAvailable: number;
  },
) {
  const res = await fetch(`${API_URL}/api/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Create event ${input.code} failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as { id: string; code: string; name: string };
}

export async function deleteEventViaApi(token: string, id: string): Promise<void> {
  await fetch(`${API_URL}/api/events/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function backdateEventByCode(code: string): void {
  const container = process.env.PG_CONTAINER ?? 'seatcraft-postgres';
  const user = process.env.POSTGRES_USER ?? 'seatcraft';
  const db = process.env.POSTGRES_DB ?? 'seatcraft';
  execFileSync(
    'docker',
    [
      'exec',
      container,
      'psql',
      '-U',
      user,
      '-d',
      db,
      '-c',
      `UPDATE events SET starts_at = NOW() - INTERVAL '2 hours' WHERE code = '${code}';`,
    ],
    { stdio: 'pipe' },
  );
}

export function trackPageErrors(page: Page, allowStatuses: number[] = []): () => string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const isExpectedHttpError =
      text.startsWith('Failed to load resource: the server responded with a status of ') &&
      allowStatuses.some((code) => text.includes(`status of ${code} `));
    if (!isExpectedHttpError) {
      errors.push(`console.error: ${text}`);
    }
  });
  return () => errors;
}
