import {
  ITEM_STATUSES,
  itemSchema,
  UNIT_SUGGESTIONS,
  type Item,
  type ItemStatus,
  type Section,
} from '@piso/shared';
import { Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Checkbox, Field, Select, TextInput } from '../../components/ui/Field';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatRelative } from '../../lib/format';
import { useDeleteItem } from './itemActions';
import { STATUS_LABEL } from './parts';

/** «2,5» → 2.5; vacio → null; texto no numerico → undefined (error). */
function parseQuantity(text: string): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

const show = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

interface ItemDialogProps {
  open: boolean;
  onClose: () => void;
  sections: Section[];
  /** Editar este articulo; sin el, se crea uno nuevo. */
  item?: Item | null;
  defaultSectionId?: string | undefined;
  /** Nombre de quien hizo el ultimo cambio, para mostrarlo. */
  nameOf?: (userId: string) => string;
}

export function ItemDialog({ open, onClose, item, ...props }: ItemDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={item ? item.name : 'Nuevo artículo'}>
      <ItemForm key={item?.id ?? 'nuevo'} item={item ?? null} onDone={onClose} {...props} />
    </Dialog>
  );
}

function ItemForm({
  item,
  sections,
  defaultSectionId,
  nameOf,
  onDone,
}: Omit<ItemDialogProps, 'open' | 'onClose' | 'item'> & { item: Item | null; onDone: () => void }) {
  const inventorySections = sections.filter((s) => s.kind === 'inventory');
  const [name, setName] = useState(item?.name ?? '');
  const [sectionId, setSectionId] = useState(
    item?.sectionId ?? defaultSectionId ?? inventorySections[0]?.id ?? '',
  );
  const [status, setStatus] = useState<ItemStatus>(item?.status ?? 'ok');
  const [quantity, setQuantity] = useState(show(item?.quantity ?? null));
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [minQuantity, setMinQuantity] = useState(show(item?.minQuantity ?? null));
  const [note, setNote] = useState(item?.note ?? '');
  const [onList, setOnList] = useState(item?.onList ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const unitsId = useId();
  const deleteItem = useDeleteItem();
  const [deleting, setDeleting] = useState(false);

  const save = useApiMutation({
    mutationFn: (body: Record<string, unknown>) =>
      item
        ? api.patch(`/api/v1/items/${item.id}`, itemSchema, body)
        : api.post('/api/v1/items', itemSchema, body),
    success: (saved) => (item ? 'Guardado' : `«${saved.name}» añadido`),
    onSuccess: onDone,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = parseQuantity(quantity);
    const min = parseQuantity(minQuantity);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Escribe un nombre';
    if (!sectionId) next.section = 'Elige una sección';
    if (q === undefined) next.quantity = 'Escribe un número, por ejemplo 2 o 1,5';
    if (min === undefined) next.min = 'Escribe un número, por ejemplo 2';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    // Al editar, el estado solo se envia si se ha cambiado a mano: asi la cantidad puede decidirlo.
    const statusChanged = !item || status !== item.status;
    const listChanged = !item || onList !== item.onList;
    save.mutate({
      name: name.trim(),
      sectionId,
      quantity: q,
      minQuantity: min,
      unit: unit.trim(),
      note: note.trim(),
      ...(statusChanged ? { status } : {}),
      ...(listChanged ? { onList } : {}),
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Field label="Nombre" error={errors.name}>
        {({ id, describedBy, invalid }) => (
          <TextInput
            id={id}
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            invalid={invalid}
            aria-describedby={describedBy}
          />
        )}
      </Field>

      <Field label="Sección" error={errors.section}>
        {({ id, describedBy, invalid }) => (
          <Select
            id={id}
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            invalid={invalid}
            aria-describedby={describedBy}
          >
            {inventorySections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">¿Cuánto queda?</legend>
        <div className="grid grid-cols-3 gap-2">
          {ITEM_STATUSES.map((value) => (
            <label
              key={value}
              className={cn(
                'flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-2 text-sm',
                status === value
                  ? 'border-primary bg-primary/10 font-semibold text-primary'
                  : 'border-border-strong',
              )}
            >
              <input
                type="radio"
                name="status"
                value={value}
                checked={status === value}
                onChange={() => {
                  setStatus(value);
                  setOnList(value !== 'ok');
                }}
                className="sr-only"
              />
              {STATUS_LABEL[value]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-3 gap-3">
        <Field label="Cantidad" optional error={errors.quantity}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={quantity}
              inputMode="decimal"
              onChange={(event) => setQuantity(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Unidad" optional>
          {({ id }) => (
            <>
              <TextInput
                id={id}
                value={unit}
                list={unitsId}
                maxLength={20}
                placeholder="ud, kg…"
                onChange={(event) => setUnit(event.target.value)}
              />
              <datalist id={unitsId}>
                {UNIT_SUGGESTIONS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Mínimo" optional error={errors.min}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={minQuantity}
              inputMode="decimal"
              onChange={(event) => setMinQuantity(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
      </div>
      <p className="-mt-2 text-xs text-fg-muted">
        Con cantidad y mínimo, al bajar del mínimo pasa solo a «Queda poco» y a la lista.
      </p>

      <Field label="Nota" optional hint="Marca, tamaño, dónde comprarlo…">
        {({ id, describedBy }) => (
          <TextInput
            id={id}
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            aria-describedby={describedBy}
          />
        )}
      </Field>

      <Checkbox
        label="En la lista de la compra"
        hint="Para comprarlo aunque aún quede."
        checked={onList}
        onChange={(event) => setOnList(event.target.checked)}
      />

      {item && nameOf ? (
        <p className="text-xs text-fg-muted">
          Último cambio {formatRelative(item.updatedAt)}
          {item.updatedBy ? ` por ${nameOf(item.updatedBy)}` : ''}
          {item.lastBoughtAt
            ? ` · comprado ${formatRelative(item.lastBoughtAt)}${item.lastBoughtBy ? ` por ${nameOf(item.lastBoughtBy)}` : ''}`
            : ''}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {item ? (
          <Button
            variant="ghost"
            className="mr-auto text-danger"
            loading={deleting}
            onClick={async () => {
              setDeleting(true);
              const ok = await deleteItem(item);
              setDeleting(false);
              if (ok) onDone();
            }}
          >
            <Trash2 aria-hidden className="size-4" />
            Borrar
          </Button>
        ) : null}
        <Button type="submit" loading={save.isPending}>
          {item ? 'Guardar' : 'Añadir'}
        </Button>
      </div>
    </form>
  );
}
