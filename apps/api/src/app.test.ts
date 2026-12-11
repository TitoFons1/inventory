import { healthResponseSchema } from '@piso/shared';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './test/helpers';

describe('sistema', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  it('GET /api/v1/health responde ok y confirma que la base de datos esta arriba', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json())).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('envia cabeceras de seguridad, incluida una CSP estricta', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  it('GET /api/v1/config publica si el registro esta abierto', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/api/v1/config' });
    expect(response.json()).toEqual({ allowSignup: true });
  });

  it('una ruta inexistente da un 404 en JSON', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/api/v1/nada' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ statusCode: 404, error: 'not_found' });
  });

  it('con el registro cerrado no se pueden crear cuentas', async () => {
    const closed = await createTestApp({ ALLOW_SIGNUP: 'false' });
    try {
      const response = await closed.client().post('/api/v1/auth/sign-up/email', {
        name: 'X',
        email: 'x@example.com',
        password: 'contraseña-segura-1',
      });
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
    } finally {
      await closed.close();
    }
  });
});

describe('servir la web desde la API (produccion)', () => {
  let web: string;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;

  beforeAll(async () => {
    web = mkdtempSync(join(tmpdir(), 'piso-web-'));
    mkdirSync(join(web, 'assets'));
    writeFileSync(join(web, 'index.html'), '<!doctype html><div id="root"></div>');
    writeFileSync(join(web, 'assets', 'app-abc123.js'), 'console.log(1)');
    ctx = await createTestApp({ WEB_DIST: web });
  });
  afterAll(async () => {
    await ctx.close();
    rmSync(web, { recursive: true, force: true });
  });

  it('una ruta del cliente devuelve index.html y los assets se cachean para siempre', async () => {
    const page = await ctx.app.inject({ method: 'GET', url: '/gastos' });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('id="root"');
    expect(page.headers['cache-control']).toBe('no-cache');
    const asset = await ctx.app.inject({ method: 'GET', url: '/assets/app-abc123.js' });
    expect(asset.headers['cache-control']).toContain('immutable');
  });

  it('una ruta de API desconocida sigue siendo un 404 en JSON', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/api/v1/nada' });
    expect(response.statusCode).toBe(404);
    expect(response.json().error).toBe('not_found');
  });
});
