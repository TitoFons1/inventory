import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { es } from '../i18n/es';
import { errorMessage } from '../lib/api';
import { keys } from '../lib/query';

/** Todo lo del piso: es poco y asi ninguna pantalla se queda atrasada tras un cambio. */
export const HOUSEHOLD_DATA: QueryKey[] = [
  keys.household,
  keys.inventory,
  keys.allExpenses,
  keys.balance,
  keys.bills,
];

interface Options<TVars, TData> {
  mutationFn: (vars: TVars) => Promise<TData>;
  /** Consultas a refrescar al terminar. Por defecto, todos los datos del piso. */
  invalidate?: QueryKey[];
  /** Mensaje de exito, o mensaje con Deshacer. */
  success?:
    string | ((data: TData, vars: TVars) => string | { message: string; undo: () => void } | null);
  onSuccess?: (data: TData, vars: TVars) => void | Promise<void>;
  /** El error no se muestra como aviso: lo gestiona quien llama. */
  silentError?: boolean;
}

/** Mutacion con aviso de error en español y refresco de datos; todo el CRUD pasa por aqui. */
export function useApiMutation<TVars = void, TData = unknown>(options: Options<TVars, TData>) {
  const client = useQueryClient();
  const toast = useToast();
  const invalidate = options.invalidate ?? HOUSEHOLD_DATA;

  return useMutation<TData, Error, TVars>({
    mutationFn: options.mutationFn,
    onSuccess: async (data, vars) => {
      await Promise.all(invalidate.map((queryKey) => client.invalidateQueries({ queryKey })));
      await options.onSuccess?.(data, vars);
      const outcome =
        typeof options.success === 'function' ? options.success(data, vars) : options.success;
      if (typeof outcome === 'string') toast(outcome);
      else if (outcome)
        toast(outcome.message, { action: { label: es.common.undo, onClick: outcome.undo } });
    },
    onError: (error) => {
      if (!options.silentError) toast(errorMessage(error), { tone: 'error' });
    },
  });
}
