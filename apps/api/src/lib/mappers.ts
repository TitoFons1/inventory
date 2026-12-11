import type { Bill, Expense, Item, Section } from '@piso/shared';
import type { bill, expense, item, section } from '../db/schema';

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toSection(row: typeof section.$inferSelect): Section {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color as Section['color'],
    kind: row.kind,
    position: row.position,
  };
}

export function toItem(row: typeof item.$inferSelect): Item {
  return {
    id: row.id,
    sectionId: row.sectionId,
    name: row.name,
    status: row.status,
    onList: row.onList,
    quantity: row.quantity,
    unit: row.unit,
    minQuantity: row.minQuantity,
    note: row.note,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
    lastBoughtAt: iso(row.lastBoughtAt),
    lastBoughtBy: row.lastBoughtBy,
  };
}

export function toBill(row: typeof bill.$inferSelect): Bill {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    sectionId: row.sectionId,
    everyMonths: row.everyMonths,
    startMonth: row.startMonth,
    dueDay: row.dueDay,
    estimateCents: row.estimateCents,
    active: row.active,
  };
}

export function toExpense(
  row: typeof expense.$inferSelect,
  shares: { userId: string; amountCents: number }[],
): Expense {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    amountCents: row.amountCents,
    date: row.date,
    sectionId: row.sectionId,
    billId: row.billId,
    period: row.period,
    paidBy: row.paidBy,
    note: row.note,
    shares,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}
