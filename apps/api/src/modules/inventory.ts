import {
  applyPurchase,
  applyStockChange,
  checkoutSchema,
  createItemSchema,
  createSectionSchema,
  idParamsSchema,
  inventorySchema,
  itemSchema,
  okResponseSchema,
  reorderSectionsSchema,
  sectionSchema,
  statusForQuantity,
  updateItemSchema,
  updateSectionSchema,
} from '@piso/shared';
import { and, asc, eq, isNotNull, isNull, max } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db/client';
import { household, item, section } from '../db/schema';
import { requireHousehold } from '../lib/context';
import { AppError, badRequest, notFound } from '../lib/errors';
import { newId, normalizeName } from '../lib/ids';
import { toItem, toSection } from '../lib/mappers';
import { insertExpense } from './expenses';

/** Seccion viva del piso (un id ajeno o borrado da 404: no se distingue «no existe» de «no es tuyo»). */
export async function findSection(db: Db, householdId: string, sectionId: string) {
  const [row] = await db
    .select()
    .from(section)
    .where(
      and(
        eq(section.id, sectionId),
        eq(section.householdId, householdId),
        isNull(section.deletedAt),
      ),
    )
    .limit(1);
  if (!row) throw notFound('Sección');
  return row;
}

async function findItem(db: Db, householdId: string, itemId: string) {
  const [row] = await db
    .select()
    .from(item)
    .where(and(eq(item.id, itemId), eq(item.householdId, householdId), isNull(item.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Artículo');
  return row;
}

async function findDuplicate(db: Db, householdId: string, name: string, exceptId?: string) {
  const wanted = normalizeName(name);
  const rows = await db
    .select({ id: item.id, name: item.name })
    .from(item)
    .where(and(eq(item.householdId, householdId), isNull(item.deletedAt)));
  return rows.find((row) => row.id !== exceptId && normalizeName(row.name) === wanted) ?? null;
}

function duplicateError(existing: { id: string; name: string }) {
  return new AppError(409, 'duplicate_item', `Ya existe «${existing.name}» en el inventario`, {
    itemId: existing.id,
  });
}

async function requireInventorySection(db: Db, householdId: string, sectionId: string) {
  const target = await findSection(db, householdId, sectionId);
  if (target.kind !== 'inventory') {
    throw badRequest('Esa sección es solo de gastos: no tiene artículos', 'not_inventory_section');
  }
  return target;
}

export const inventoryRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.deps.database;
  const auth = { preHandler: app.authenticate };

  app.get(
    '/api/v1/inventory',
    { ...auth, schema: { response: { 200: inventorySchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const [sections, items] = await Promise.all([
        db
          .select()
          .from(section)
          .where(and(eq(section.householdId, householdId), isNull(section.deletedAt)))
          .orderBy(asc(section.position), asc(section.createdAt)),
        db
          .select()
          .from(item)
          .where(and(eq(item.householdId, householdId), isNull(item.deletedAt))),
      ]);
      return { sections: sections.map(toSection), items: items.map(toItem) };
    },
  );

  // ── Secciones ──────────────────────────────────────────────────────────────────────────────

  app.post(
    '/api/v1/sections',
    { ...auth, schema: { body: createSectionSchema, response: { 201: sectionSchema } } },
    async (request, reply) => {
      const { householdId } = requireHousehold(request);
      const [last] = await db
        .select({ position: max(section.position) })
        .from(section)
        .where(eq(section.householdId, householdId));
      const [created] = await db
        .insert(section)
        .values({
          id: newId(),
          householdId,
          ...request.body,
          position: (last?.position ?? -1) + 1,
        })
        .returning();
      return reply.status(201).send(toSection(created!));
    },
  );

  app.patch(
    '/api/v1/sections/:id',
    {
      ...auth,
      schema: {
        params: idParamsSchema,
        body: updateSectionSchema,
        response: { 200: sectionSchema },
      },
    },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findSection(db, householdId, request.params.id);
      if (request.body.kind === 'expenses' && current.kind === 'inventory') {
        const [withItems] = await db
          .select({ id: item.id })
          .from(item)
          .where(and(eq(item.sectionId, current.id), isNull(item.deletedAt)))
          .limit(1);
        if (withItems) {
          throw badRequest(
            'Mueve o borra antes sus artículos: una sección solo de gastos no tiene inventario',
            'section_has_items',
          );
        }
      }
      if (Object.keys(request.body).length === 0) return toSection(current);
      const [updated] = await db
        .update(section)
        .set(request.body)
        .where(eq(section.id, current.id))
        .returning();
      return toSection(updated!);
    },
  );

  app.put(
    '/api/v1/sections/order',
    { ...auth, schema: { body: reorderSectionsSchema, response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      await db.transaction(async (tx) => {
        for (const [position, id] of request.body.ids.entries()) {
          await tx
            .update(section)
            .set({ position })
            .where(and(eq(section.id, id), eq(section.householdId, householdId)));
        }
      });
      return { ok: true as const };
    },
  );

  // Borrar una seccion se lleva sus articulos (con la misma marca de tiempo, para poder
  // recuperarlos juntos). Los gastos de esa seccion se conservan.
  app.delete(
    '/api/v1/sections/:id',
    { ...auth, schema: { params: idParamsSchema, response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findSection(db, householdId, request.params.id);
      const now = new Date();
      await db.transaction(async (tx) => {
        await tx.update(section).set({ deletedAt: now }).where(eq(section.id, current.id));
        await tx
          .update(item)
          .set({ deletedAt: now })
          .where(and(eq(item.sectionId, current.id), isNull(item.deletedAt)));
      });
      return { ok: true as const };
    },
  );

  app.post(
    '/api/v1/sections/:id/restore',
    { ...auth, schema: { params: idParamsSchema, response: { 200: sectionSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const [current] = await db
        .select()
        .from(section)
        .where(
          and(
            eq(section.id, request.params.id),
            eq(section.householdId, householdId),
            isNotNull(section.deletedAt),
          ),
        )
        .limit(1);
      if (!current?.deletedAt) throw notFound('Sección');
      await db.transaction(async (tx) => {
        await tx
          .update(item)
          .set({ deletedAt: null })
          .where(and(eq(item.sectionId, current.id), eq(item.deletedAt, current.deletedAt!)));
        await tx.update(section).set({ deletedAt: null }).where(eq(section.id, current.id));
      });
      return toSection({ ...current, deletedAt: null });
    },
  );

  // ── Articulos ──────────────────────────────────────────────────────────────────────────────

  app.post(
    '/api/v1/items',
    { ...auth, schema: { body: createItemSchema, response: { 201: itemSchema } } },
    async (request, reply) => {
      const { householdId, userId } = requireHousehold(request);
      const body = request.body;
      await requireInventorySection(db, householdId, body.sectionId);
      const duplicate = await findDuplicate(db, householdId, body.name);
      if (duplicate) throw duplicateError(duplicate);

      const quantity = body.quantity ?? null;
      const minQuantity = body.minQuantity ?? null;
      const status =
        body.status !== 'ok' ? body.status : (statusForQuantity(quantity, minQuantity) ?? 'ok');
      const [created] = await db
        .insert(item)
        .values({
          id: newId(),
          householdId,
          sectionId: body.sectionId,
          name: body.name,
          status,
          onList: body.onList ?? status !== 'ok',
          quantity,
          minQuantity,
          unit: body.unit ?? null,
          note: body.note ?? null,
          updatedBy: userId,
        })
        .returning();
      return reply.status(201).send(toItem(created!));
    },
  );

  app.patch(
    '/api/v1/items/:id',
    {
      ...auth,
      schema: { params: idParamsSchema, body: updateItemSchema, response: { 200: itemSchema } },
    },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      const current = await findItem(db, householdId, request.params.id);
      const { sectionId, name, unit, note, ...stock } = request.body;
      if (sectionId !== undefined && sectionId !== current.sectionId) {
        await requireInventorySection(db, householdId, sectionId);
      }
      if (name !== undefined) {
        const duplicate = await findDuplicate(db, householdId, name, current.id);
        if (duplicate) throw duplicateError(duplicate);
      }
      const next = applyStockChange(current, stock);
      const [updated] = await db
        .update(item)
        .set({
          ...(sectionId !== undefined ? { sectionId } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(unit !== undefined ? { unit } : {}),
          ...(note !== undefined ? { note } : {}),
          ...next,
          updatedAt: new Date(),
          updatedBy: userId,
        })
        .where(eq(item.id, current.id))
        .returning();
      return toItem(updated!);
    },
  );

  app.delete(
    '/api/v1/items/:id',
    { ...auth, schema: { params: idParamsSchema, response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const current = await findItem(db, householdId, request.params.id);
      await db.update(item).set({ deletedAt: new Date() }).where(eq(item.id, current.id));
      return { ok: true as const };
    },
  );

  app.post(
    '/api/v1/items/:id/restore',
    { ...auth, schema: { params: idParamsSchema, response: { 200: itemSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      const [current] = await db
        .select()
        .from(item)
        .where(
          and(
            eq(item.id, request.params.id),
            eq(item.householdId, householdId),
            isNotNull(item.deletedAt),
          ),
        )
        .limit(1);
      if (!current) throw notFound('Artículo');
      // Si su seccion tambien esta borrada, primero hay que recuperar la seccion.
      await findSection(db, householdId, current.sectionId);
      const [restored] = await db
        .update(item)
        .set({ deletedAt: null })
        .where(eq(item.id, current.id))
        .returning();
      return toItem(restored!);
    },
  );

  // ── Lista de la compra ─────────────────────────────────────────────────────────────────────

  /** Tachar: comprado. Guarda como estaba para poder desmarcarlo. */
  app.post(
    '/api/v1/items/:id/buy',
    { ...auth, schema: { params: idParamsSchema, response: { 200: itemSchema } } },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      const current = await findItem(db, householdId, request.params.id);
      if (!current.onList) return toItem(current); // ya estaba tachado (doble toque, otra persona)
      const next = applyPurchase(current);
      const now = new Date();
      const [updated] = await db
        .update(item)
        .set({
          ...next,
          statusBeforePurchase: current.status,
          quantityBeforePurchase: current.quantity,
          lastBoughtAt: now,
          lastBoughtBy: userId,
          updatedAt: now,
          updatedBy: userId,
        })
        .where(eq(item.id, current.id))
        .returning();
      return toItem(updated!);
    },
  );

  /** Desmarcar algo tachado por error: vuelve a la lista como estaba. */
  app.post(
    '/api/v1/items/:id/unbuy',
    { ...auth, schema: { params: idParamsSchema, response: { 200: itemSchema } } },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      const current = await findItem(db, householdId, request.params.id);
      if (current.onList || !current.lastBoughtAt) return toItem(current);
      const [updated] = await db
        .update(item)
        .set({
          status: current.statusBeforePurchase ?? 'out',
          quantity: current.statusBeforePurchase
            ? current.quantityBeforePurchase
            : current.quantity,
          onList: true,
          statusBeforePurchase: null,
          quantityBeforePurchase: null,
          lastBoughtAt: null,
          lastBoughtBy: null,
          updatedAt: new Date(),
          updatedBy: userId,
        })
        .where(eq(item.id, current.id))
        .returning();
      return toItem(updated!);
    },
  );

  /** «Terminar la compra»: vacia el carro y, si se quiere, registra el ticket como gasto. */
  app.post(
    '/api/v1/shopping/checkout',
    {
      ...auth,
      schema: {
        body: checkoutSchema,
        response: { 200: z.object({ ok: z.literal(true), expenseId: z.string().nullable() }) },
      },
    },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      const expenseId = await db.transaction(async (tx) => {
        await tx
          .update(household)
          .set({ lastCheckoutAt: new Date() })
          .where(eq(household.id, householdId));
        if (!request.body.expense) return null;
        return insertExpense(tx as unknown as Db, householdId, userId, request.body.expense);
      });
      return { ok: true as const, expenseId };
    },
  );
};
