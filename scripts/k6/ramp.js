import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 15 },
    { duration: '10s', target: 40 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300'],
  },
};

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:4000';
const TOKEN = __ENV.USER_TOKEN;

export default function () {
  const headers = { Authorization: `Bearer ${TOKEN}` };

  const events = http.get(`${BASE}/api/events?page=1&pageSize=12`, { headers });
  check(events, { 'list 200': (r) => r.status === 200 });

  const search = http.get(`${BASE}/api/events/search?minPrice=0&maxPrice=2000&page=1&pageSize=12`, {
    headers,
  });
  check(search, { 'search 200': (r) => r.status === 200 });

  const myBookings = http.get(`${BASE}/api/bookings/me?page=1&pageSize=12`, { headers });
  check(myBookings, { 'me 200': (r) => r.status === 200 });
}
