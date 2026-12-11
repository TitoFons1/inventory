import { todayIso, type Item, type Section } from '@piso/shared';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { usePeople } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { formatMoney } from '../../lib/format';
import { ExpenseForm, type ExpenseValues } from '../expenses/ExpenseForm';

const checkoutResponse = z.object({ ok: z.literal(true), expenseId: z.string().nullable() });

/** La seccion con mas cosas en el carro: buena candidata para apuntar el ticket. */
function likelySection(cart: Item[]): string | null {
  const counts = new Map<string, number>();
  for (const item of cart) counts.set(item.sectionId, (counts.get(item.sectionId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** «Terminar la compra»: apuntar el ticket como gasto (o no) y vaciar el carro. */
export function CheckoutDialog({
  open,
  onClose,
  cart,
  sections,
}: {
  open: boolean;
  onClose: () => void;
  cart: Item[];
  sections: Section[];
}) {
  const people = usePeople();
  const checkout = useApiMutation({
    mutationFn: (expense: ExpenseValues | null) =>
      api.post('/api/v1/shopping/checkout', checkoutResponse, {
        expense: expense ? { ...expense, billId: null, period: null } : null,
      }),
    success: (_data, expense) =>
      expense ? `Compra apuntada: ${formatMoney(expense.amountCents)}` : 'Carro vaciado',
    onSuccess: onClose,
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Terminar la compra"
      description={`${cart.length} ${cart.length === 1 ? 'artículo' : 'artículos'} en el carro. Apunta el ticket para repartir el gasto.`}
    >
      {people ? (
        <ExpenseForm
          people={people}
          sections={sections}
          initial={{ title: 'Compra', date: todayIso(), sectionId: likelySection(cart) }}
          submitLabel="Apuntar gasto"
          pending={checkout.isPending && checkout.variables !== null}
          onSubmit={(values) => checkout.mutate(values)}
          hideNote
          extraActions={
            <Button
              variant="ghost"
              onClick={() => checkout.mutate(null)}
              loading={checkout.isPending && checkout.variables === null}
            >
              Vaciar sin apuntar
            </Button>
          }
        />
      ) : null}
    </Dialog>
  );
}
