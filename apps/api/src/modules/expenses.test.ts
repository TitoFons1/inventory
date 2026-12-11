import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { expenseShare } from '../db/schema';
import { purgeDeleted } from '../lib/purge';
import { createTestApp, type TestClient } from '../test/helpers';

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

describe('gastos, facturas y saldo', () => {
  let t: TestApp;
  let ana: TestClient;
  let rober: TestClient;
  let sections: Record<string, string>;

  const expenseBody = (overrides: Record<string, unknown> = {}) => ({
    title: 'Mercadona',
    amountCents: 6000,
    date: '2026-12-05',
    sectionId: sections['Despensa'],
    paidBy: ana.userId,
    splitWith: [ana.userId, rober.userId],
    ...overrides,
  });
  const balance = async () => ana.json(await ana.get('/api/v1/balance'));
  const net = (b: any, userId: string) =>
    b.balances.find((x: any) => x.userId === userId)?.netCents;

  beforeEach(async () => {
    t = await createTestApp();
    ana = t.client();
    rober = t.client();
    await ana.signUp('Ana', 'ana@example.com');
    await rober.signUp('Rober', 'rober@example.com');
    const piso = await ana.json(await ana.post('/api/v1/household', { name: 'Casa' }), 201);
    await rober.json(await rober.post('/api/v1/household/join', { code: piso.joinCode }));
    const inv = await ana.json(await ana.get('/api/v1/inventory'));
    sections = Object.fromEntries(inv.sections.map((s: any) => [s.name, s.id]));
  });
  afterEach(() => t.close());

  it('un gasto a medias deja a quien paga a favor de la mitad', async () => {
    const created = await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    expect(created.shares).toHaveLength(2);
    expect(created.shares).toEqual(
      expect.arrayContaining([
        { userId: ana.userId, amountCents: 3000 },
        { userId: rober.userId, amountCents: 3000 },
      ]),
    );
    const b = await balance();
    expect(net(b, ana.userId)).toBe(3000);
    expect(net(b, rober.userId)).toBe(-3000);
    expect(b.transfers).toEqual([{ from: rober.userId, to: ana.userId, amountCents: 3000 }]);
  });

  it('saldar cuentas deja el saldo a cero', async () => {
    await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    await rober.json(
      await rober.post(
        '/api/v1/expenses',
        expenseBody({ paidBy: rober.userId, amountCents: 1001 }),
      ),
      201,
    );
    const before = await balance();
    const [transfer] = before.transfers;
    expect(transfer).toMatchObject({ from: rober.userId, to: ana.userId });

    const settlement = await rober.json(
      await rober.post('/api/v1/settlements', {
        fromUserId: transfer.from,
        toUserId: transfer.to,
        amountCents: transfer.amountCents,
        date: '2026-12-09',
      }),
      201,
    );
    expect(settlement).toMatchObject({ kind: 'settlement', title: 'Rober paga a Ana' });
    const after = await balance();
    expect(after.balances.every((x: any) => x.netCents === 0)).toBe(true);
    expect(after.transfers).toEqual([]);

    // Un pago no se edita (se borra y se rehace).
    expect(
      (await ana.patch(`/api/v1/expenses/${settlement.id}`, { amountCents: 1 })).statusCode,
    ).toBe(400);
  });

  it('el mes lista sus gastos y compara con el anterior sin contar pagos entre personas', async () => {
    await ana.json(await ana.post('/api/v1/expenses', expenseBody({ date: '2026-11-30' })), 201);
    await ana.json(
      await ana.post('/api/v1/settlements', {
        fromUserId: rober.userId,
        toUserId: ana.userId,
        amountCents: 500,
        date: '2026-11-15',
      }),
      201,
    );
    await ana.json(await ana.post('/api/v1/expenses', expenseBody({ date: '2026-12-01' })), 201);
    await ana.json(await ana.post('/api/v1/expenses', expenseBody({ date: '2026-12-31' })), 201);
    await ana.json(await ana.post('/api/v1/expenses', expenseBody({ date: '2027-01-01' })), 201);

    const december = await ana.json(await ana.get('/api/v1/expenses?month=2026-12'));
    expect(december.expenses.map((e: any) => e.date)).toEqual(['2026-12-31', '2026-12-01']);
    expect(december.previousTotalCents).toBe(6000);
    expect((await ana.get('/api/v1/expenses?month=2026-13')).statusCode).toBe(400);
  });

  it('editar el importe reparte de nuevo entre las mismas personas', async () => {
    const created = await ana.json(
      await ana.post('/api/v1/expenses', expenseBody({ splitWith: [rober.userId] })),
      201,
    );
    const edited = await ana.json(
      await ana.patch(`/api/v1/expenses/${created.id}`, { amountCents: 2500, title: 'Farmacia' }),
    );
    expect(edited).toMatchObject({ title: 'Farmacia', amountCents: 2500 });
    expect(edited.shares).toEqual([{ userId: rober.userId, amountCents: 2500 }]);

    const resplit = await ana.json(
      await ana.patch(`/api/v1/expenses/${created.id}`, {
        splitWith: [ana.userId, rober.userId],
      }),
    );
    expect(resplit.shares.map((s: any) => s.amountCents)).toEqual([1250, 1250]);
  });

  it('borrar y recuperar un gasto mueve el saldo', async () => {
    const created = await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    await ana.json(await ana.delete(`/api/v1/expenses/${created.id}`));
    expect(net(await balance(), ana.userId)).toBe(0);
    await ana.json(await ana.post(`/api/v1/expenses/${created.id}/restore`));
    expect(net(await balance(), ana.userId)).toBe(3000);
  });

  it('valida personas, seccion y factura del propio piso', async () => {
    const intrusa = t.client();
    await intrusa.signUp('Intrusa', 'intrusa@example.com');
    await intrusa.json(await intrusa.post('/api/v1/household', { name: 'Otro' }), 201);

    const stranger = await ana.post(
      '/api/v1/expenses',
      expenseBody({ splitWith: [intrusa.userId] }),
    );
    expect(stranger.json().error).toBe('not_a_member');
    const foreignSection = await intrusa.post(
      '/api/v1/expenses',
      expenseBody({ paidBy: intrusa.userId, splitWith: [intrusa.userId] }),
    );
    expect(foreignSection.statusCode).toBe(404);

    const created = await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    expect((await intrusa.get('/api/v1/expenses?month=2026-12')).json().expenses).toEqual([]);
    expect((await intrusa.delete(`/api/v1/expenses/${created.id}`)).statusCode).toBe(404);
    expect(
      net(await intrusa.json(await intrusa.get('/api/v1/balance')), ana.userId),
    ).toBeUndefined();
  });

  it('facturas fijas: crear, registrar una vez por mes, editar, pausar y borrar', async () => {
    const luz = await ana.json(
      await ana.post('/api/v1/bills', {
        name: 'Luz',
        icon: 'lightbulb',
        sectionId: sections['Facturas'],
        everyMonths: 1,
        startMonth: '2026-12',
        estimateCents: 4500,
      }),
      201,
    );
    const register = () =>
      ana.post(
        '/api/v1/expenses',
        expenseBody({
          title: 'Luz',
          amountCents: 4730,
          sectionId: sections['Facturas'],
          billId: luz.id,
          period: '2026-12',
        }),
      );
    const registered = await ana.json(await register(), 201);
    expect(registered).toMatchObject({ billId: luz.id, period: '2026-12' });
    const twice = await register();
    expect(twice.statusCode).toBe(409);
    expect(twice.json().error).toBe('bill_already_registered');

    // Sin mes no se puede registrar una factura.
    const noPeriod = await ana.post(
      '/api/v1/expenses',
      expenseBody({ billId: luz.id, period: null }),
    );
    expect(noPeriod.json().error).toBe('period_required');

    const paused = await ana.json(await ana.patch(`/api/v1/bills/${luz.id}`, { active: false }));
    expect(paused.active).toBe(false);
    expect((await ana.patch(`/api/v1/bills/${luz.id}`, { everyMonths: 5 })).statusCode).toBe(400);

    await ana.json(await ana.delete(`/api/v1/bills/${luz.id}`));
    expect(await ana.json(await ana.get('/api/v1/bills'))).toHaveLength(4); // las de ejemplo
    await ana.json(await ana.post(`/api/v1/bills/${luz.id}/restore`));
    expect(await ana.json(await ana.get('/api/v1/bills'))).toHaveLength(5);
  });

  it('el saldo incluye a quien ya se fue del piso', async () => {
    await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    await rober.json(await rober.post('/api/v1/household/leave'));
    const b = await balance();
    expect(net(b, rober.userId)).toBe(-3000);
  });

  it('pasados 30 dias se eliminan de verdad los borrados (con su reparto)', async () => {
    const created = await ana.json(await ana.post('/api/v1/expenses', expenseBody()), 201);
    await ana.json(await ana.delete(`/api/v1/expenses/${created.id}`));
    const { db } = t.database;
    expect(await purgeDeleted(db)).toBe(0);
    const later = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    expect(await purgeDeleted(db, later)).toBe(1);
    expect(await db.select().from(expenseShare)).toEqual([]);
    expect((await ana.post(`/api/v1/expenses/${created.id}/restore`)).statusCode).toBe(404);
  });
});
