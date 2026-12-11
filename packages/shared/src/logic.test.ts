import { describe, expect, it } from 'vitest';
import { computeBalances, settleUp } from './balances';
import { formatJoinCode, normalizeJoinCode } from './constants';
import {
  applyPurchase,
  applyStockChange,
  compareNames,
  normalizeName,
  statusForQuantity,
  type StockState,
} from './inventory';
import { centsToInput, parseAmount, splitEqually } from './money';
import {
  addMonths,
  currentMonth,
  daysInMonth,
  monthOfDate,
  isBillDue,
  isValidDate,
  monthsBetween,
  nextDueMonth,
  todayIso,
} from './months';
import { createExpenseSchema, joinHouseholdSchema } from './index';

describe('splitEqually', () => {
  it('reparte exacto y da los centimos sobrantes a los primeros', () => {
    expect(splitEqually(1000, ['a', 'b', 'c'])).toEqual([
      { userId: 'a', amountCents: 334 },
      { userId: 'b', amountCents: 333 },
      { userId: 'c', amountCents: 333 },
    ]);
    expect(splitEqually(1001, ['a', 'b'])).toEqual([
      { userId: 'a', amountCents: 501 },
      { userId: 'b', amountCents: 500 },
    ]);
  });

  it('la suma es siempre el total', () => {
    for (const total of [1, 7, 99, 1234, 99_999]) {
      for (const people of [1, 2, 3, 4, 7]) {
        const ids = Array.from({ length: people }, (_, i) => `u${i}`);
        const sum = splitEqually(total, ids).reduce((acc, s) => acc + s.amountCents, 0);
        expect(sum).toBe(total);
      }
    }
  });

  it('ignora duplicados y rechaza entradas invalidas', () => {
    expect(splitEqually(100, ['a', 'a'])).toEqual([{ userId: 'a', amountCents: 100 }]);
    expect(() => splitEqually(100, [])).toThrow();
    expect(() => splitEqually(1.5, ['a'])).toThrow();
    expect(() => splitEqually(-1, ['a'])).toThrow();
  });
});

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['12.50', 1250],
    ['0,99', 99],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1.234', 123400],
    ['12 €', 1200],
    [' 45,3 ', 4530],
  ])('%s → %i', (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it.each(['', 'abc', '-5', '12,345', '1,2,3', '€'])('%s no es un importe', (input) => {
    expect(parseAmount(input)).toBeNull();
  });

  it('centsToInput es la vuelta de parseAmount', () => {
    expect(centsToInput(1250)).toBe('12,50');
    expect(centsToInput(5)).toBe('0,05');
    expect(centsToInput(-1999)).toBe('-19,99');
    expect(parseAmount(centsToInput(98765))).toBe(98765);
  });
});

describe('meses', () => {
  it('suma y resta meses cruzando años', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-03', 12)).toBe('2027-03');
    expect(monthsBetween('2026-11', '2027-02')).toBe(3);
    expect(monthsBetween('2027-02', '2026-11')).toBe(-3);
  });

  it('valida fechas reales', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2027-02-29')).toBe(false);
    expect(isValidDate('2026-04-31')).toBe(false);
    expect(isValidDate('2026-4-1')).toBe(false);
    expect(daysInMonth('2027-02')).toBe(28);
    expect(daysInMonth('2026-12')).toBe(31);
  });

  it('hoy usa la hora local del dispositivo', () => {
    const now = new Date(2026, 11, 31, 23, 30);
    expect(todayIso(now)).toBe('2026-12-31');
    expect(currentMonth(now)).toBe('2026-12');
  });

  it('las facturas tocan cada N meses desde su primer mes', () => {
    const agua = { everyMonths: 3, startMonth: '2027-01', active: true };
    const due = [
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-07',
      '2028-01',
    ].filter((month) => isBillDue(agua, month));
    expect(due).toEqual(['2027-01', '2027-04', '2027-07', '2028-01']);
    expect(isBillDue({ ...agua, active: false }, '2027-01')).toBe(false);
    expect(isBillDue({ everyMonths: 1, startMonth: '2026-01', active: true }, '2026-12')).toBe(
      true,
    );
  });

  it('calcula el proximo mes de una factura', () => {
    const gas = { everyMonths: 2, startMonth: '2026-11', active: true };
    expect(nextDueMonth(gas, '2026-10')).toBe('2026-11');
    expect(nextDueMonth(gas, '2026-11')).toBe('2026-11');
    expect(nextDueMonth(gas, '2026-12')).toBe('2027-01');
    expect(nextDueMonth({ ...gas, active: false }, '2026-12')).toBeNull();
  });
});

describe('inventario', () => {
  const base: StockState = { status: 'ok', onList: false, quantity: null, minQuantity: null };

  it('Falta y Queda poco entran en la lista; Hay sale', () => {
    const out = applyStockChange(base, { status: 'out' });
    expect(out).toMatchObject({ status: 'out', onList: true });
    const low = applyStockChange(base, { status: 'low' });
    expect(low).toMatchObject({ status: 'low', onList: true });
    expect(applyStockChange(out, { status: 'ok' })).toMatchObject({ status: 'ok', onList: false });
  });

  it('pasar de Falta a Queda poco no saca de la lista', () => {
    const out = applyStockChange(base, { status: 'out' });
    expect(applyStockChange(out, { status: 'low' })).toMatchObject({ onList: true });
  });

  it('añadir a mano a la lista no cambia el estado', () => {
    const listed = applyStockChange(base, { onList: true });
    expect(listed).toMatchObject({ status: 'ok', onList: true });
    // Cambiar algo que no es el estado no lo saca de la lista.
    expect(applyStockChange(listed, { quantity: 3 })).toMatchObject({ onList: true });
  });

  it('la cantidad decide el estado si hay minimo', () => {
    const tracked: StockState = { ...base, quantity: 4, minQuantity: 2 };
    expect(applyStockChange(tracked, { quantity: 2 })).toMatchObject({
      status: 'low',
      onList: true,
    });
    expect(applyStockChange(tracked, { quantity: 0 })).toMatchObject({
      status: 'out',
      onList: true,
    });
    expect(applyStockChange(tracked, { minQuantity: 5 })).toMatchObject({ status: 'low' });
    // Sin minimo, solo el 0 decide.
    expect(statusForQuantity(3, null)).toBeNull();
    expect(statusForQuantity(0, null)).toBe('out');
    expect(statusForQuantity(null, 2)).toBeNull();
  });

  it('un estado elegido a mano gana a la cantidad', () => {
    const tracked: StockState = { ...base, quantity: 4, minQuantity: 2 };
    expect(applyStockChange(tracked, { quantity: 1, status: 'ok' })).toMatchObject({
      status: 'ok',
      onList: false,
    });
  });

  it('comprar repone: Hay, fuera de la lista y cantidad por encima del minimo', () => {
    expect(applyPurchase({ status: 'out', onList: true, quantity: 0, minQuantity: 2 })).toEqual({
      status: 'ok',
      onList: false,
      quantity: 3,
      minQuantity: 2,
    });
    expect(applyPurchase({ status: 'out', onList: true, quantity: 0, minQuantity: null })).toEqual({
      status: 'ok',
      onList: false,
      quantity: 1,
      minQuantity: null,
    });
    expect(
      applyPurchase({ status: 'low', onList: true, quantity: null, minQuantity: null }),
    ).toMatchObject({ status: 'ok', onList: false, quantity: null });
    // Si ya habia de sobra (estaba en la lista a mano), la cantidad no se toca.
    expect(
      applyPurchase({ status: 'ok', onList: true, quantity: 6, minQuantity: 2 }).quantity,
    ).toBe(6);
  });
});

describe('nombres', () => {
  it('ordena en español y compara sin tildes ni mayusculas', () => {
    expect(['Pasta', 'Ñoquis', 'Arroz', 'azúcar', 'Nata'].sort(compareNames)).toEqual([
      'Arroz',
      'azúcar',
      'Nata',
      'Ñoquis',
      'Pasta',
    ]);
    expect(normalizeName('  Café   Molido ')).toBe('cafe molido');
    expect(monthOfDate('2026-12-31')).toBe('2026-12');
  });
});

describe('saldos', () => {
  it('a medias: quien paga queda a favor de la mitad', () => {
    const balances = computeBalances([
      { paidBy: 'ana', amountCents: 6000, shares: splitEqually(6000, ['ana', 'rober']) },
    ]);
    expect(Object.fromEntries(balances)).toEqual({ ana: 3000, rober: -3000 });
    expect(settleUp(balances)).toEqual([{ from: 'rober', to: 'ana', amountCents: 3000 }]);
  });

  it('se compensan gastos cruzados y saldar deja todo a cero', () => {
    const entries = [
      { paidBy: 'ana', amountCents: 6000, shares: splitEqually(6000, ['ana', 'rober']) },
      { paidBy: 'rober', amountCents: 2000, shares: splitEqually(2000, ['ana', 'rober']) },
      // Gasto solo de Rober que paga Ana: Rober le debe todo.
      { paidBy: 'ana', amountCents: 500, shares: splitEqually(500, ['rober']) },
    ];
    const balances = computeBalances(entries);
    expect(balances.get('ana')).toBe(2500);
    const [transfer] = settleUp(balances);
    expect(transfer).toEqual({ from: 'rober', to: 'ana', amountCents: 2500 });
    // Saldar: paga quien debe, se asigna entero a quien cobra.
    const settled = computeBalances([
      ...entries,
      { paidBy: 'rober', amountCents: 2500, shares: [{ userId: 'ana', amountCents: 2500 }] },
    ]);
    expect([...settled.values()].every((cents) => cents === 0)).toBe(true);
    expect(settleUp(settled)).toEqual([]);
  });

  it('con tres personas salen pagos minimos y la suma cuadra', () => {
    const balances = new Map([
      ['a', 5000],
      ['b', -3000],
      ['c', -2000],
    ]);
    expect(settleUp(balances)).toEqual([
      { from: 'b', to: 'a', amountCents: 3000 },
      { from: 'c', to: 'a', amountCents: 2000 },
    ]);
  });
});

describe('esquemas', () => {
  it('normaliza el codigo de union', () => {
    expect(normalizeJoinCode(' k7qm-4xd9 ')).toBe('K7QM4XD9');
    expect(formatJoinCode('K7QM4XD9')).toBe('K7QM-4XD9');
    expect(joinHouseholdSchema.parse({ code: 'k7qm-4xd9' })).toEqual({ code: 'K7QM4XD9' });
    expect(joinHouseholdSchema.safeParse({ code: 'K7QM' }).success).toBe(false);
  });

  it('un gasto exige importe > 0, fecha real y alguien con quien repartir', () => {
    const valid = {
      title: 'Mercadona',
      amountCents: 4520,
      date: '2026-12-09',
      paidBy: 'u1',
      splitWith: ['u1', 'u2'],
    };
    expect(createExpenseSchema.parse(valid)).toMatchObject({
      sectionId: null,
      note: null,
      billId: null,
    });
    expect(createExpenseSchema.safeParse({ ...valid, amountCents: 0 }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, date: '2026-02-30' }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, splitWith: [] }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, title: '   ' }).success).toBe(false);
  });
});
