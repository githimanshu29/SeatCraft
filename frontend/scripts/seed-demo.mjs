import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function readEnvFallback(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return out;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const backendEnv = {
  ...readEnvFallback(path.join(repoRoot, 'backend/.env.example')),
  ...readEnvFallback(path.join(repoRoot, 'backend/.env')),
};

const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? backendEnv.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? backendEnv.ADMIN_PASSWORD;
const PG_CONTAINER = process.env.PG_CONTAINER ?? 'seatcraft-postgres';
const PG_USER = process.env.POSTGRES_USER ?? 'seatcraft';
const PG_DB = process.env.POSTGRES_DB ?? 'seatcraft';

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error(
    'Set ADMIN_EMAIL and ADMIN_PASSWORD or populate backend/.env before seeding demo data',
  );
}

const nowMs = Date.now();
const minMs = 60 * 1000;
const dayMs = 24 * 60 * minMs;

const demoEvents = [
  {
    code: 'MUM-SOON-00',
    name: 'Matinee Brass & Strings Soundcheck',
    venue: 'Matunga Chamber Room',
    category: 'concert',
    startsAt: new Date(nowMs + 5 * minMs).toISOString(),
    ticketPrice: 400,
    seatsAvailable: 42,
  },
  {
    code: 'MUM-BRASS-01',
    name: 'Bombay Brass Collective Night Session',
    venue: 'Matunga Acoustic Hall',
    category: 'concert',
    startsAt: new Date(nowMs + 3 * dayMs).toISOString(),
    ticketPrice: 1250,
    seatsAvailable: 86,
  },
  {
    code: 'BLR-SYMP-02',
    name: 'Systems Craft & Reliable Queues Forum',
    venue: 'Indiranagar Civic Auditorium',
    category: 'conference',
    startsAt: new Date(nowMs + 5 * dayMs).toISOString(),
    ticketPrice: 0,
    seatsAvailable: 140,
  },
  {
    code: 'PUN-DERB-03',
    name: 'Deccan Twilight Track & Mile Meet',
    venue: 'Balewadi Pavilion Track',
    category: 'sports',
    startsAt: new Date(nowMs + 7 * dayMs).toISOString(),
    ticketPrice: 450,
    seatsAvailable: 4,
  },
  {
    code: 'DEL-STGE-04',
    name: 'The Glass Proscenium: Evening Matinee',
    venue: 'Mandi House Blackbox',
    category: 'theatre',
    startsAt: new Date(nowMs + 10 * dayMs).toISOString(),
    ticketPrice: 900,
    seatsAvailable: 0,
  },
  {
    code: 'KOC-RAGA-05',
    name: 'संगीत संध्या: केरल बांसुरी और तबला संगम',
    venue: 'Fort Theatre Courtyard',
    category: 'concert',
    startsAt: new Date(nowMs + 14 * dayMs).toISOString(),
    ticketPrice: 750,
    seatsAvailable: 7,
  },
  {
    code: 'HYD-DATA-06',
    name: 'Distributed PostgreSQL Internals Workshop & Live Query Tuning Symposium for High-Throughput Engineering Teams at SeatLab',
    venue: 'Banjara Seminar Wing',
    category: 'conference',
    startsAt: new Date(nowMs + 18 * dayMs).toISOString(),
    ticketPrice: 12500,
    seatsAvailable: 18,
  },
  {
    code: 'CHN-CHSS-07',
    name: 'Madras Harbour Invitational Finals',
    venue: 'Triplicane Indoor Arena',
    category: 'sports',
    startsAt: new Date(nowMs + 22 * dayMs).toISOString(),
    ticketPrice: 600,
    seatsAvailable: 310,
  },
  {
    code: 'KOL-DRMA-08',
    name: 'Letters Before Curtain: Stage Play',
    venue: 'Park Street Playhouse',
    category: 'theatre',
    startsAt: new Date(nowMs + 25 * dayMs).toISOString(),
    ticketPrice: 500,
    seatsAvailable: 65,
  },
  {
    code: 'JAI-FOLK-09',
    name: 'Desert Strings Quartet Acoustic Evening',
    venue: 'Johari Stone Stage',
    category: 'concert',
    startsAt: new Date(nowMs + 31 * dayMs).toISOString(),
    ticketPrice: 1800,
    seatsAvailable: 44,
  },
  {
    code: 'AMD-ARCH-10',
    name: 'Print Typography & Wayfinding Guild',
    venue: 'Sabarmati Lecture Hall',
    category: 'conference',
    startsAt: new Date(nowMs + 36 * dayMs).toISOString(),
    ticketPrice: 350,
    seatsAvailable: 3,
  },
  {
    code: 'GOA-ROW-11',
    name: 'Mandovi Dawn Sculls Regatta',
    venue: 'Panaji Riverside Stand',
    category: 'sports',
    startsAt: new Date(nowMs + 42 * dayMs).toISOString(),
    ticketPrice: 300,
    seatsAvailable: 520,
  },
  {
    code: 'LKO-READ-12',
    name: 'Paper Lanterns at Dusk (One-Act)',
    venue: 'Hazratganj Studio Stage',
    category: 'theatre',
    startsAt: new Date(nowMs + 48 * dayMs).toISOString(),
    ticketPrice: 0,
    seatsAvailable: 0,
  },
  {
    code: 'CBE-JAZZ-13',
    name: 'Nilgiri Upright Bass & Piano Duet',
    venue: 'Race Course Recital Room',
    category: 'concert',
    startsAt: new Date(nowMs + 58 * dayMs).toISOString(),
    ticketPrice: 1100,
    seatsAvailable: 62,
  },
  {
    code: 'NGP-AIOPS-14',
    name: 'Deterministic Systems & Ledger Design',
    venue: 'Civil Lines Forum Hall',
    category: 'conference',
    startsAt: new Date(nowMs + 68 * dayMs).toISOString(),
    ticketPrice: 2400,
    seatsAvailable: 900,
  },
  {
    code: 'MYS-BADM-15',
    name: 'Chamundi Evening Badminton Open',
    venue: 'Vijayanagar Court One',
    category: 'sports',
    startsAt: new Date(nowMs + 78 * dayMs).toISOString(),
    ticketPrice: 250,
    seatsAvailable: 9,
  },
  {
    code: 'VNS-MIME-16',
    name: 'The Watchmaker of Platform Four',
    venue: 'Assi Chamber Stage',
    category: 'theatre',
    startsAt: new Date(nowMs + 86 * dayMs).toISOString(),
    ticketPrice: 850,
    seatsAvailable: 40,
  },
];

async function run() {
  const loginRes = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  if (!loginRes.ok) {
    throw new Error(`Admin login failed (${loginRes.status}): ${await loginRes.text()}`);
  }
  const { token } = await loginRes.json();

  let created = 0;
  let skipped = 0;
  for (const ev of demoEvents) {
    const res = await fetch(`${API_BASE_URL}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(ev),
    });
    if (res.status === 201) {
      created += 1;
    } else if (res.status === 409) {
      skipped += 1;
    } else {
      throw new Error(`Failed seeding ${ev.code} (${res.status}): ${await res.text()}`);
    }
  }

  execFileSync(
    'docker',
    [
      'exec',
      PG_CONTAINER,
      'psql',
      '-U',
      PG_USER,
      '-d',
      PG_DB,
      '-c',
      "UPDATE events SET starts_at = NOW() - INTERVAL '2 hours' WHERE code IN ('KOL-DRMA-08', 'VNS-MIME-16');",
    ],
    { stdio: 'inherit' },
  );

  console.log(
    `Seeded demo events: ${created} created, ${skipped} already existed, 2 backdated to started.`,
  );
}

await run();
