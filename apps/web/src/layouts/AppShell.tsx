import { Home, Package, ShoppingCart, Wallet, WifiOff } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useHousehold, useInventory, useMe } from '../hooks/queries';
import { useLiveUpdates } from '../hooks/useLiveUpdates';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { es } from '../i18n/es';
import { cn } from '../lib/cn';

const NAV_ITEMS = [
  { to: '/', label: es.nav.list, icon: ShoppingCart },
  { to: '/inventario', label: es.nav.inventory, icon: Package },
  { to: '/gastos', label: es.nav.expenses, icon: Wallet },
  { to: '/piso', label: es.nav.household, icon: Home },
] as const;

function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <p
      role="status"
      className="page-enter flex items-center justify-center gap-2 bg-warning/10 px-4 py-2 text-center text-xs font-semibold text-warning"
    >
      <WifiOff aria-hidden className="size-4 shrink-0" />
      {es.common.offline}
    </p>
  );
}

/** Numero de cosas en la lista, para el distintivo de la navegacion. */
function useListCount() {
  const inventory = useInventory();
  return inventory.data?.items.filter((item) => item.onList).length ?? 0;
}

function NavBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      key={count}
      className="animate-pop inline-block min-w-5 rounded-full bg-primary px-1.5 text-center text-[0.7rem] leading-5 font-bold text-primary-contrast tabular-nums shadow-card ring-2 ring-surface"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

/** Movil: barra superior e inferior. Escritorio (md+): barra lateral. */
export function AppShell() {
  const me = useMe();
  const household = useHousehold();
  const listCount = useListCount();
  useLiveUpdates(me.data?.householdId ?? null);
  const title = household.data?.name ?? es.appName;
  const location = useLocation();

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        {es.nav.skip}
      </a>
      <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
        <aside className="hidden border-r border-border bg-surface md:block">
          <div className="sticky top-0 flex h-dvh flex-col gap-6 p-4">
            <div className="flex items-center gap-3 px-2 pt-2">
              <img src="/favicon.svg" alt="" className="size-10 rounded-xl shadow-raised" />
              <div className="min-w-0">
                <p className="text-[0.7rem] font-semibold tracking-[0.08em] text-primary uppercase">
                  {es.appName}
                </p>
                <p className="font-display truncate text-lg leading-tight font-semibold">{title}</p>
              </div>
            </div>
            <nav aria-label={es.nav.main} className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  viewTransition
                  className={({ isActive }) =>
                    cn(
                      'group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-200',
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        aria-hidden
                        className={cn(
                          'absolute top-2.5 bottom-2.5 left-0 w-1 rounded-full bg-primary transition-transform duration-500 ease-spring',
                          isActive ? 'scale-y-100' : 'scale-y-0',
                        )}
                      />
                      <Icon
                        aria-hidden
                        className="size-5 transition-transform duration-200 group-hover:scale-110"
                        strokeWidth={isActive ? 2.25 : 1.75}
                      />
                      <span className="flex-1">{label}</span>
                      {to === '/' ? <NavBadge count={listCount} /> : null}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-10 flex items-center gap-2.5 material border-b border-border/70 px-4 py-2.5 md:hidden">
            <img src="/favicon.svg" alt="" className="size-7 rounded-lg" />
            <p className="font-display truncate text-base font-semibold">{title}</p>
          </header>
          <OfflineBanner />
          <main
            id="contenido"
            tabIndex={-1}
            className="mx-auto max-w-5xl px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-24"
          >
            <div key={location.pathname} className="page-enter">
              <Outlet />
            </div>
          </main>
        </div>

        <nav
          aria-label={es.nav.main}
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 material border-t border-border/70 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              viewTransition
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold transition-colors duration-200 active:scale-95',
                  isActive ? 'text-primary' : 'text-fg-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-1.5 h-8 w-14 rounded-full bg-primary/12 transition-[transform,opacity] duration-500 ease-spring',
                      isActive ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
                    )}
                  />
                  <span className="relative">
                    <Icon aria-hidden className="size-5" strokeWidth={isActive ? 2.25 : 1.75} />
                    {to === '/' && listCount > 0 ? (
                      <span className="absolute -top-1.5 left-3.5">
                        <NavBadge count={listCount} />
                      </span>
                    ) : null}
                  </span>
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  );
}
