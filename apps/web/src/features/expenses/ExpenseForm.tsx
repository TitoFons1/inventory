import { centsToInput, parseAmount, splitEqually, todayIso, type Section } from '@piso/shared';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import { Field, Select, TextArea, TextInput } from '../../components/ui/Field';
import type { People } from '../../hooks/queries';
import { cn } from '../../lib/cn';
import { formatMoney } from '../../lib/format';

export interface ExpenseValues {
  title: string;
  amountCents: number;
  date: string;
  sectionId: string | null;
  paidBy: string;
  splitWith: string[];
  note: string | null;
}

export interface ExpenseFormProps {
  people: People;
  sections: Section[];
  initial?: Partial<ExpenseValues>;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: ExpenseValues) => void;
  /** Botones extra a la izquierda del de guardar (p. ej. Borrar). */
  extraActions?: ReactNode;
  /** Ocultar campos que no aplican (p. ej. en el ticket de la compra no hay nota). */
  hideNote?: boolean;
}

/** Concepto, importe, fecha, seccion, quien pago y entre quien se reparte (a partes iguales). */
export function ExpenseForm({
  people,
  sections,
  initial = {},
  submitLabel,
  pending,
  onSubmit,
  extraActions,
  hideNote,
}: ExpenseFormProps) {
  const activeIds = people.active.map((m) => m.userId);
  const [title, setTitle] = useState(initial.title ?? '');
  const [amount, setAmount] = useState(
    initial.amountCents !== undefined ? centsToInput(initial.amountCents) : '',
  );
  const [date, setDate] = useState(initial.date ?? todayIso());
  const [sectionId, setSectionId] = useState(initial.sectionId ?? '');
  const [paidBy, setPaidBy] = useState(initial.paidBy ?? people.me);
  const [splitWith, setSplitWith] = useState<string[]>(initial.splitWith ?? activeIds);
  const [note, setNote] = useState(initial.note ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const payerGroup = useId();

  // Quien pago o participa puede haberse ido del piso: sigue apareciendo en sus gastos.
  const candidates = [
    ...people.active.map((m) => m.userId),
    ...[paidBy, ...splitWith].filter((id) => !activeIds.includes(id)),
  ].filter((id, index, all) => all.indexOf(id) === index);
  const label = (id: string) =>
    id === people.me ? `${people.nameOf(id)} (tú)` : people.nameOf(id);

  const cents = parseAmount(amount);
  const orderedSplit = candidates.filter((id) => splitWith.includes(id));
  const shares = cents && orderedSplit.length > 0 ? splitEqually(cents, orderedSplit) : [];
  const sharePreview =
    shares.length === 0
      ? null
      : shares.length === 1
        ? `Todo para ${label(shares[0]!.userId)}`
        : shares.every((s) => s.amountCents === shares[0]!.amountCents)
          ? `${formatMoney(shares[0]!.amountCents)} cada uno`
          : shares
              .map((s) => `${people.nameOf(s.userId)} ${formatMoney(s.amountCents)}`)
              .join(' · ');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Escribe un concepto';
    if (!cents || cents <= 0) next.amount = 'Escribe un importe, por ejemplo 12,50';
    if (!date) next.date = 'Elige una fecha';
    if (orderedSplit.length === 0) next.split = 'Elige al menos una persona';
    setErrors(next);
    if (Object.keys(next).length > 0 || !cents) return;
    onSubmit({
      title: title.trim(),
      amountCents: cents,
      date,
      sectionId: sectionId || null,
      paidBy,
      splitWith: orderedSplit,
      note: note.trim() || null,
    });
  };

  const toggleSplit = (id: string) =>
    setSplitWith((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const inventorySections = sections.filter((s) => s.kind === 'inventory');
  const expenseSections = sections.filter((s) => s.kind === 'expenses');

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <Field label="Concepto" error={errors.title}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Mercadona, luz…"
              maxLength={80}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Importe (€)" error={errors.amount}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="text-right tabular-nums"
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
      </div>

      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <Field label="Fecha" error={errors.date}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Sección" optional>
          {({ id }) => (
            <Select
              id={id}
              value={sectionId}
              onChange={(event) => setSectionId(event.target.value)}
            >
              <option value="">Sin sección</option>
              {expenseSections.length > 0 ? (
                <optgroup label="Gastos">
                  {expenseSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {inventorySections.length > 0 ? (
                <optgroup label="Compras">
                  {inventorySections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </Select>
          )}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Pagó</legend>
        <div className="flex flex-wrap gap-2">
          {candidates.map((id) => (
            <label
              key={id}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm',
                paidBy === id
                  ? 'border-primary bg-primary/10 font-medium text-primary'
                  : 'border-border-strong',
              )}
            >
              <input
                type="radio"
                name={payerGroup}
                value={id}
                checked={paidBy === id}
                onChange={() => setPaidBy(id)}
                className="accent-[var(--primary)]"
              />
              {label(id)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={errors.split ? `${payerGroup}-split` : undefined}
      >
        <legend className="mb-1.5 text-sm font-medium">A repartir entre</legend>
        <div className="flex flex-wrap gap-2">
          {candidates.map((id) => (
            <label
              key={id}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm',
                splitWith.includes(id)
                  ? 'border-primary bg-primary/10 font-medium text-primary'
                  : 'border-border-strong',
              )}
            >
              <input
                type="checkbox"
                checked={splitWith.includes(id)}
                onChange={() => toggleSplit(id)}
                className="size-4 accent-[var(--primary)]"
              />
              {label(id)}
            </label>
          ))}
        </div>
        {errors.split ? (
          <p id={`${payerGroup}-split`} role="alert" className="text-xs font-medium text-danger">
            {errors.split}
          </p>
        ) : sharePreview ? (
          <p className="text-xs text-fg-muted">{sharePreview}</p>
        ) : null}
      </fieldset>

      {hideNote ? null : (
        <Field label="Nota" optional>
          {({ id }) => (
            <TextArea
              id={id}
              rows={2}
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
            />
          )}
        </Field>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {extraActions}
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
