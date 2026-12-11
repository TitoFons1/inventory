import type { Item, Section } from '@piso/shared';
import { Check, ChevronDown, PartyPopper, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Card, EmptyState, SectionIcon, Skeleton } from '../../components/ui/misc';
import { useHousehold, useInventory, usePeople } from '../../hooks/queries';
import { useNow } from '../../hooks/useNow';
import { es } from '../../i18n/es';
import { cn } from '../../lib/cn';
import { formatRelative } from '../../lib/format';
import { useItemActions } from '../inventory/itemActions';
import { groupBySection, quantityHint, StatusBadge } from '../inventory/parts';
import { CheckoutDialog } from './CheckoutDialog';
import { QuickAdd } from './QuickAdd';

/** El carro: lo tachado desde la ultima vez que se pulso «Terminar la compra» (maximo 12 h). */
const CART_WINDOW_MS = 12 * 60 * 60 * 1000;

export function ShoppingListPage() {
  const inventory = useInventory();
  const household = useHousehold();
  const people = usePeople();
  const actions = useItemActions();
  const [cartOpen, setCartOpen] = useState(true);
  const [checkout, setCheckout] = useState(false);
  const now = useNow();
  const lastCheckoutAt = household.data?.lastCheckoutAt ?? null;

  const { groups, cart, total } = useMemo(() => {
    const data = inventory.data;
    if (!data) return { groups: [], cart: [] as Item[], total: 0 };
    const listed = data.items.filter((item) => item.onList);
    const lastCheckout = lastCheckoutAt ? new Date(lastCheckoutAt).getTime() : 0;
    const since = Math.max(lastCheckout, now - CART_WINDOW_MS);
    const cart = data.items
      .filter(
        (item) =>
          !item.onList && item.lastBoughtAt && new Date(item.lastBoughtAt).getTime() > since,
      )
      .sort((a, b) => (b.lastBoughtAt ?? '').localeCompare(a.lastBoughtAt ?? ''));
    return { groups: groupBySection(data.sections, listed), cart, total: listed.length };
  }, [inventory.data, lastCheckoutAt, now]);

  if (!inventory.data || !people) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const sections = inventory.data.sections;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h1 className="text-3xl font-semibold">Lista de la compra</h1>
        <p className="text-sm whitespace-nowrap text-fg-muted">
          {total === 0 ? 'Nada pendiente' : total === 1 ? '1 cosa' : `${total} cosas`}
        </p>
      </header>

      <QuickAdd inventory={inventory.data} />

      {groups.length === 0 ? (
        <EmptyState
          title="No falta nada"
          icon={<PartyPopper />}
          action={
            <Link
              to="/inventario"
              className="inline-flex min-h-11 items-center rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold shadow-card transition-[border-color,transform] duration-200 hover:border-primary/50 active:scale-[0.97]"
            >
              Revisar el inventario
            </Link>
          }
        >
          Cuando marquéis algo como «Falta» o «Queda poco» en el inventario, aparecerá aquí.
        </EmptyState>
      ) : (
        <div className="stagger grid gap-4 lg:grid-cols-2 lg:items-start">
          {groups.map(({ section, items }) => (
            <ListGroup
              key={section.id}
              section={section}
              items={items}
              onBuy={(item) => actions.buy(item, people.me)}
            />
          ))}
        </div>
      )}

      {cart.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 text-sm font-semibold whitespace-nowrap"
              aria-expanded={cartOpen}
              onClick={() => setCartOpen((open) => !open)}
            >
              <ChevronDown
                aria-hidden
                className={cn('size-4 transition-transform', !cartOpen && '-rotate-90')}
              />
              En el carro ({cart.length})
            </button>
            <Button size="sm" onClick={() => setCheckout(true)}>
              Terminar la compra
            </Button>
          </div>
          {cartOpen ? (
            <ul className="stagger divide-y divide-border">
              {cart.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <Check aria-hidden className="size-4 shrink-0 text-success" />
                  <span className="min-w-0 flex-1 text-sm text-fg-muted line-through">
                    {item.name}
                  </span>
                  <span className="hidden text-xs text-fg-muted sm:inline">
                    {item.lastBoughtBy === people.me
                      ? 'tú'
                      : people.nameOf(item.lastBoughtBy ?? '')}{' '}
                    · {formatRelative(item.lastBoughtAt ?? '')}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Devolver ${item.name} a la lista`}
                    onClick={() => actions.unbuy(item)}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    <span className="sr-only sm:not-sr-only">Desmarcar</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      <CheckoutDialog
        open={checkout}
        onClose={() => setCheckout(false)}
        cart={cart}
        sections={sections}
      />
    </div>
  );
}

function ListGroup({
  section,
  items,
  onBuy,
}: {
  section: Section;
  items: Item[];
  onBuy: (item: Item) => void;
}) {
  return (
    <section
      aria-labelledby={`lista-${section.id}`}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
    >
      <h2
        id={`lista-${section.id}`}
        className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-semibold"
      >
        <SectionIcon icon={section.icon} color={section.color} className="size-7 text-sm" />
        {section.name}
        <span className="ml-auto text-xs font-normal text-fg-muted">{items.length}</span>
      </h2>
      <ul className="stagger divide-y divide-border">
        {items.map((item) => {
          const hint = quantityHint(item);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onBuy(item)}
                className="group flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-surface-muted active:bg-primary/5"
                aria-label={`${item.name}: marcar como comprado`}
              >
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-border-strong transition-[border-color,background-color,transform] duration-200 group-hover:scale-110 group-hover:border-primary group-hover:bg-primary/10 group-active:scale-90"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium hyphens-auto">{item.name}</span>
                  {hint || item.note ? (
                    <span className="block text-xs text-fg-muted">
                      {[hint, item.note].filter(Boolean).join(' · ')}
                    </span>
                  ) : null}
                </span>
                {item.status === 'ok' ? (
                  <span className="text-xs text-fg-muted">{es.status.onList}</span>
                ) : (
                  <StatusBadge status={item.status} />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
