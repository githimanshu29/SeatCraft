import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const booked201 = new Counter('booked_201');
const rejected409 = new Counter('rejected_409');
const unexpected5xx = new Counter('unexpected_5xx');

export const options = {
  scenarios: {
    contention: {
      executor: 'shared-iterations',
      vus: 50,
      iterations: 150,
      maxDuration: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate==0'],
    unexpected_5xx: ['count==0'],
  },
};

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:4000';
const TOKEN = __ENV.USER_TOKEN;
const EVENT_ID = __ENV.EVENT_ID;

export default function () {
  const params = {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    responseCallback: http.expectedStatuses(201, 409),
  };

  const res = http.post(`${BASE}/api/events/${EVENT_ID}/book`, JSON.stringify({ tickets: 1 }), params);
  if (res.status === 201) booked201.add(1);
  else if (res.status === 409) rejected409.add(1);
  else unexpected5xx.add(1);

  check(res, {
    'status is 201 or 409': (r) => r.status === 201 || r.status === 409,
  });
}
