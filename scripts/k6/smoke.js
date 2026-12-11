import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 5,
  duration: '10s',
  thresholds: {
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<250'],
  },
};

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:4000';
const TOKEN = __ENV.USER_TOKEN;

export default function () {
  const headers = { Authorization: `Bearer ${TOKEN}` };

  const health = http.get(`${BASE}/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const events = http.get(`${BASE}/api/events?page=1&pageSize=12`, { headers });
  check(events, { 'events 200': (r) => r.status === 200 });

  const search = http.get(`${BASE}/api/events/search?category=concert&page=1&pageSize=12`, {
    headers,
  });
  check(search, { 'search 200': (r) => r.status === 200 });

  const bookings = http.get(`${BASE}/api/bookings/me?page=1&pageSize=12`, { headers });
  check(bookings, { 'bookings 200': (r) => r.status === 200 });
}
