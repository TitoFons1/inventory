import {
  applyPurchase,
  applyStockChange,
  itemSchema,
  type Item,
  type UpdateItemInput,
} from '@piso/shared';
import { api, isNetworkError } from './api';

export const ITEM_ACTION_KEY = ['item-action'];

/**
 * Sin red de verdad (o con «cobertura» que no carga, tipico del super) se reintenta con esperas
 * crecientes hasta ~10 min; si el navegador sabe que esta sin conexion, la accion queda en pausa
 * y se envia sola al volver.
 */
export const ITEM_ACTION_RETRY = {
  retry: (failureCount: number, error: Error) => isNetworkError(error) && failureCount < 25,
  retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 30_000),
};

/**
 * Accion rapida sobre un articulo. Son datos planos (sin funciones) a proposito: si no hay red,
 * TanStack Query la guarda en el dispositivo junto con la cache y la envia al volver, aunque
 * entretanto se haya cerrado la app (ver `setMutationDefaults` en query.ts).
 */
export type ItemActionVars =
  | { itemId: string; kind: 'patch'; change: UpdateItemInput }
  | { itemId: string; kind: 'buy'; by: string; at: string }
  | { itemId: string; kind: 'unbuy' };

export function runItemAction(vars: ItemActionVars): Promise<Item> {
  if (vars.kind === 'patch')
    return api.patch(`/api/v1/items/${vars.itemId}`, itemSchema, vars.change);
  return api.post(`/api/v1/items/${vars.itemId}/${vars.kind}`, itemSchema);
}

/** Como queda el articulo en pantalla al instante, antes de que conteste el servidor. */
export function optimisticItem(item: Item, vars: ItemActionVars): Item {
  switch (vars.kind) {
    case 'patch': {
      const { change } = vars;
      return {
        ...item,
        ...(change.name !== undefined ? { name: change.name } : {}),
        ...applyStockChange(item, {
          status: change.status,
          onList: change.onList,
          quantity: change.quantity,
          minQuantity: change.minQuantity,
        }),
      };
    }
    case 'buy':
      if (!item.onList) return item;
      return { ...item, ...applyPurchase(item), lastBoughtAt: vars.at, lastBoughtBy: vars.by };
    case 'unbuy':
      return { ...item, onList: true, lastBoughtAt: null, lastBoughtBy: null };
  }
}
