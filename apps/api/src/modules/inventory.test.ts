import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestClient } from '../test/helpers';

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

describe('inventario y lista de la compra', () => {
  let t: TestApp;
  let ana: TestClient;
  let rober: TestClient;
  let sections: Record<string, string>;

  const inventory = async (client: TestClient = ana) =>
    client.json(await client.get('/api/v1/inventory'));
  const itemNamed = async (name: string) =>
    (await inventory()).items.find((i: any) => i.name === name);

  beforeEach(async () => {
    t = await createTestApp();
    ana = t.client();
    rober = t.client();
    await ana.signUp('Ana', 'ana@example.com');
    await rober.signUp('Rober', 'rober@example.com');
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    const inv = await inventory();
    sections = Object.fromEntries(inv.sections.map((s: any) => [s.name, s.id]));
  });
  afterEach(() => t.close());

  it('marcar Falta lo pone en la lista y tacharlo lo repone', async () => {
    const leche = await itemNamed('Leche');
    const out = await rober.json(await rober.patch(`/api/v1/items/${leche.id}`, { status: 'out' }));
    expect(out).toMatchObject({ status: 'out', onList: true, updatedBy: rober.userId });

    const bought = await ana.json(await ana.post(`/api/v1/items/${leche.id}/buy`));
    expect(bought).toMatchObject({ status: 'ok', onList: false, lastBoughtBy: ana.userId });
    expect(bought.lastBoughtAt).not.toBeNull();

    // Desmarcar por error: vuelve a la lista como estaba.
    const undone = await ana.json(await ana.post(`/api/v1/items/${leche.id}/unbuy`));
    expect(undone).toMatchObject({ status: 'out', onList: true, lastBoughtAt: null });
  });

  it('con cantidad y minimo, la cantidad decide el estado', async () => {
    const huevos = await itemNamed('Huevos');
    await ana.json(
      await ana.patch(`/api/v1/items/${huevos.id}`, { quantity: 12, minQuantity: 4, unit: 'ud' }),
    );
    const low = await ana.json(await ana.patch(`/api/v1/items/${huevos.id}`, { quantity: 3 }));
    expect(low).toMatchObject({ status: 'low', onList: true, quantity: 3 });
    const bought = await ana.json(await ana.post(`/api/v1/items/${huevos.id}/buy`));
    expect(bought).toMatchObject({ status: 'ok', quantity: 5 });
    const undone = await ana.json(await ana.post(`/api/v1/items/${huevos.id}/unbuy`));
    expect(undone).toMatchObject({ status: 'low', quantity: 3, onList: true });
  });

  it('añadir a la lista a mano sin que falte', async () => {
    const cafe = await itemNamed('Café');
    const listed = await ana.json(await ana.patch(`/api/v1/items/${cafe.id}`, { onList: true }));
    expect(listed).toMatchObject({ status: 'ok', onList: true });
  });

  it('crear, renombrar, mover, borrar y recuperar un articulo', async () => {
    const created = await ana.json(
      await ana.post('/api/v1/items', {
        sectionId: sections['Limpieza'],
        name: 'Suavizante',
        status: 'out',
      }),
      201,
    );
    expect(created).toMatchObject({ status: 'out', onList: true });

    const moved = await ana.json(
      await ana.patch(`/api/v1/items/${created.id}`, {
        name: 'Suavizante ropa',
        sectionId: sections['Baño e higiene'],
      }),
    );
    expect(moved).toMatchObject({ name: 'Suavizante ropa', sectionId: sections['Baño e higiene'] });

    await ana.json(await ana.delete(`/api/v1/items/${created.id}`));
    expect((await inventory()).items.some((i: any) => i.id === created.id)).toBe(false);
    await ana.json(await ana.post(`/api/v1/items/${created.id}/restore`));
    expect((await inventory()).items.some((i: any) => i.id === created.id)).toBe(true);
  });

  it('no permite duplicados (sin distinguir tildes ni mayusculas)', async () => {
    const response = await ana.post('/api/v1/items', {
      sectionId: sections['Despensa'],
      name: '  cafe ',
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'duplicate_item', itemId: expect.any(String) });
  });

  it('una seccion solo de gastos no admite articulos', async () => {
    const response = await ana.post('/api/v1/items', {
      sectionId: sections['Facturas'],
      name: 'Bombillas',
    });
    expect(response.statusCode).toBe(400);
    const toExpenses = await ana.patch(`/api/v1/sections/${sections['Despensa']}`, {
      kind: 'expenses',
    });
    expect(toExpenses.json().error).toBe('section_has_items');
  });

  it('secciones: crear, editar, ordenar, borrar con sus articulos y recuperarlas', async () => {
    const mascota = await ana.json(
      await ana.post('/api/v1/sections', { name: 'Mascota', icon: 'cat', color: 'rosa' }),
      201,
    );
    expect(mascota).toMatchObject({ kind: 'inventory', position: 6 });
    await ana.json(
      await ana.post('/api/v1/items', { sectionId: mascota.id, name: 'Pienso', status: 'low' }),
      201,
    );
    const edited = await ana.json(
      await ana.patch(`/api/v1/sections/${mascota.id}`, { name: 'Gata', icon: 'paw-print' }),
    );
    expect(edited).toMatchObject({ name: 'Gata', icon: 'paw-print', color: 'rosa' });

    const ids = (await inventory()).sections.map((s: any) => s.id);
    await ana.json(
      await ana.put('/api/v1/sections/order', { ids: [mascota.id, ...ids.slice(0, -1)] }),
    );
    expect((await inventory()).sections[0].id).toBe(mascota.id);

    // Un articulo borrado antes no vuelve al recuperar la seccion.
    const arena = await ana.json(
      await ana.post('/api/v1/items', { sectionId: mascota.id, name: 'Arena' }),
      201,
    );
    await ana.json(await ana.delete(`/api/v1/items/${arena.id}`));

    await ana.json(await ana.delete(`/api/v1/sections/${mascota.id}`));
    let inv = await inventory();
    expect(inv.sections.some((s: any) => s.id === mascota.id)).toBe(false);
    expect(inv.items.some((i: any) => i.name === 'Pienso')).toBe(false);

    await ana.json(await ana.post(`/api/v1/sections/${mascota.id}/restore`));
    inv = await inventory();
    expect(inv.items.some((i: any) => i.name === 'Pienso')).toBe(true);
    expect(inv.items.some((i: any) => i.name === 'Arena')).toBe(false);
  });

  it('terminar la compra registra el ticket y marca la hora', async () => {
    const result = await rober.json(
      await rober.post('/api/v1/shopping/checkout', {
        expense: {
          title: 'Mercadona',
          amountCents: 4380,
          date: '2026-12-09',
          sectionId: sections['Despensa'],
          paidBy: rober.userId,
          splitWith: [ana.userId, rober.userId],
        },
      }),
    );
    expect(result.expenseId).toEqual(expect.any(String));
    const piso = await ana.json(await ana.get('/api/v1/household'));
    expect(piso.lastCheckoutAt).not.toBeNull();
    const month = await ana.json(await ana.get('/api/v1/expenses?month=2026-12'));
    expect(month.expenses).toHaveLength(1);

    // Sin gasto: solo vacia el carro.
    const bare = await ana.json(await ana.post('/api/v1/shopping/checkout', { expense: null }));
    expect(bare.expenseId).toBeNull();
  });

  it('otro piso no ve ni toca nada (404, no 403)', async () => {
    const intrusa = t.client();
    await intrusa.signUp('Intrusa', 'intrusa@example.com');
    await intrusa.json(await intrusa.post('/api/v1/household', { name: 'Otro' }), 201);
    const leche = await itemNamed('Leche');

    expect((await intrusa.patch(`/api/v1/items/${leche.id}`, { status: 'out' })).statusCode).toBe(
      404,
    );
    expect((await intrusa.post(`/api/v1/items/${leche.id}/buy`)).statusCode).toBe(404);
    expect((await intrusa.delete(`/api/v1/items/${leche.id}`)).statusCode).toBe(404);
    expect((await intrusa.delete(`/api/v1/sections/${sections['Despensa']}`)).statusCode).toBe(404);
    expect(
      (await intrusa.post('/api/v1/items', { sectionId: sections['Despensa'], name: 'X' }))
        .statusCode,
    ).toBe(404);
    // Reordenar con ids ajenos no los mueve.
    await intrusa.json(
      await intrusa.put('/api/v1/sections/order', { ids: [sections['Despensa']] }),
    );
    expect((await inventory()).sections[0].name).toBe('Despensa');
    expect((await itemNamed('Leche')).status).toBe('ok');
  });
});
