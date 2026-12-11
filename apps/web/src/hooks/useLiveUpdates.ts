import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { CLIENT_ID } from '../lib/clientId';
import { keys } from '../lib/query';
import { HOUSEHOLD_DATA } from './useApiMutation';

/**
 * Tiempo real: escucha `/api/v1/events` y, cuando otra pestaña (o la otra persona) cambia algo,
 * refresca los datos del piso. Si la conexion se corta, el navegador reconecta solo; al volver
 * se refresca todo por si se perdio algun aviso mientras tanto.
 */
export function useLiveUpdates(householdId: string | null) {
  const client = useQueryClient();

  useEffect(() => {
    if (!householdId || typeof EventSource === 'undefined') return;
    const source = new EventSource('/api/v1/events');
    let timer: number | undefined;
    let connectedBefore = false;

    // Varios cambios seguidos (p. ej. tachar 5 cosas) se agrupan en un solo refresco.
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        for (const queryKey of HOUSEHOLD_DATA) void client.invalidateQueries({ queryKey });
      }, 250);
    };

    source.addEventListener('ready', () => {
      if (connectedBefore) refresh();
      connectedBefore = true;
    });
    source.addEventListener('changed', (event) => {
      try {
        const { origin } = JSON.parse((event as MessageEvent<string>).data) as {
          origin: string | null;
        };
        if (origin === CLIENT_ID) return;
      } catch {
        /* aviso sin datos: refrescar igualmente */
      }
      refresh();
    });
    source.addEventListener('error', () => {
      // CLOSED = el servidor rechazo la conexion (sesion caducada, ya no vive en el piso...):
      // se revalida quien soy y la app reacciona.
      if (source.readyState === EventSource.CLOSED) {
        void client.invalidateQueries({ queryKey: keys.me });
      }
    });

    return () => {
      window.clearTimeout(timer);
      source.close();
    };
  }, [householdId, client]);
}
