import {
  addMonths,
  currentMonth,
  daysInMonth,
  isBillDue,
  todayIso,
  type Bill,
  type Expense,
  type Section,
  type Transfer,
} from '@piso/shared';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HandCoins,
  Plus,
  Receipt,
  Settings2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import {
  Card,
  EmptyState,
  SectionIcon,
  SectionTitle,
  Skeleton,
  sectionColorVar,
} from '../../components/ui/misc';
import {
  useBalance,
  useBills,
  useInventory,
  useMonthExpenses,
  usePeople,
  type People,
} from '../../hooks/queries';
import { formatChange, formatDay, formatMoney, formatMonth, joinNames } from '../../lib/format';
import { ExpenseDialog, type ExpensePreset } from './ExpenseDialog';
import { SettleDialog } from './SettleDialog';
import { AppIcon } from '../../lib/icons';

const MONTH_PARAM = /^\d{4}-(0[1-9]|1[0-2])$/;

/** «a medias», «solo Rober», «entre Ana, Lu y Rober». */
function splitLabel(expense: Expense, people: People): string {
  const ids = expense.shares.map((s) => s.userId);
  if (ids.length === 1) return `solo ${ids[0] === people.me ? 'tú' : people.nameOf(ids[0]!)}`;
  const everyone =
    people.active.length === ids.length && people.active.every((m) => ids.includes(m.userId));
  if (everyone) return ids.length === 2 ? 'a medias' : 'entre todos';
  return `entre ${joinNames(ids.map(people.nameOf))}`;
}

function billDate(month: string, bill: Bill): string {
  if (month === currentMonth()) return todayIso();
  const day = Math.min(bill.dueDay ?? 1, daysInMonth(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

export function ExpensesPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('mes') ?? '';
  const month = MONTH_PARAM.test(raw) ? raw : currentMonth();
  const expenses = useMonthExpenses(month);
  const balance = useBalance();
  const bills = useBills();
  const inventory = useInventory();
  const people = usePeople();
  const [dialog, setDialog] = useState<{ expense?: Expense; preset?: ExpensePreset } | null>(null);
  const [settling, setSettling] = useState<Transfer | null>(null);

  const sections = useMemo(() => inventory.data?.sections ?? [], [inventory.data]);
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const summary = useMemo(() => {
    const list = (expenses.data?.expenses ?? []).filter((e) => e.kind === 'expense');
    const total = list.reduce((sum, e) => sum + e.amountCents, 0);
    const bySection = new Map<string, number>();
    const byPayer = new Map<string, number>();
    for (const e of list) {
      const key = e.sectionId && sectionById.has(e.sectionId) ? e.sectionId : '';
      bySection.set(key, (bySection.get(key) ?? 0) + e.amountCents);
      byPayer.set(e.paidBy, (byPayer.get(e.paidBy) ?? 0) + e.amountCents);
    }
    return {
      total,
      bySection: [...bySection].sort((a, b) => b[1] - a[1]),
      byPayer: [...byPayer].sort((a, b) => b[1] - a[1]),
    };
  }, [expenses.data, sectionById]);

  const byDate = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const e of expenses.data?.expenses ?? []) {
      groups.set(e.date, [...(groups.get(e.date) ?? []), e]);
    }
    return [...groups];
  }, [expenses.data]);

  if (!people || !expenses.data) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const goTo = (target: string) =>
    setParams(target === currentMonth() ? {} : { mes: target }, { replace: true });
  const change = formatChange(summary.total, expenses.data.previousTotalCents);
  const dueBills = (bills.data ?? []).filter((bill) => isBillDue(bill, month));
  const registered = (bill: Bill) =>
    expenses.data!.expenses.find((e) => e.billId === bill.id && e.period === month);
  const name = (id: string) => (id === people.me ? 'Tú' : people.nameOf(id));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mes anterior"
            onClick={() => goTo(addMonths(month, -1))}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <h1 className="min-w-44 text-center text-xl font-semibold md:text-2xl" aria-live="polite">
            {formatMonth(month)}
          </h1>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mes siguiente"
            onClick={() => goTo(addMonths(month, 1))}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
          {month !== currentMonth() ? (
            <Button variant="secondary" size="sm" onClick={() => goTo(currentMonth())}>
              Este mes
            </Button>
          ) : null}
        </div>
        <Button onClick={() => setDialog({})}>
          <Plus aria-hidden className="size-4" /> Gasto
        </Button>
      </header>

      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <Card className="flex flex-col gap-3">
          <div>
            <p className="text-sm text-fg-muted">Gastado este mes</p>
            <p className="text-3xl font-semibold tabular-nums">{formatMoney(summary.total)}</p>
            {change ? (
              <p className="text-xs text-fg-muted">
                {change} que el mes anterior ({formatMoney(expenses.data.previousTotalCents)})
              </p>
            ) : null}
          </div>
          {summary.bySection.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Por sección">
              {summary.bySection.map(([sectionId, cents]) => (
                <SectionBar
                  key={sectionId || 'none'}
                  section={sectionById.get(sectionId) ?? null}
                  cents={cents}
                  total={summary.total}
                />
              ))}
            </ul>
          ) : null}
          {summary.byPayer.length > 0 ? (
            <p className="border-t border-border pt-2 text-xs text-fg-muted">
              Pagado:{' '}
              {summary.byPayer
                .map(([id, cents]) => `${name(id)} ${formatMoney(cents)}`)
                .join(' · ')}
            </p>
          ) : null}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <SectionTitle>Saldo</SectionTitle>
            {!balance.data ? (
              <Skeleton className="h-10 w-full" />
            ) : balance.data.transfers.length === 0 ? (
              <p className="flex items-center gap-2 text-sm">
                <Check aria-hidden className="size-4 text-success" /> Estáis en paz: nadie debe
                nada.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {balance.data.transfers.map((transfer) => (
                  <li key={`${transfer.from}-${transfer.to}`} className="flex items-center gap-3">
                    <p className="flex-1 text-sm">
                      <strong>{name(transfer.from)}</strong>{' '}
                      {transfer.from === people.me ? 'debes' : 'debe'}{' '}
                      <strong className="tabular-nums">{formatMoney(transfer.amountCents)}</strong>{' '}
                      a{' '}
                      <strong>
                        {transfer.to === people.me ? 'ti' : people.nameOf(transfer.to)}
                      </strong>
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => setSettling(transfer)}>
                      <HandCoins aria-hidden className="size-4" /> Saldar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-fg-muted">Suma todos los meses.</p>
          </Card>

          <Card>
            <SectionTitle
              action={
                <Link
                  to="/gastos/facturas"
                  className="-my-2 flex min-h-11 items-center gap-1 text-xs font-medium text-primary"
                >
                  <Settings2 aria-hidden className="size-3.5" /> Facturas fijas
                </Link>
              }
            >
              Facturas del mes
            </SectionTitle>
            {dueBills.length === 0 ? (
              <p className="text-sm text-fg-muted">Este mes no toca ninguna factura fija.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {dueBills.map((bill) => {
                  const done = registered(bill);
                  return (
                    <li key={bill.id} className="flex min-h-12 items-center gap-3 py-1.5">
                      <SectionIcon icon={bill.icon} color="azul" fallback="receipt" />
                      <span className="flex-1 text-sm font-medium">{bill.name}</span>
                      {done ? (
                        <button
                          type="button"
                          className="flex items-center gap-1.5 text-sm text-success"
                          onClick={() => setDialog({ expense: done })}
                        >
                          <Check aria-hidden className="size-4" />
                          <span className="tabular-nums">{formatMoney(done.amountCents)}</span>
                        </button>
                      ) : (
                        <>
                          {bill.estimateCents ? (
                            <span className="text-xs text-fg-muted tabular-nums">
                              ~{formatMoney(bill.estimateCents)}
                            </span>
                          ) : null}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setDialog({
                                preset: {
                                  title: `${bill.name} · ${formatMonth(month)}`,
                                  billId: bill.id,
                                  period: month,
                                  initial: {
                                    title: bill.name,
                                    sectionId: bill.sectionId,
                                    date: billDate(month, bill),
                                    ...(bill.estimateCents
                                      ? { amountCents: bill.estimateCents }
                                      : {}),
                                  },
                                },
                              })
                            }
                          >
                            Apuntar
                          </Button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <section aria-labelledby="movimientos">
        <h2
          id="movimientos"
          className="mb-2 text-sm font-semibold tracking-wide text-fg-muted uppercase"
        >
          Movimientos
        </h2>
        {byDate.length === 0 ? (
          <EmptyState
            icon={<Receipt />}
            title="Sin gastos este mes"
            action={
              <Button variant="secondary" onClick={() => setDialog({})}>
                <Plus aria-hidden className="size-4" /> Apuntar un gasto
              </Button>
            }
          >
            Apunta los tickets de la compra y las facturas para saber cuánto gastáis y quién debe a
            quién.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {byDate.map(([date, list]) => (
              <div key={date}>
                <h3 className="mb-1 text-xs font-medium text-fg-muted">{formatDay(date)}</h3>
                <ul className="stagger divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
                  {list.map((expense) => {
                    const section = expense.sectionId ? sectionById.get(expense.sectionId) : null;
                    const settlement = expense.kind === 'settlement';
                    return (
                      <li key={expense.id}>
                        <button
                          type="button"
                          onClick={() => setDialog({ expense })}
                          className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-muted"
                        >
                          {settlement ? (
                            <SectionIcon icon="handshake" color="turquesa" />
                          ) : section ? (
                            <SectionIcon icon={section.icon} color={section.color} />
                          ) : (
                            <SectionIcon icon="receipt" color="gris" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 font-medium hyphens-auto">
                              {expense.title}
                            </span>
                            <span className="block text-xs text-fg-muted">
                              {settlement
                                ? 'Pago para saldar cuentas'
                                : `${expense.paidBy === people.me ? 'Pagaste tú' : `Pagó ${people.nameOf(expense.paidBy)}`} · ${splitLabel(expense, people)}`}
                            </span>
                          </span>
                          <span
                            className={
                              settlement
                                ? 'text-sm text-fg-muted tabular-nums'
                                : 'font-semibold tabular-nums'
                            }
                          >
                            {formatMoney(expense.amountCents)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <ExpenseDialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        sections={sections}
        expense={dialog?.expense ?? null}
        preset={dialog?.preset ?? null}
      />
      <SettleDialog transfer={settling} people={people} onClose={() => setSettling(null)} />
    </div>
  );
}

function SectionBar({
  section,
  cents,
  total,
}: {
  section: Section | null;
  cents: number;
  total: number;
}) {
  const percent = total > 0 ? Math.round((cents / total) * 100) : 0;
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5">
          <AppIcon name={section?.icon} fallback="receipt" className="size-4" strokeWidth={2} />
          {section?.name ?? 'Sin sección'}
        </span>
        <span className="tabular-nums">
          {formatMoney(cents)} <span className="text-xs text-fg-muted">· {percent} %</span>
        </span>
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.max(percent, 2)}%`,
            backgroundColor: sectionColorVar(section?.color ?? 'gris'),
          }}
        />
      </div>
    </li>
  );
}
