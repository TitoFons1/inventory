import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { del, get, set } from 'idb-keyval';
import { ApiError, isUnauthorized } from './api';
import { ITEM_ACTION_KEY, ITEM_ACTION_RETRY, runItemAction } from './itemAction';

/** Todo lo que se guarda en el dispositivo para poder abrir la app sin conexion. */
export const PERSISTED_KEYS = [
  'me',
  'household',
  'inventory',
  'expenses',
  'balance',
  'bills',
] as const;
export const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 14; // 14 dias

/**
 * Si la sesion caduca a mitad de uso, cualquier consulta o accion devuelve 401: se
 * revalida `me`, y la pantalla de acceso (AuthGate) toma el relevo y lleva al inicio de sesion.
 */
export function createQueryClient(overrides: DefaultOptions = {}) {
  const revalidateSession = () => void client.invalidateQueries({ queryKey: ['me'] });
  const queryCache = new QueryCache({
    // `me` es quien detecta la caducidad: sus propios 401 no deben volver a lanzarlo (bucle).
    onError: (error, query) => {
      if (isUnauthorized(error) && query.queryKey[0] !== 'me') revalidateSession();
    },
  });
  const mutationCache = new MutationCache({
    onError: (error) => {
      if (isUnauthorized(error)) revalidateSession();
    },
  });
  const client: QueryClient = new QueryClient({
    queryCache,
    mutationCache,
    defaultOptions: {
      ...overrides,
      queries: {
        staleTime: 30_000,
        gcTime: CACHE_MAX_AGE,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
          failureCount < 2,
        ...overrides.queries,
      },
    },
  });
  // Las acciones del super guardadas sin red se pueden reanudar tras cerrar y abrir la app.
  client.setMutationDefaults(ITEM_ACTION_KEY, { mutationFn: runItemAction, ...ITEM_ACTION_RETRY });
  return client;
}

/** Persistencia en IndexedDB (asincrona, sin limite de 5 MB de localStorage). */
export const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (key) => (await get<string>(key)) ?? null,
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
  key: 'piso-cache-v1',
  throttleTime: 1000,
});

/** Se llama al cerrar sesion: la cache de un usuario nunca debe verla otro. */
export async function wipeLocalCache(client: QueryClient) {
  client.clear();
  try {
    await persister.removeClient();
  } catch {
    /* sin IndexedDB (modo privado): no hay nada que borrar */
  }
}

export const keys = {
  me: ['me'] as const,
  config: ['config'] as const,
  household: ['household'] as const,
  inventory: ['inventory'] as const,
  expenses: (month: string) => ['expenses', month] as const,
  allExpenses: ['expenses'] as const,
  balance: ['balance'] as const,
  bills: ['bills'] as const,
};
