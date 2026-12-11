import { compareNames, type Item, type ItemStatus, type Section } from '@piso/shared';
import { Minus, Plus } from 'lucide-react';
import { Badge } from '../../components/ui/misc';
import { es } from '../../i18n/es';
import { cn } from '../../lib/cn';
import { formatQuantity } from '../../lib/format';

export const STATUS_LABEL: Record<ItemStatus, string> = {
  ok: es.status.ok,
  low: es.status.low,
  out: es.status.out,
};

const STATUS_TONE = { ok: 'success', low: 'warning', out: 'danger' } as const;

export function StatusBadge({ status }: { status: ItemStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

const TOGGLE_OPTIONS: { value: ItemStatus; label: string; active: string }[] = [
  {
    value: 'ok',
    label: es.status.ok,
    active: 'bg-success/15 text-success ring-1 ring-inset ring-success/30',
  },
  { value: 'low', label: es.status.lowShort, active: 'bg-warning text-warning-contrast' },
  { value: 'out', label: es.status.out, active: 'bg-danger text-danger-contrast' },
];

/** Selector de tres estados. Color + texto (nunca solo color); grupo de radio accesible. */
export function StatusToggle({
  value,
  onChange,
  itemName,
  className,
}: {
  value: ItemStatus;
  onChange: (status: ItemStatus) => void;
  itemName: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={`¿Cuánto queda de ${itemName}?`}
      className={cn(
        'inline-flex shrink-0 rounded-xl border border-border bg-surface-muted/60 p-0.5',
        className,
      )}
    >
      {TOGGLE_OPTIONS.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => !checked && onChange(option.value)}
            className={cn(
              'min-h-9 min-w-[3.1rem] rounded-lg px-2 text-xs font-semibold pointer-coarse:min-h-11 transition-[background-color,color,transform] duration-200 active:scale-95',
              checked ? option.active : 'text-fg-muted hover:bg-surface-muted',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** − 2 ud + para quien lleva la cuenta de la cantidad. */
export function QuantityStepper({
  item,
  onChange,
}: {
  item: Item;
  onChange: (quantity: number) => void;
}) {
  const quantity = item.quantity ?? 0;
  return (
    <div className="inline-flex items-center rounded-lg border border-border-strong">
      <button
        type="button"
        className="flex size-9 items-center justify-center rounded-l-lg text-fg-muted hover:bg-surface-muted disabled:opacity-40 pointer-coarse:size-11"
        aria-label={`Quitar uno de ${item.name}`}
        disabled={quantity <= 0}
        onClick={() => onChange(quantity - 1)}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <span
        className="min-w-12 px-1 text-center text-sm font-medium tabular-nums"
        aria-live="polite"
      >
        {formatQuantity(quantity, item.unit)}
      </span>
      <button
        type="button"
        className="flex size-9 items-center justify-center rounded-r-lg text-fg-muted hover:bg-surface-muted pointer-coarse:size-11"
        aria-label={`Añadir uno de ${item.name}`}
        onClick={() => onChange(quantity + 1)}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** Articulos agrupados por seccion, en el orden de las secciones y alfabetico dentro. */
export function groupBySection(sections: Section[], items: Item[]) {
  return sections
    .map((section) => ({
      section,
      items: items
        .filter((item) => item.sectionId === section.id)
        .sort((a, b) => compareNames(a.name, b.name)),
    }))
    .filter((group) => group.items.length > 0);
}

/** «quedan 2 ud» / «mínimo 4» para la lista. */
export function quantityHint(item: Item): string | null {
  if (item.quantity === null) return null;
  const left = `quedan ${formatQuantity(item.quantity, item.unit)}`;
  return item.minQuantity !== null
    ? `${left} (mín. ${formatQuantity(item.minQuantity, item.unit)})`
    : left;
}
