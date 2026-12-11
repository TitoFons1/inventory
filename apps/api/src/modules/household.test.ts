import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestClient } from '../test/helpers';

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

describe('pisos', () => {
  let t: TestApp;
  let ana: TestClient;
  let rober: TestClient;

  beforeEach(async () => {
    t = await createTestApp();
    ana = t.client();
    rober = t.client();
    await ana.signUp('Ana', 'ana@example.com');
    await rober.signUp('Rober', 'rober@example.com');
  });
  afterEach(() => t.close());

  it('sin piso, /me lo dice y el resto de rutas piden crear uno', async () => {
    const me = await ana.json(await ana.get('/api/v1/me'));
    expect(me).toMatchObject({ user: { name: 'Ana' }, householdId: null });
    const response = await ana.get('/api/v1/inventory');
    expect(response.statusCode).toBe(409);
    expect(response.json().error).toBe('no_household');
  });

  it('sin sesion: 401', async () => {
    expect((await t.client().get('/api/v1/me')).statusCode).toBe(401);
  });

  it('crear con ejemplos precarga secciones, articulos y facturas', async () => {
    const piso = await ana.json(
      await ana.post('/api/v1/household', { name: 'Piso Delicias', withExamples: true }),
      201,
    );
    expect(piso.joinCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(piso.members).toEqual([expect.objectContaining({ name: 'Ana', role: 'owner' })]);

    const inventory = await ana.json(await ana.get('/api/v1/inventory'));
    expect(inventory.sections.map((s: any) => s.name)).toEqual([
      'Despensa',
      'Nevera y frescos',
      'Limpieza',
      'Baño e higiene',
      'Facturas',
      'Otros gastos',
    ]);
    expect(inventory.items.length).toBeGreaterThan(20);
    expect(inventory.items.every((i: any) => i.status === 'ok' && !i.onList)).toBe(true);

    const bills = await ana.json(await ana.get('/api/v1/bills'));
    expect(bills.map((b: any) => [b.name, b.everyMonths])).toEqual([
      ['Luz', 1],
      ['Internet', 1],
      ['Agua', 3],
      ['Gas', 2],
    ]);
  });

  it('crear sin ejemplos deja solo las secciones', async () => {
    await ana.json(await ana.post('/api/v1/household', { name: 'Casa', withExamples: false }), 201);
    const inventory = await ana.json(await ana.get('/api/v1/inventory'));
    expect(inventory.sections).toHaveLength(6);
    expect(inventory.items).toHaveLength(0);
    expect(await ana.json(await ana.get('/api/v1/bills'))).toEqual([]);
  });

  it('unirse con el codigo (con guion y minusculas) y no se puede estar en dos pisos', async () => {
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    const code = `${piso.joinCode.slice(0, 4)}-${piso.joinCode.slice(4)}`.toLowerCase();
    const joined = await rober.json(await rober.post('/api/v1/household/join', { code }));
    expect(joined.id).toBe(piso.id);
    expect(joined.members.map((m: any) => m.name)).toEqual(['Ana', 'Rober']);

    // Ambos ven lo mismo.
    const a = await ana.json(await ana.get('/api/v1/inventory'));
    const r = await rober.json(await rober.get('/api/v1/inventory'));
    expect(r).toEqual(a);

    const again = await rober.post('/api/v1/household', { name: 'Otro' });
    expect(again.statusCode).toBe(409);
    expect(again.json().error).toBe('already_member');
  });

  it('un codigo que no existe da 404', async () => {
    const response = await rober.post('/api/v1/household/join', { code: 'ZZZZZZZZ' });
    expect(response.statusCode).toBe(404);
    expect(response.json().error).toBe('invalid_code');
    expect((await rober.post('/api/v1/household/join', { code: 'abc' })).statusCode).toBe(400);
  });

  it('regenerar el codigo invalida el anterior (solo la propietaria)', async () => {
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    const third = t.client();
    await third.signUp('Lu', 'lu@example.com');
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    expect((await rober.post('/api/v1/household/code')).statusCode).toBe(403);

    const renewed = await ana.json(await ana.post('/api/v1/household/code'));
    expect(renewed.joinCode).not.toBe(piso.joinCode);
    expect((await third.post('/api/v1/household/join', { code: piso.joinCode })).statusCode).toBe(
      404,
    );
    expect(
      (await third.post('/api/v1/household/join', { code: renewed.joinCode })).statusCode,
    ).toBe(200);
  });

  it('salir pasa la propiedad y conserva el historial; volver lo recupera', async () => {
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    await ana.json(await ana.post('/api/v1/household/leave'));

    const seen = await rober.json(await rober.get('/api/v1/household'));
    const anaRow = seen.members.find((m: any) => m.name === 'Ana');
    expect(anaRow.leftAt).not.toBeNull();
    expect(seen.members.find((m: any) => m.name === 'Rober').role).toBe('owner');
    expect((await ana.json(await ana.get('/api/v1/me'))).householdId).toBeNull();

    await ana.json(await ana.post('/api/v1/household/join', { code: piso.joinCode }));
    const back = await rober.json(await rober.get('/api/v1/household'));
    expect(back.members.filter((m: any) => m.leftAt === null)).toHaveLength(2);
  });

  it('la propietaria puede quitar a alguien, pero no a si misma', async () => {
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    expect((await rober.delete(`/api/v1/household/members/${ana.userId}`)).statusCode).toBe(403);
    expect((await ana.delete(`/api/v1/household/members/${ana.userId}`)).statusCode).toBe(409);
    await ana.json(await ana.delete(`/api/v1/household/members/${rober.userId}`));
    expect((await rober.get('/api/v1/inventory')).statusCode).toBe(409);
  });

  it('cambiar el nombre del piso y el propio', async () => {
    await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    expect((await ana.json(await ana.patch('/api/v1/household', { name: 'Piso 3ºB' }))).name).toBe(
      'Piso 3ºB',
    );
    const me = await ana.json(await ana.patch('/api/v1/me', { name: 'Ana M.' }));
    expect(me.user.name).toBe('Ana M.');
    const piso = await ana.json(await ana.get('/api/v1/household'));
    expect(piso.members[0].name).toBe('Ana M.');
  });

  it('rechaza peticiones que modifican datos desde otro origen', async () => {
    const response = await ana.request(
      'POST',
      '/api/v1/household',
      { name: 'Casa' },
      { origin: 'https://evil.example' },
    );
    expect(response.statusCode).toBe(403);
  });
});
