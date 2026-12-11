import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { LightMyRequestResponse } from 'fastify';
import { buildApp } from '../app';
import { createDb } from '../db/client';
import { runMigrations } from '../db/migrate';
import { loadEnv } from '../env';

export const TEST_ORIGIN = 'http://localhost:5180';

/** App real con una base de datos SQLite temporal (migraciones aplicadas). */
export async function createTestApp(overrides: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'piso-test-'));
  const database = createDb(`file:${join(dir, 'test.db')}`);
  await runMigrations(database);
  const env = loadEnv({
    NODE_ENV: 'test',
    BASE_URL: TEST_ORIGIN,
    ALLOW_SIGNUP: 'true',
    ...overrides,
  });
  const app = await buildApp({ database, env });
  await app.ready();

  return {
    app,
    database,
    env,
    client: (): TestClient => new TestClient(app),
    async close() {
      await app.close();
      database.client.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

type App = Awaited<ReturnType<typeof buildApp>>;

/** Cliente de pruebas con su propia "jarra" de cookies, como un navegador. */
export class TestClient {
  private readonly cookies = new Map<string, string>();
  userId = '';

  constructor(private readonly app: App) {}

  /** Cabecera Cookie actual, para peticiones que no pasan por `inject` (p. ej. SSE con fetch). */
  cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  async request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    payload?: unknown,
    headers: Record<string, string> = {},
  ): Promise<LightMyRequestResponse> {
    const cookie = this.cookieHeader();
    const response = await this.app.inject({
      method,
      url,
      headers: {
        origin: TEST_ORIGIN,
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
    for (const item of response.cookies) {
      if (item.value === '' || item.maxAge === 0) this.cookies.delete(item.name);
      else this.cookies.set(item.name, item.value);
    }
    return response;
  }

  get = (url: string) => this.request('GET', url);
  post = (url: string, payload?: unknown) => this.request('POST', url, payload ?? {});
  put = (url: string, payload?: unknown) => this.request('PUT', url, payload ?? {});
  patch = (url: string, payload?: unknown) => this.request('PATCH', url, payload ?? {});
  delete = (url: string, payload?: unknown) => this.request('DELETE', url, payload);

  /** JSON de la respuesta, comprobando antes el codigo de estado esperado. */
  async json<T = any>(response: LightMyRequestResponse, status = 200): Promise<T> {
    if (response.statusCode !== status) {
      throw new Error(`Esperaba ${status} y llego ${response.statusCode}: ${response.body}`);
    }
    return response.json() as T;
  }

  async signUp(name: string, email: string, password = 'contraseña-segura-1') {
    const response = await this.post('/api/v1/auth/sign-up/email', { name, email, password });
    const body = await this.json<{ user: { id: string } }>(response);
    this.userId = body.user.id;
    return body;
  }

  async signIn(email: string, password = 'contraseña-segura-1') {
    const response = await this.post('/api/v1/auth/sign-in/email', { email, password });
    return response;
  }

  clearCookies() {
    this.cookies.clear();
  }
}
