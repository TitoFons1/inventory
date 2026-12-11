import type { Item } from '@piso/shared';
import { describe, expect, it } from 'vitest';
import { optimisticItem } from './itemAction';

const base: Item = {
  id: 'i1',
  sectionId: 's1',
  name: 'Leche',
  status: 'ok',
  onList: false,
  quantity: null,
  unit: null,
  minQuantity: null,
  note: null,
  updatedAt: '2026-12-09T10:00:00.000Z',
  updatedBy: null,
  lastBoughtAt: null,
  lastBoughtBy: null,
};

/** La pantalla cambia al tocar igual que cambiara en el servidor (mismas reglas de shared). */
describe('cambio inmediato en pantalla', () => {
  it('marcar Falta lo pone en la lista', () => {
    const next = optimisticItem(base, { itemId: 'i1', kind: 'patch', change: { status: 'out' } });
    expect(next).toMatchObject({ status: 'out', onList: true });
  });

  it('tachar repone y apunta quien y cuando', () => {
    const listed = { ...base, status: 'out' as const, onList: true };
    const next = optimisticItem(listed, {
      itemId: 'i1',
      kind: 'buy',
      by: 'ana',
      at: '2026-12-09T11:00:00.000Z',
    });
    expect(next).toMatchObject({
      status: 'ok',
      onList: false,
      lastBoughtBy: 'ana',
      lastBoughtAt: '2026-12-09T11:00:00.000Z',
    });
  });

  it('tachar algo que ya no esta en la lista (lo tacho la otra persona) no cambia nada', () => {
    const next = optimisticItem(base, { itemId: 'i1', kind: 'buy', by: 'ana', at: 'x' });
    expect(next).toBe(base);
  });

  it('desmarcar lo devuelve a la lista', () => {
    const bought = { ...base, lastBoughtAt: '2026-12-09T11:00:00.000Z', lastBoughtBy: 'ana' };
    expect(optimisticItem(bought, { itemId: 'i1', kind: 'unbuy' })).toMatchObject({
      onList: true,
      lastBoughtAt: null,
    });
  });

  it('bajar la cantidad del minimo pasa a Queda poco', () => {
    const tracked = { ...base, quantity: 6, minQuantity: 2, unit: 'ud' };
    const next = optimisticItem(tracked, { itemId: 'i1', kind: 'patch', change: { quantity: 2 } });
    expect(next).toMatchObject({ status: 'low', onList: true, quantity: 2 });
  });
});
