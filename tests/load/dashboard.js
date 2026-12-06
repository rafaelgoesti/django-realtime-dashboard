import http from 'k6/http';
import { check, sleep } from 'k6';

const baseUrl = __ENV.API_BASE_URL || 'http://localhost:8000/api';
const username = __ENV.K6_USERNAME;
const password = __ENV.K6_PASSWORD;

export const options = {
  vus: Number(__ENV.K6_VUS || 10),
  duration: __ENV.K6_DURATION || '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

function authenticate() {
  if (!username || !password) throw new Error('Set K6_USERNAME and K6_PASSWORD.');

  const csrfResponse = http.get(`${baseUrl}/accounts/csrf/`);
  const csrfToken = csrfResponse.json('csrfToken');
  const loginResponse = http.post(
    `${baseUrl}/accounts/session/`,
    JSON.stringify({ username, password }),
    { headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken } },
  );
  const loggedIn = check(loginResponse, {
    'session login succeeds': (response) => response.status === 200,
  });
  return loggedIn;
}

export default function () {
  if (!authenticate()) return;

  const metrics = http.get(`${baseUrl}/dashboard/metrics/`);
  const activity = http.get(`${baseUrl}/dashboard/activity/`);
  const notifications = http.get(`${baseUrl}/notifications/`);
  check(metrics, { 'metrics response succeeds': (response) => response.status === 200 });
  check(activity, { 'activity response succeeds': (response) => response.status === 200 });
  check(notifications, { 'notifications response succeeds': (response) => response.status === 200 });
  sleep(1);
}
