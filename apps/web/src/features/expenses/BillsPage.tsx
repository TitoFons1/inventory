import {
  addMonths,
  BILL_FREQUENCIES,
  billSchema,
  centsToInput,
  currentMonth,
  nextDueMonth,
  parseAmount,
  type Bill,
  type Section,
} from '@piso/shared';
import { ArrowLeft, CalendarClock, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Checkbox, Field, Select, TextInput } from '../../components/ui/Field';
import { IconPicker } from '../../components/ui/IconPicker';
import { EmptyState, SectionIcon, Skeleton } from '../../components/ui/misc';
import { useBills, useInventory } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { normalizeIconKey, type IconKey } from '../../lib/icons';
import { formatFrequency, formatMoney, formatMonth, formatMonthShort } from '../../lib/format';

/** Meses del año en que llega: «ene, abr, jul, oct». */
function monthsOfYear(bill: Bill): string | null {
  if (bill.everyMonths === 1) return null;
  const year = currentMonth().slice(0, 4);
  const months: string[] = [];
  let month = nextDueMonth(bill, `${year}-01`);
  while (month && month.startsWith(year)) {
    months.push(formatMonthShort(month));
    month = addMonths(month, bill.everyMonths);
  }
  return months.join(', ');
}

export function BillsPage() {
  const bills = useBills();
  const inventory = useInventory();
  const [editing, setEditing] = useState<Bill | null>(null);
  const [creating, setCreating] = useState(false);

  const restore = useApiMutation({
    mutationFn: (id: string) => api.post(`/api/v1/bills/${id}/restore`, billSchema),
    success: 'Factura recuperada',
  });
  const remove = useApiMutation({
    mutationFn: (bill: Bill) => api.delete(`/api/v1/bills/${bill.id}`, null),
    success: (_data, bill) => ({
      message: `«${bill.name}» borrada`,
      undo: () => restore.mutate(bill.id),
    }),
    onSuccess: () => setEditing(null),
  });

  if (!bills.data || !inventory.data) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  const month = currentMonth();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link
        to="/gastos"
        className="flex min-h-11 items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeft aria-hidden className="size-4" /> Gastos
      </Link>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Facturas fijas</h1>
          <p className="text-sm text-fg-muted">
            Agua, luz, internet… Cada mes verás cuáles tocan y cuáles faltan por apuntar.
          </p>
        </div>
        <Button onClick={() => setCreating(true)} className="shrink-0">
          <Plus aria-hidden className="size-4" /> Nueva
        </Button>
      </header>

      {bills.data.length === 0 ? (
        <EmptyState title="Sin facturas fijas" icon={<CalendarClock />}>
          Añade las facturas que llegan cada cierto tiempo para no olvidar apuntarlas.
        </EmptyState>
      ) : (
        <ul className="stagger divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          {bills.data.map((bill) => {
            const next = nextDueMonth(bill, month);
            const months = monthsOfYear(bill);
            return (
              <li key={bill.id}>
                <button
                  type="button"
                  onClick={() => setEditing(bill)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-muted"
                >
                  <SectionIcon
                    icon={bill.icon}
                    color="azul"
                    fallback="receipt"
                    className="size-10"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{bill.name}</span>
                    <span className="block text-xs text-fg-muted">
                      {formatFrequency(bill.everyMonths)}
                      {months ? ` (${months})` : ''}
                      {bill.active
                        ? next
                          ? ` · próxima: ${next === month ? 'este mes' : formatMonth(next)}`
                          : ''
                        : ' · en pausa'}
                    </span>
                  </span>
                  {bill.estimateCents ? (
                    <span className="text-sm text-fg-muted tabular-nums">
                      ~{formatMoney(bill.estimateCents)}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={creating || editing !== null}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        title={editing ? editing.name : 'Nueva factura fija'}
      >
        <BillForm
          key={editing?.id ?? 'nueva'}
          bill={editing}
          sections={inventory.data.sections}
          onDone={() => {
            setCreating(false);
            setEditing(null);
          }}
          onDelete={editing ? () => remove.mutate(editing) : undefined}
          deleting={remove.isPending}
        />
      </Dialog>
    </div>
  );
}

const BILL_ICONS: IconKey[] = [
  'receipt',
  'lightbulb',
  'zap',
  'droplet',
  'flame',
  'heater',
  'wifi',
  'smartphone',
  'tv',
  'house',
  'refrigerator',
  'wrench',
  'spray-can',
  'car',
  'fuel',
  'bus',
  'dumbbell',
  'paw-print',
  'gift',
  'handshake',
];

function BillForm({
  bill,
  sections,
  onDone,
  onDelete,
  deleting,
}: {
  bill: Bill | null;
  sections: Section[];
  onDone: () => void;
  onDelete: (() => void) | undefined;
  deleting: boolean;
}) {
  const expenseSections = sections.filter((s) => s.kind === 'expenses');
  const [name, setName] = useState(bill?.name ?? '');
  const [icon, setIcon] = useState<IconKey>(normalizeIconKey(bill?.icon, 'receipt'));
  const [everyMonths, setEveryMonths] = useState(bill?.everyMonths ?? 1);
  const [startMonth, setStartMonth] = useState(bill?.startMonth ?? currentMonth());
  const [dueDay, setDueDay] = useState(bill?.dueDay ? String(bill.dueDay) : '');
  const [estimate, setEstimate] = useState(
    bill?.estimateCents ? centsToInput(bill.estimateCents) : '',
  );
  const [sectionId, setSectionId] = useState(bill?.sectionId ?? expenseSections[0]?.id ?? '');
  const [active, setActive] = useState(bill?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useApiMutation({
    mutationFn: (body: Record<string, unknown>) =>
      bill
        ? api.patch(`/api/v1/bills/${bill.id}`, billSchema, body)
        : api.post('/api/v1/bills', billSchema, body),
    success: (saved) => (bill ? 'Factura guardada' : `«${saved.name}» añadida`),
    onSuccess: onDone,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const day = dueDay.trim() ? Number(dueDay) : null;
    const cents = estimate.trim() ? parseAmount(estimate) : null;
    if (!name.trim()) next.name = 'Escribe un nombre';
    if (!/^\d{4}-\d{2}$/.test(startMonth)) next.start = 'Elige un mes';
    if (day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31))
      next.day = 'Entre 1 y 31';
    if (estimate.trim() && cents === null) next.estimate = 'Escribe un importe, por ejemplo 45,50';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    save.mutate({
      name: name.trim(),
      icon,
      everyMonths,
      startMonth,
      dueDay: day,
      estimateCents: cents,
      sectionId: sectionId || null,
      active,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-[2.75rem_1fr] items-end gap-3">
        <SectionIcon key={icon} icon={icon} color="azul" className="animate-pop mb-0.5 size-11" />
        <Field label="Nombre" error={errors.name}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={name}
              maxLength={40}
              placeholder="Luz, agua, internet…"
              onChange={(event) => setName(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
      </div>

      <IconPicker value={icon} onChange={setIcon} keys={BILL_ICONS} />

      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <Field label="Frecuencia">
          {({ id }) => (
            <Select
              id={id}
              value={everyMonths}
              onChange={(event) => setEveryMonths(Number(event.target.value))}
            >
              {BILL_FREQUENCIES.map((n) => (
                <option key={n} value={n}>
                  {formatFrequency(n)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={everyMonths === 1 ? 'Desde' : 'Un mes en que llega'} error={errors.start}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              type="month"
              value={startMonth}
              onChange={(event) => setStartMonth(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe aproximado (€)" optional error={errors.estimate}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={estimate}
              inputMode="decimal"
              onChange={(event) => setEstimate(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Día que se cobra" optional error={errors.day}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={dueDay}
              inputMode="numeric"
              onChange={(event) => setDueDay(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
      </div>

      <Field label="Sección">
        {({ id }) => (
          <Select id={id} value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
            <option value="">Sin sección</option>
            {expenseSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Checkbox
        label="Activa"
        hint="Desmárcala si ya no llega (p. ej. cambiaste de compañía) sin perder el historial."
        checked={active}
        onChange={(event) => setActive(event.target.checked)}
      />

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onDelete ? (
          <Button
            variant="ghost"
            className="mr-auto text-danger"
            loading={deleting}
            onClick={onDelete}
          >
            Borrar
          </Button>
        ) : null}
        <Button type="submit" loading={save.isPending}>
          {bill ? 'Guardar' : 'Añadir'}
        </Button>
      </div>
    </form>
  );
}
