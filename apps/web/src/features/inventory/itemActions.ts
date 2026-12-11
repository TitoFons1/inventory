import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Inventory, Item, ItemStatus } from '@piso/shared';
import { useToast } from '../../components/ui/Toast';
import { HOUSEHOLD_DATA } from '../../hooks/useApiMutation';
import { es } from '../../i18n/es';
import { api, errorMessage, isNetworkError } from '../../lib/api';
import {
  ITEM_ACTION_KEY,
  ITEM_ACTION_RETRY,
  optimisticItem,
  runItemAction,
  type ItemActionVars,
} from '../../lib/itemAction';
import { keys } from '../../lib/query';

/**
 * Acciones rapidas sobre un articulo (estado, cantidad, lista, tachar) con respuesta inmediata:
 * la pantalla cambia al tocar y, si no hay red (el super), la peticion espera y se envia sola
 * al volver la conexion. Si el servidor la rechaza, se deshace el cambio y se avisa.
 */
export function useItemActions() {
  const client = useQueryClient();
  const toast = useToast();

  const mutation = useMutation<Item, Error, ItemActionVars, { previous: Inventory | undefined }>({
    mutationKey: ITEM_ACTION_KEY,
    mutationFn: runItemAction,
    ...ITEM_ACTION_RETRY,
    onMutate: async (vars) => {
      await client.cancelQueries({ queryKey: keys.inventory });
      const previous = client.getQueryData<Inventory>(keys.inventory);
      client.setQueryData<Inventory>(keys.inventory, (current) =>
        current
          ? {
              ...current,
              items: current.items.map((i) => (i.id === vars.itemId ? optimisticItem(i, vars) : i)),
            }
          : current,
      );
      return { previous };
    },
    // Solo llega aqui tras agotar los reintentos (o si el servidor la rechaza): se deshace.
    onError: (error, _vars, context) => {
      if (context?.previous) client.setQueryData(keys.inventory, context.previous);
      toast(
        isNetworkError(error)
          ? 'Sin conexión: no se ha podido guardar el cambio'
          : errorMessage(error),
        { tone: 'error' },
      );
    },
    onSettled: () => {
      // Con varios toques seguidos, refresca solo al terminar el ultimo (evita parpadeos).
      if (client.isMutating({ mutationKey: ITEM_ACTION_KEY }) > 1) return;
      void client.invalidateQueries({ queryKey: keys.inventory });
    },
  });

  const patch = (item: Item, change: Extract<ItemActionVars, { kind: 'patch' }>['change']) =>
    mutation.mutate({ itemId: item.id, kind: 'patch', change });

  return {
    setStatus: (item: Item, status: ItemStatus) => patch(item, { status }),
    setQuantity: (item: Item, quantity: number) =>
      patch(item, { quantity: Math.max(0, Math.round(quantity * 100) / 100) }),
    setOnList: (item: Item, onList: boolean) => patch(item, { onList }),
    buy: (item: Item, by: string) =>
      mutation.mutate({ itemId: item.id, kind: 'buy', by, at: new Date().toISOString() }),
    unbuy: (item: Item) => mutation.mutate({ itemId: item.id, kind: 'unbuy' }),
  };
}

/** Borrar con Deshacer (8 s). */
export function useDeleteItem() {
  const client = useQueryClient();
  const toast = useToast();
  const refresh = () =>
    Promise.all(HOUSEHOLD_DATA.map((queryKey) => client.invalidateQueries({ queryKey })));

  return async (item: Item) => {
    try {
      await api.delete(`/api/v1/items/${item.id}`, null);
      await refresh();
      toast(`«${item.name}» borrado`, {
        action: {
          label: es.common.undo,
          onClick: () =>
            void api
              .post(`/api/v1/items/${item.id}/restore`, null)
              .then(refresh)
              .catch((error: unknown) => toast(errorMessage(error), { tone: 'error' })),
        },
      });
      return true;
    } catch (error) {
      toast(errorMessage(error), { tone: 'error' });
      return false;
    }
  };
}
