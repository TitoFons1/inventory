import { expenseSchema, type Expense, type Section } from '@piso/shared';
import { Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { usePeople } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { formatDay, formatMoney } from '../../lib/format';
import { ExpenseForm, type ExpenseValues } from './ExpenseForm';

export interface ExpensePreset {
  title: string;
  initial: Partial<ExpenseValues>;
  billId?: string;
  period?: string;
}

/** Crear (en blanco o desde una factura fija) o editar un gasto; borrar con Deshacer. */
export function ExpenseDialog({
  open,
  onClose,
  sections,
  expense,
  preset,
}: {
  open: boolean;
  onClose: () => void;
  sections: Section[];
  expense?: Expense | null;
  preset?: ExpensePreset | null;
}) {
  const people = usePeople();

  const restore = useApiMutation({
    mutationFn: (id: string) => api.post(`/api/v1/expenses/${id}/restore`, expenseSchema),
    success: 'Gasto recuperado',
  });
  const remove = useApiMutation({
    mutationFn: (target: Expense) => api.delete(`/api/v1/expenses/${target.id}`, null),
    success: (_data, target) => ({
      message: `«${target.title}» borrado`,
      undo: () => restore.mutate(target.id),
    }),
    onSuccess: onClose,
  });
  const save = useApiMutation({
    mutationFn: (values: ExpenseValues) =>
      expense
        ? api.patch(`/api/v1/expenses/${expense.id}`, expenseSchema, values)
        : api.post('/api/v1/expenses', expenseSchema, {
            ...values,
            billId: preset?.billId ?? null,
            period: preset?.period ?? null,
          }),
    success: (saved) =>
      expense ? 'Gasto guardado' : `Apuntado: ${formatMoney(saved.amountCents)}`,
    onSuccess: onClose,
  });

  const title = expense
    ? expense.kind === 'settlement'
      ? 'Pago entre personas'
      : 'Editar gasto'
    : (preset?.title ?? 'Nuevo gasto');

  const deleteButton = expense ? (
    <Button
      variant="ghost"
      className="mr-auto text-danger"
      loading={remove.isPending}
      onClick={() => remove.mutate(expense)}
    >
      <Trash2 aria-hidden className="size-4" /> Borrar
    </Button>
  ) : null;

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {!people ? null : expense?.kind === 'settlement' ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm">
            <strong>{expense.title}</strong>: {formatMoney(expense.amountCents)} el{' '}
            {formatDay(expense.date)}.
          </p>
          <p className="text-sm text-fg-muted">
            Los pagos para saldar cuentas no se editan. Si hay un error, bórralo y vuelve a
            registrarlo desde «Saldar».
          </p>
          <div className="flex justify-end">{deleteButton}</div>
        </div>
      ) : (
        <ExpenseForm
          key={expense?.id ?? preset?.billId ?? 'nuevo'}
          people={people}
          sections={sections}
          initial={
            expense
              ? {
                  title: expense.title,
                  amountCents: expense.amountCents,
                  date: expense.date,
                  sectionId: expense.sectionId,
                  paidBy: expense.paidBy,
                  splitWith: expense.shares.map((s) => s.userId),
                  note: expense.note,
                }
              : (preset?.initial ?? {})
          }
          submitLabel={expense ? 'Guardar' : 'Apuntar gasto'}
          pending={save.isPending}
          onSubmit={(values) => save.mutate(values)}
          extraActions={deleteButton}
        />
      )}
    </Dialog>
  );
}
