import { centsToInput, expenseSchema, parseAmount, todayIso, type Transfer } from '@piso/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Field, TextInput } from '../../components/ui/Field';
import type { People } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { formatMoney } from '../../lib/format';

/** Registrar que alguien ha pagado lo que debia (Bizum, efectivo…). */
export function SettleDialog({
  transfer,
  people,
  onClose,
}: {
  transfer: Transfer | null;
  people: People;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={transfer !== null}
      onClose={onClose}
      title="Saldar cuentas"
      description="Apunta el pago cuando ya se haya hecho (Bizum, transferencia o efectivo)."
    >
      {transfer ? <SettleForm transfer={transfer} people={people} onDone={onClose} /> : null}
    </Dialog>
  );
}

function SettleForm({
  transfer,
  people,
  onDone,
}: {
  transfer: Transfer;
  people: People;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(centsToInput(transfer.amountCents));
  const [date, setDate] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);
  const settle = useApiMutation({
    mutationFn: (amountCents: number) =>
      api.post('/api/v1/settlements', expenseSchema, {
        fromUserId: transfer.from,
        toUserId: transfer.to,
        amountCents,
        date,
      }),
    success: (saved) => `Pago apuntado: ${formatMoney(saved.amountCents)}`,
    onSuccess: onDone,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const cents = parseAmount(amount);
    if (!cents) return setError('Escribe un importe, por ejemplo 12,50');
    setError(null);
    settle.mutate(cents);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <p className="rounded-lg bg-surface-muted p-3 text-sm">
        <strong>{people.nameOf(transfer.from)}</strong> paga a{' '}
        <strong>{people.nameOf(transfer.to)}</strong>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe (€)" error={error}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={amount}
              inputMode="decimal"
              onChange={(event) => setAmount(event.target.value)}
              className="text-right tabular-nums"
              invalid={invalid}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Fecha">
          {({ id }) => (
            <TextInput
              id={id}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={settle.isPending}>
          Apuntar pago
        </Button>
      </div>
    </form>
  );
}
