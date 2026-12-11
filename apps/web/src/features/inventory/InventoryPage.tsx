import { normalizeName, type Item, type Section } from '@piso/shared';
import { PackageOpen, Plus, Search, Settings2, ShoppingCart } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { SegmentedControl, type Segment } from '../../components/ui/SegmentedControl';
import { TextInput } from '../../components/ui/Field';
import { EmptyState, SectionIcon, Skeleton } from '../../components/ui/misc';
import { useInventory, usePeople } from '../../hooks/queries';
import { es } from '../../i18n/es';
import { cn } from '../../lib/cn';
import { ItemDialog } from './ItemDialog';
import { useItemActions } from './itemActions';
import { groupBySection, QuantityStepper, StatusToggle } from './parts';
import { AppIcon } from '../../lib/icons';

type Filter = 'all' | 'missing';

const FILTER_OPTIONS: readonly Segment<Filter>[] = [
  { value: 'all', label: 'Todo' },
  { value: 'missing', label: 'Lo que falta' },
];

export function InventoryPage() {
  const inventory = useInventory();
  const people = usePeople();
  const actions = useItemActions();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<Item | null>(null);
  const [creating, setCreating] = useState(false);

  const sectionParam = params.get('seccion');
  const sections = useMemo(
    () => inventory.data?.sections.filter((s) => s.kind === 'inventory') ?? [],
    [inventory.data],
  );
  const selected = sections.find((s) => s.id === sectionParam) ?? null;

  const groups = useMemo(() => {
    if (!inventory.data) return [];
    const query = normalizeName(search);
    const items = inventory.data.items.filter(
      (item) =>
        (!query || normalizeName(item.name).includes(query)) &&
        (filter === 'all' || item.status !== 'ok' || item.onList),
    );
    return groupBySection(selected ? [selected] : sections, items);
  }, [inventory.data, search, filter, selected, sections]);

  if (!inventory.data || !people) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const missingIn = (section: Section) =>
    inventory.data!.items.filter((i) => i.sectionId === section.id && i.status !== 'ok').length;
  const selectSection = (id: string | null) =>
    setParams(id ? { seccion: id } : {}, { replace: true });
  // Si el articulo en edicion cambia (tiempo real), se muestra la version al dia.
  const editingNow = editing
    ? (inventory.data.items.find((i) => i.id === editing.id) ?? null)
    : null;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Inventario</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden className="size-4" />
          Artículo
        </Button>
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
          />
          <TextInput
            type="search"
            aria-label="Buscar en el inventario"
            placeholder="Buscar…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <SegmentedControl
          legend="Mostrar"
          hideLegend
          value={filter}
          onChange={setFilter}
          options={FILTER_OPTIONS}
          className="md:w-72"
        />
      </div>

      <nav
        aria-label="Secciones"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        <SectionChip active={!selected} onClick={() => selectSection(null)}>
          Todas
        </SectionChip>
        {sections.map((section) => {
          const missing = missingIn(section);
          return (
            <SectionChip
              key={section.id}
              active={selected?.id === section.id}
              onClick={() => selectSection(section.id)}
            >
              <AppIcon name={section.icon} className="size-4" />
              {section.name}
              {missing > 0 ? (
                <span className="rounded-full bg-danger/15 px-1.5 text-xs font-semibold text-danger">
                  {missing}
                  <span className="sr-only"> por comprar</span>
                </span>
              ) : null}
            </SectionChip>
          );
        })}
        <Link
          to="/piso/secciones"
          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3 text-sm text-fg-muted hover:text-fg"
        >
          <Settings2 aria-hidden className="size-4" />
          Secciones
        </Link>
      </nav>

      {groups.length === 0 ? (
        <EmptyState
          icon={search || filter === 'missing' ? <Search /> : <PackageOpen />}
          title={search || filter === 'missing' ? 'Nada que mostrar' : 'Aún no hay artículos'}
          action={
            <Button variant="secondary" onClick={() => setCreating(true)}>
              <Plus aria-hidden className="size-4" />
              Añadir artículo
            </Button>
          }
        >
          {filter === 'missing' && !search
            ? 'No falta nada en esta sección.'
            : search
              ? `Ningún artículo coincide con «${search}».`
              : 'Añade lo que soléis tener en casa para saber qué falta.'}
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          {groups.map(({ section, items }) => (
            <section
              key={section.id}
              aria-labelledby={`inv-${section.id}`}
              className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
            >
              <h2
                id={`inv-${section.id}`}
                className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-semibold"
              >
                <SectionIcon icon={section.icon} color={section.color} className="size-7 text-sm" />
                {section.name}
                <span className="ml-auto text-xs font-normal text-fg-muted">{items.length}</span>
              </h2>
              <ul className="stagger divide-y divide-border">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setEditing(item)}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                      aria-label={`Editar ${item.name}`}
                    >
                      <span className="line-clamp-2 text-base leading-snug font-medium hyphens-auto">
                        {item.name}
                      </span>
                      {item.onList ? (
                        <ShoppingCart
                          aria-label={es.status.onList}
                          className="size-4 shrink-0 text-primary"
                        />
                      ) : null}
                    </button>
                    <div className="flex items-center gap-2">
                      {item.quantity !== null ? (
                        <QuantityStepper
                          item={item}
                          onChange={(quantity) => actions.setQuantity(item, quantity)}
                        />
                      ) : null}
                      <StatusToggle
                        value={item.status}
                        itemName={item.name}
                        onChange={(status) => actions.setStatus(item, status)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <ItemDialog
        open={creating || editingNow !== null}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        item={editingNow}
        sections={inventory.data.sections}
        defaultSectionId={selected?.id}
        nameOf={people.nameOf}
      />
    </div>
  );
}

function SectionChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        // `relative`: ancla el texto `sr-only` (absoluto) para que no ensanche la pagina.
        'relative flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-95 pointer-coarse:min-h-11',
        active
          ? 'border-primary bg-primary text-primary-contrast'
          : 'border-border-strong bg-surface text-fg hover:bg-surface-muted',
      )}
    >
      {children}
    </button>
  );
}
