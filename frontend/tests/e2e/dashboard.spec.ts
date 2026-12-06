import { expect, test } from '@playwright/test';

test('user signs in and sees the dashboard backed by the API', async ({ page }) => {
  let authenticated = false;
  await page.context().addCookies([
    { name: 'csrftoken', value: 'test-csrf-token', domain: 'localhost', path: '/' },
  ]);
  await page.addInitScript(() => {
    class MockWebSocket {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      url: string;
      readyState = MockWebSocket.CONNECTING;
      onopen: ((event: Event) => void) | null = null;
      onclose: ((event: CloseEvent) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      onmessage: ((event: MessageEvent) => void) | null = null;

      constructor(url: string | URL) {
        this.url = String(url);
        window.setTimeout(() => {
          this.readyState = MockWebSocket.OPEN;
          this.onopen?.(new Event('open'));
        }, 0);
      }

      close(code = 1000, reason = '') {
        this.readyState = MockWebSocket.CLOSED;
        this.onclose?.({ code, reason } as CloseEvent);
      }

      send() {}
    }

    window.WebSocket = MockWebSocket as unknown as typeof WebSocket;
  });

  await page.route('http://localhost:8000/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {
      'access-control-allow-origin': 'http://localhost:4173',
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'content-type, x-csrftoken',
      vary: 'Origin',
    };

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }

    if (path.endsWith('/accounts/csrf/')) {
      await route.fulfill({
        status: 200,
        headers: { ...headers, 'set-cookie': 'csrftoken=test-csrf-token; Path=/; SameSite=Lax' },
        json: { csrfToken: 'test-csrf-token' },
      });
      return;
    }

    if (path.endsWith('/accounts/session/')) {
      if (request.method() === 'GET' && !authenticated) {
        await route.fulfill({ status: 403, headers, json: { detail: 'Não autenticado.' } });
      } else if (request.method() === 'POST') {
        const credentials = request.postDataJSON() as { username: string; password: string };
        authenticated = credentials.username === 'rafael' && credentials.password === 'senha-segura';
        await route.fulfill({
          status: authenticated ? 200 : 401,
          headers,
          json: authenticated
            ? { id: 1, username: 'rafael', is_staff: true }
            : { detail: 'Usuário ou senha inválidos.' },
        });
      } else {
        authenticated = false;
        await route.fulfill({ status: 204, headers });
      }
      return;
    }

    if (path.endsWith('/dashboard/metrics/')) {
      await route.fulfill({ status: 200, headers, json: { total_users: 12, active_users: 9 } });
      return;
    }
    if (path.endsWith('/dashboard/activity/')) {
      await route.fulfill({ status: 200, headers, json: { count: 0, next: null, previous: null, results: [] } });
      return;
    }
    if (path.endsWith('/notifications/')) {
      await route.fulfill({ status: 200, headers, json: { count: 0, next: null, previous: null, results: [] } });
      return;
    }

    await route.fulfill({ status: 404, headers, json: { detail: 'Endpoint não mapeado no teste.' } });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entre na sua conta' })).toBeVisible();
  await page.getByLabel('Usuário').fill('rafael');
  await page.locator('input[autocomplete="current-password"]').fill('senha-segura');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('heading', { name: /Olá, rafael/ })).toBeVisible();
  await expect(page.getByText('Usuários totais')).toBeVisible();
  await expect(page.getByText('12', { exact: true })).toBeVisible();
});
