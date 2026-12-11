import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { Skeleton } from '../../components/ui/misc';
import { useMe } from '../../hooks/queries';
import { es } from '../../i18n/es';
import { isUnauthorized } from '../../lib/api';
import { wipeLocalCache } from '../../lib/query';
import { OnboardingPage } from '../onboarding/OnboardingPage';

/**
 * Protege la app. Con datos en cache se entra aunque no haya red (lectura sin conexion);
 * solo un 401 real de la API cierra la sesion y borra lo guardado en el dispositivo.
 * Quien aun no vive en ningun piso ve la bienvenida (crear o unirse).
 */
export function AuthGate() {
  const client = useQueryClient();
  const me = useMe();
  const unauthorized = isUnauthorized(me.error);

  useEffect(() => {
    if (unauthorized) void wipeLocalCache(client);
  }, [unauthorized, client]);

  if (unauthorized) return <Navigate to="/login" replace />;

  if (!me.data) {
    if (me.isError) {
      return (
        <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 px-4 text-center">
          <p className="text-base font-semibold">{es.status.error}</p>
          <button className="text-sm text-primary underline" onClick={() => void me.refetch()}>
            {es.common.retry}
          </button>
        </main>
      );
    }
    return (
      <main
        aria-busy="true"
        aria-label={es.auth.checking}
        className="mx-auto max-w-3xl space-y-3 px-4 py-8"
      >
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </main>
    );
  }

  if (!me.data.householdId) return <OnboardingPage name={me.data.user.name} />;

  return <Outlet />;
}
