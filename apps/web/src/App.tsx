import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ComponentType } from 'react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { NotFoundPage, RouteError } from './components/RouteErrors';
import { Skeleton } from './components/ui/misc';
import { ToastProvider } from './components/ui/Toast';
import { AuthGate } from './features/auth/AuthGate';
import { LoginPage, RegisterPage } from './features/auth/AuthPages';
import { AppShell } from './layouts/AppShell';
import { CACHE_MAX_AGE, createQueryClient, PERSISTED_KEYS, persister } from './lib/query';

/** Cada pantalla se descarga al entrar en ella; el service worker las precachea todas. */
const lazyPage = <T extends Record<string, ComponentType>>(
  load: () => Promise<T>,
  name: keyof T,
) => ({
  lazy: async () => ({ Component: (await load())[name] as ComponentType }),
});

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/registro', element: <RegisterPage /> },
  {
    element: <AuthGate />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageSkeleton />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            ...lazyPage(() => import('./features/shopping/ShoppingListPage'), 'ShoppingListPage'),
          },
          {
            path: 'inventario',
            ...lazyPage(() => import('./features/inventory/InventoryPage'), 'InventoryPage'),
          },
          {
            path: 'gastos',
            ...lazyPage(() => import('./features/expenses/ExpensesPage'), 'ExpensesPage'),
          },
          {
            path: 'gastos/facturas',
            ...lazyPage(() => import('./features/expenses/BillsPage'), 'BillsPage'),
          },
          {
            path: 'piso',
            ...lazyPage(() => import('./features/household/HouseholdPage'), 'HouseholdPage'),
          },
          {
            path: 'piso/secciones',
            ...lazyPage(() => import('./features/sections/SectionsPage'), 'SectionsPage'),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

function PageSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto max-w-3xl space-y-3 px-4 py-8">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-full" />
    </main>
  );
}

/** Sube este numero cuando cambie la forma de los datos guardados: descarta la cache vieja. */
const CACHE_VERSION = 'v1';

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

export function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      // La copia local solo sirve para pintar al instante (y sin conexion): al restaurarla se
      // revalida todo y se envian las acciones que quedaron pendientes.
      onSuccess={() => {
        void queryClient.resumePausedMutations();
        void queryClient.invalidateQueries();
      }}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE,
        buster: CACHE_VERSION,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === 'success' &&
            PERSISTED_KEYS.some((key) => key === query.queryKey[0]),
        },
      }}
    >
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </PersistQueryClientProvider>
  );
}
