import {
  addMonths,
  balanceSchema,
  billSchema,
  computeBalances,
  createBillSchema,
  createExpenseSchema,
  expenseSchema,
  idParamsSchema,
  monthExpensesSchema,
  monthQuerySchema,
  okResponseSchema,
  settleUp,
  settlementSchema,
  splitEqually,
  updateBillSchema,
  updateExpenseSchema,
} from '@piso/shared';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, sum } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db/client';
import { bill, expense, expenseShare, member, user } from '../db/schema';
import { requireHousehold } from '../lib/context';
import { badRequest, conflict, notFound } from '../lib/errors';
import { newId } from '../lib/ids';
import { toBill, toExpense } from '../lib/mappers';
import { findSection } from './inventory';

/** Todas las personas que viven o han vivido en el piso (un gasto antiguo puede ser de alguien que ya se fue). */
async function memberIds(db: Db, householdId: string): Promise<Set<string>> {
  const rows = await db
    .select({ userId: member.userId })
    .from(member)
    .where(eq(member.householdId, householdId));
  return new Set(rows.map((row) => row.userId));
}

async function assertMembers(db: Db, householdId: string, userIds: string[]) {
  const members = await memberIds(db, householdId);
  if (!userIds.every((id) => members.has(id))) {
    throw badRequest('Alguna de las personas no es del piso', 'not_a_member');
  }
}

async function findBill(db: Db, householdId: string, billId: string) {
  const [row] = await db
    .select()
    .from(bill)
    .where(and(eq(bill.id, billId), eq(bill.householdId, householdId), isNull(bill.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Factura');
  return row;
}

async function findExpense(db: Db, householdId: string, expenseId: string) {
  const [row] = await db
    .select()
    .from(expense)
    .where(
      and(
        eq(expense.id, expenseId),
        eq(expense.householdId, householdId),
        isNull(expense.deletedAt),
      ),
    )
    .limit(1);
  if (!row) throw notFound('Gasto');
  return row;
}

async function sharesOf(db: Db, expenseIds: string[]) {
  const byExpense = new Map<string, { userId: string; amountCents: number }[]>();
  if (expenseIds.length === 0) return byExpense;
  const rows = await db
    .select()
    .from(expenseShare)
    .where(inArray(expenseShare.expenseId, expenseIds));
  for (const row of rows) {
    const list = byExpense.get(row.expenseId) ?? [];
    list.push({ userId: row.userId, amountCents: row.amountCents });
    byExpense.set(row.expenseId, list);
  }
  return byExpense;
}

async function loadExpense(db: Db, householdId: string, expenseId: string) {
  const row = await findExpense(db, householdId, expenseId);
  const shares = await sharesOf(db, [row.id]);
  return toExpense(row, shares.get(row.id) ?? []);
}

type ExpenseInput = z.output<typeof createExpenseSchema>;

/** Valida y guarda un gasto con su reparto. Se usa tambien desde «Terminar la compra». */
export async function insertExpense(
  db: Db,
  householdId: string,
  userId: string,
  input: ExpenseInput,
): Promise<string> {
  await assertMembers(db, householdId, [input.paidBy, ...input.splitWith]);
  if (input.sectionId) await findSection(db, householdId, input.sectionId);
  if (input.billId) {
    await findBill(db, householdId, input.billId);
    if (!input.period) throw badRequest('Indica de qué mes es la factura', 'period_required');
    const [already] = await db
      .select({ id: expense.id })
      .from(expense)
      .where(
        and(
          eq(expense.billId, input.billId),
          eq(expense.period, input.period),
          isNull(expense.deletedAt),
        ),
      )
      .limit(1);
    if (already)
      throw conflict('Esa factura ya está registrada este mes', 'bill_already_registered');
  }

  const id = newId();
  await db.insert(expense).values({
    id,
    householdId,
    kind: 'expense',
    title: input.title,
    amountCents: input.amountCents,
    date: input.date,
    sectionId: input.sectionId,
    billId: input.billId,
    period: input.billId ? input.period : null,
    paidBy: input.paidBy,
    note: input.note,
    createdBy: userId,
  });
  await db.insert(expenseShare).values(
    splitEqually(input.amountCents, input.splitWith).map((share) => ({
      expenseId: id,
      ...share,
    })),
  );
  return id;
}

/** Ultimo dia posible del mes en texto: las fechas se comparan como cadenas YYYY-MM-DD. */
const monthRange = (month: string) => [`${month}-01`, `${month}-31`] as const;

export const expenseRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.deps.database;
  const auth = { preHandler: app.authenticate };

  // ── Gastos ─────────────────────────────────────────────────────────────────────────────────

  app.get(
    '/api/v1/expenses',
    { ...auth, schema: { querystring: monthQuerySchema, response: { 200: monthExpensesSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const { month } = request.query;
      const [from, to] = monthRange(month);
      const rows = await db
        .select()
        .from(expense)
        .where(
          and(
            eq(expense.householdId, householdId),
            isNull(expense.deletedAt),
            gte(expense.date, from),
            lte(expense.date, to),
          ),
        )
        .orderBy(desc(expense.date), desc(expense.createdAt));
      const shares = await sharesOf(
        db,
        rows.map((row) => row.id),
      );

      const [prevFrom, prevTo] = monthRange(addMonths(month, -1));
      const [previous] = await db
        .select({ total: sum(expense.amountCents) })
        .from(expense)
        .where(
          and(
            eq(expense.householdId, householdId),
            eq(expense.kind, 'expense'),
            isNull(expense.deletedAt),
            gte(expense.date, prevFrom),
            lte(expense.date, prevTo),
          ),
        );

      return {
        month,
        expenses: rows.map((row) => toExpense(row, shares.get(row.id) ?? [])),
        previousTotalCents: Number(previous?.total ?? 0),
      };
    },
  );

  app.post(
    '/api/v1/expenses',
    { ...auth, schema: { body: createExpenseSchema, response: { 201: expenseSchema } } },
    async (request, reply) => {
      const { householdId, userId } = requireHousehold(request);
      const id = await db.transaction((tx) =>
        insertExpense(tx as unknown as Db, householdId, userId, request.body),
      );
      return reply.status(201).send(await loadExpense(db, householdId, id));
    },
  );

  app.patch(
    '/api/v1/expenses/:id',
    {
      ...auth,
      schema: {
        params: idParamsSchema,
        body: updateExpenseSchema,
        response: { 200: expenseSchema },
      },
    },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findExpense(db, householdId, request.params.id);
      if (current.kind === 'settlement') {
        throw badRequest('Un pago entre personas no se edita: bórralo y vuelve a crearlo');
      }
      const { splitWith, ...fields } = request.body;
      if (fields.paidBy || splitWith) {
        await assertMembers(db, householdId, [
          ...(fields.paidBy ? [fields.paidBy] : []),
          ...(splitWith ?? []),
        ]);
      }
      if (fields.sectionId) await findSection(db, householdId, fields.sectionId);

      await db.transaction(async (tx) => {
        await tx
          .update(expense)
          .set({ ...fields, updatedAt: new Date() })
          .where(eq(expense.id, current.id));
        if (splitWith || fields.amountCents !== undefined) {
          // Se mantiene la gente con la que ya se repartia si solo cambia el importe.
          const people =
            splitWith ??
            (
              await tx
                .select({ userId: expenseShare.userId })
                .from(expenseShare)
                .where(eq(expenseShare.expenseId, current.id))
            ).map((row) => row.userId);
          await tx.delete(expenseShare).where(eq(expenseShare.expenseId, current.id));
          await tx.insert(expenseShare).values(
            splitEqually(fields.amountCents ?? current.amountCents, people).map((share) => ({
              expenseId: current.id,
              ...share,
            })),
          );
        }
      });
      return loadExpense(db, householdId, current.id);
    },
  );

  app.delete(
    '/api/v1/expenses/:id',
    { ...auth, schema: { params: idParamsSchema, response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findExpense(db, householdId, request.params.id);
      await db.update(expense).set({ deletedAt: new Date() }).where(eq(expense.id, current.id));
      return { ok: true as const };
    },
  );

  app.post(
    '/api/v1/expenses/:id/restore',
    { ...auth, schema: { params: idParamsSchema, response: { 200: expenseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const [current] = await db
        .select()
        .from(expense)
        .where(
          and(
            eq(expense.id, request.params.id),
            eq(expense.householdId, householdId),
            isNotNull(expense.deletedAt),
          ),
        )
        .limit(1);
      if (!current) throw notFound('Gasto');
      if (current.billId && current.period) {
        const [other] = await db
          .select({ id: expense.id })
          .from(expense)
          .where(
            and(
              eq(expense.billId, current.billId),
              eq(expense.period, current.period),
              isNull(expense.deletedAt),
              ne(expense.id, current.id),
            ),
          )
          .limit(1);
        if (other)
          throw conflict('Esa factura ya está registrada este mes', 'bill_already_registered');
      }
      await db.update(expense).set({ deletedAt: null }).where(eq(expense.id, current.id));
      return loadExpense(db, householdId, current.id);
    },
  );

  // ── Saldo ──────────────────────────────────────────────────────────────────────────────────

  app.get(
    '/api/v1/balance',
    { ...auth, schema: { response: { 200: balanceSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const rows = await db
        .select({ id: expense.id, paidBy: expense.paidBy, amountCents: expense.amountCents })
        .from(expense)
        .where(and(eq(expense.householdId, householdId), isNull(expense.deletedAt)));
      const shares = await sharesOf(
        db,
        rows.map((row) => row.id),
      );
      const balances = computeBalances(
        rows.map((row) => ({ ...row, shares: shares.get(row.id) ?? [] })),
      );
      for (const id of await memberIds(db, householdId)) {
        if (!balances.has(id)) balances.set(id, 0);
      }
      return {
        balances: [...balances].map(([userId, netCents]) => ({ userId, netCents })),
        transfers: settleUp(balances),
      };
    },
  );

  /** Saldar cuentas: quien debe paga y el apunte se asigna entero a quien cobra. */
  app.post(
    '/api/v1/settlements',
    { ...auth, schema: { body: settlementSchema, response: { 201: expenseSchema } } },
    async (request, reply) => {
      const { householdId, userId } = requireHousehold(request);
      const { fromUserId, toUserId, amountCents, date } = request.body;
      if (fromUserId === toUserId) throw badRequest('Elige dos personas distintas');
      await assertMembers(db, householdId, [fromUserId, toUserId]);
      const names = await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, [fromUserId, toUserId]));
      const nameOf = (id: string) => names.find((row) => row.id === id)?.name ?? '?';
      const id = newId();
      await db.transaction(async (tx) => {
        await tx.insert(expense).values({
          id,
          householdId,
          kind: 'settlement',
          title: `${nameOf(fromUserId)} paga a ${nameOf(toUserId)}`,
          amountCents,
          date,
          paidBy: fromUserId,
          createdBy: userId,
        });
        await tx.insert(expenseShare).values({ expenseId: id, userId: toUserId, amountCents });
      });
      return reply.status(201).send(await loadExpense(db, householdId, id));
    },
  );

  // ── Facturas fijas ─────────────────────────────────────────────────────────────────────────

  app.get(
    '/api/v1/bills',
    { ...auth, schema: { response: { 200: z.array(billSchema) } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const rows = await db
        .select()
        .from(bill)
        .where(and(eq(bill.householdId, householdId), isNull(bill.deletedAt)))
        .orderBy(asc(bill.createdAt));
      return rows.map(toBill);
    },
  );

  app.post(
    '/api/v1/bills',
    { ...auth, schema: { body: createBillSchema, response: { 201: billSchema } } },
    async (request, reply) => {
      const { householdId } = requireHousehold(request);
      if (request.body.sectionId) await findSection(db, householdId, request.body.sectionId);
      const [created] = await db
        .insert(bill)
        .values({ id: newId(), householdId, ...request.body })
        .returning();
      return reply.status(201).send(toBill(created!));
    },
  );

  app.patch(
    '/api/v1/bills/:id',
    {
      ...auth,
      schema: { params: idParamsSchema, body: updateBillSchema, response: { 200: billSchema } },
    },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findBill(db, householdId, request.params.id);
      if (request.body.sectionId) await findSection(db, householdId, request.body.sectionId);
      if (Object.keys(request.body).length === 0) return toBill(current);
      const [updated] = await db
        .update(bill)
        .set(request.body)
        .where(eq(bill.id, current.id))
        .returning();
      return toBill(updated!);
    },
  );

  app.delete(
    '/api/v1/bills/:id',
    { ...auth, schema: { params: idParamsSchema, response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findBill(db, householdId, request.params.id);
      await db.update(bill).set({ deletedAt: new Date() }).where(eq(bill.id, current.id));
      return { ok: true as const };
    },
  );

  app.post(
    '/api/v1/bills/:id/restore',
    { ...auth, schema: { params: idParamsSchema, response: { 200: billSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const [restored] = await db
        .update(bill)
        .set({ deletedAt: null })
        .where(
          and(
            eq(bill.id, request.params.id),
            eq(bill.householdId, householdId),
            isNotNull(bill.deletedAt),
          ),
        )
        .returning();
      if (!restored) throw notFound('Factura');
      return toBill(restored);
    },
  );
};
