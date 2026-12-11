import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, TEST_ORIGIN, type TestClient } from '../test/helpers';

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

/**
 * El canal SSE se prueba con un servidor real (inject no sirve para respuestas que no terminan):
 * se abre el flujo con fetch y se leen los eventos que llegan.
 */
describe('tiempo real', () => {
  let t: TestApp;
  let ana: TestClient;
  let rober: TestClient;
  let base: string;

  beforeEach(async () => {
    t = await createTestApp();
    ana = t.client();
    rober = t.client();
    await ana.signUp('Ana', 'ana@example.com');
    await rober.signUp('Rober', 'rober@example.com');
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    base = await t.app.listen({ port: 0, host: '127.0.0.1' });
  });
  afterEach(() => t.close());

  async function openStream(client: TestClient) {
    const response = await fetch(`${base}/api/v1/events`, {
      headers: { cookie: client.cookieHeader(), origin: TEST_ORIGIN },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    return {
      /** Espera al siguiente evento con ese nombre y devuelve sus datos. */
      async next(name: string): Promise<any> {
        for (;;) {
          const match = buffer.match(new RegExp(`event: ${name}\\ndata: (.*)\\n\\n`));
          if (match) {
            buffer = buffer.slice(buffer.indexOf(match[0]) + match[0].length);
            return JSON.parse(match[1]!);
          }
          const { value, done } = await reader.read();
          if (done) throw new Error('El flujo se ha cerrado');
          buffer += decoder.decode(value, { stream: true });
        }
      },
      close: () => reader.cancel(),
    };
  }

  it('un cambio de Ana llega a Rober con la pestaña de origen', async () => {
    const stream = await openStream(rober);
    await stream.next('ready');
    const inv = await ana.json(await ana.get('/api/v1/inventory'));
    await ana.request(
      'PATCH',
      `/api/v1/items/${inv.items[0].id}`,
      { status: 'out' },
      { 'x-client-id': 'pestana-ana-1' },
    );
    expect(await stream.next('changed')).toEqual({ origin: 'pestana-ana-1' });
    await stream.close();
  });

  it('las lecturas y los errores no avisan; otro piso no recibe nada', async () => {
    const intrusa = t.client();
    await intrusa.signUp('Intrusa', 'intrusa@example.com');
    await intrusa.json(await intrusa.post('/api/v1/household', { name: 'Otro' }), 201);
    const foreign = await openStream(intrusa);
    await foreign.next('ready');
    const stream = await openStream(rober);
    await stream.next('ready');

    await ana.get('/api/v1/inventory');
    await ana.patch('/api/v1/items/no-existe', { status: 'out' });
    await ana.post('/api/v1/sections', { name: 'Nueva' });
    // El primer aviso que llega es el de la seccion: ni la lectura ni el 404 avisaron.
    expect(await stream.next('changed')).toEqual({ origin: null });

    const raced = await Promise.race([
      foreign.next('changed').then(() => 'recibido'),
      new Promise((resolve) => setTimeout(() => resolve('nada'), 200)),
    ]);
    expect(raced).toBe('nada');
    await stream.close();
    await foreign.close();
  });

  it('sin piso no se puede abrir el canal', async () => {
    const solo = t.client();
    await solo.signUp('Solo', 'solo@example.com');
    const response = await fetch(`${base}/api/v1/events`, {
      headers: { cookie: solo.cookieHeader() },
    });
    expect(response.status).toBe(409);
  });

  it('al salir del piso se corta su canal', async () => {
    const stream = await openStream(rober);
    await stream.next('ready');
    await rober.json(await rober.post('/api/v1/household/leave'));
    await expect(stream.next('nunca')).rejects.toThrow('cerrado');
  });
});
