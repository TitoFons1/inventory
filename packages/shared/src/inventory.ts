import type { ItemStatus } from './constants';

/**
 * Reglas del inventario (docs/01 §5): el estado manda la lista de la compra.
 *
 * - Marcar «Falta» o «Queda poco» lo pone en la lista; marcar «Hay» lo saca.
 * - Con cantidad y minimo, la cantidad decide el estado: 0 → Falta, <= minimo → Queda poco.
 * - Tachar en la lista = comprado: «Hay» y fuera de la lista.
 */

export interface StockState {
  status: ItemStatus;
  onList: boolean;
  quantity: number | null;
  minQuantity: number | null;
}

/** Estado que corresponde a una cantidad, o null si la cantidad no basta para decidirlo. */
export function statusForQuantity(
  quantity: number | null,
  minQuantity: number | null,
): ItemStatus | null {
  if (quantity === null) return null;
  if (quantity <= 0) return 'out';
  if (minQuantity !== null && quantity <= minQuantity) return 'low';
  if (minQuantity !== null) return 'ok';
  return null;
}

export interface StockChange {
  status?: ItemStatus | undefined;
  onList?: boolean | undefined;
  quantity?: number | null | undefined;
  minQuantity?: number | null | undefined;
}

/**
 * Aplica un cambio y devuelve el estado resultante. Lo que se pide explicitamente gana:
 * un estado elegido a mano no lo pisa la cantidad, y `onList` explicito no lo pisa el estado.
 */
export function applyStockChange(current: StockState, change: StockChange): StockState {
  const quantity = change.quantity !== undefined ? change.quantity : current.quantity;
  const minQuantity = change.minQuantity !== undefined ? change.minQuantity : current.minQuantity;

  let status = current.status;
  if (change.status !== undefined) {
    status = change.status;
  } else if (change.quantity !== undefined || change.minQuantity !== undefined) {
    status = statusForQuantity(quantity, minQuantity) ?? status;
  }

  let onList = current.onList;
  if (change.onList !== undefined) onList = change.onList;
  else if (status !== current.status) onList = status !== 'ok';

  return { status, onList, quantity, minQuantity };
}

/**
 * Comprado: «Hay» y fuera de la lista. Si se lleva la cuenta (cantidad + minimo) y estaba por
 * debajo, la cantidad sube a minimo + 1 para que no vuelva a «Queda poco» al instante.
 */
export function applyPurchase(current: StockState): StockState {
  let quantity = current.quantity;
  if (quantity !== null && current.minQuantity !== null && quantity <= current.minQuantity) {
    quantity = current.minQuantity + 1;
  } else if (quantity !== null && quantity <= 0) {
    quantity = 1;
  }
  return { ...current, status: 'ok', onList: false, quantity };
}

/** Orden alfabetico en español (á junto a a, ñ despues de n). */
export const compareNames = (a: string, b: string) =>
  a.localeCompare(b, 'es', { sensitivity: 'base' });

/** Para comparar nombres de articulos: sin mayusculas, tildes ni espacios de mas. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
