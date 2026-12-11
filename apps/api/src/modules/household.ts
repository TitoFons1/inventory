import {
  createHouseholdSchema,
  currentMonth,
  householdSchema,
  idSchema,
  joinHouseholdSchema,
  MAX_MEMBERS,
  meSchema,
  okResponseSchema,
  updateHouseholdSchema,
  updateProfileSchema,
  type Household,
} from '@piso/shared';
import { and, asc, count, eq, isNull, ne } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db/client';
import { bill, household, item, member, section, user } from '../db/schema';
import { requireHousehold } from '../lib/context';
import { AppError, conflict, forbidden, notFound } from '../lib/errors';
import { generateJoinCode, newId } from '../lib/ids';
import { BASIC_SECTIONS, SEED_BILLS, SEED_SECTIONS } from '../lib/seed';

export async function loadHousehold(db: Db, householdId: string): Promise<Household> {
  const [row] = await db.select().from(household).where(eq(household.id, householdId)).limit(1);
  if (!row) throw notFound('Piso');
  const members = await db
    .select({
      userId: member.userId,
      name: user.name,
      role: member.role,
      joinedAt: member.joinedAt,
      leftAt: member.leftAt,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.householdId, householdId))
    .orderBy(asc(member.joinedAt));
  return {
    id: row.id,
    name: row.name,
    joinCode: row.joinCode,
    currency: row.currency,
    createdBy: row.createdBy,
    lastCheckoutAt: row.lastCheckoutAt?.toISOString() ?? null,
    members: members.map((m) => ({
      userId: m.userId,
      name: m.name,
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
      leftAt: m.leftAt?.toISOString() ?? null,
    })),
  };
}

/** Codigo unico (reintenta en la improbable colision). */
async function uniqueJoinCode(db: Db): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateJoinCode();
    const [taken] = await db
      .select({ id: household.id })
      .from(household)
      .where(eq(household.joinCode, code))
      .limit(1);
    if (!taken) return code;
  }
  throw new Error('No se pudo generar un código de piso único');
}

export const householdRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.deps.database;
  const { events } = app.deps;

  app.get(
    '/api/v1/me',
    { preHandler: app.authenticate, schema: { response: { 200: meSchema } } },
    async (request) => ({ user: request.ctx.user, householdId: request.ctx.householdId }),
  );

  app.patch(
    '/api/v1/me',
    {
      preHandler: app.authenticate,
      schema: { body: updateProfileSchema, response: { 200: meSchema } },
    },
    async (request) => {
      await db
        .update(user)
        .set({ name: request.body.name })
        .where(eq(user.id, request.ctx.user.id));
      request.changedHousehold = request.ctx.householdId;
      return {
        user: { ...request.ctx.user, name: request.body.name },
        householdId: request.ctx.householdId,
      };
    },
  );

  app.get(
    '/api/v1/household',
    { preHandler: app.authenticate, schema: { response: { 200: householdSchema } } },
    async (request) => loadHousehold(db, requireHousehold(request).householdId),
  );

  app.post(
    '/api/v1/household',
    {
      preHandler: app.authenticate,
      schema: { body: createHouseholdSchema, response: { 201: householdSchema } },
    },
    async (request, reply) => {
      if (request.ctx.householdId) throw conflict('Ya vives en un piso', 'already_member');
      const userId = request.ctx.user.id;
      const householdId = newId();
      const joinCode = await uniqueJoinCode(db);
      const month = currentMonth();
      const sections = request.body.withExamples ? SEED_SECTIONS : BASIC_SECTIONS;

      await db.transaction(async (tx) => {
        await tx
          .insert(household)
          .values({ id: householdId, name: request.body.name, joinCode, createdBy: userId });
        await tx.insert(member).values({ householdId, userId, role: 'owner' });
        const sectionIds = new Map<string, string>();
        for (const [position, seed] of sections.entries()) {
          const id = newId();
          sectionIds.set(seed.key, id);
          await tx.insert(section).values({
            id,
            householdId,
            name: seed.name,
            icon: seed.icon,
            color: seed.color,
            kind: seed.kind,
            position,
          });
          if (seed.items.length > 0) {
            await tx.insert(item).values(
              seed.items.map((name) => ({
                id: newId(),
                householdId,
                sectionId: id,
                name,
                updatedBy: userId,
              })),
            );
          }
        }
        if (request.body.withExamples) {
          await tx.insert(bill).values(
            SEED_BILLS.map((seed) => ({
              id: newId(),
              householdId,
              sectionId: sectionIds.get('facturas') ?? null,
              name: seed.name,
              icon: seed.icon,
              everyMonths: seed.everyMonths,
              startMonth: month,
            })),
          );
        }
      });

      return reply.status(201).send(await loadHousehold(db, householdId));
    },
  );

  app.post(
    '/api/v1/household/join',
    {
      preHandler: app.authenticate,
      // Freno a quien intente adivinar codigos.
      config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
      schema: { body: joinHouseholdSchema, response: { 200: householdSchema } },
    },
    async (request) => {
      if (request.ctx.householdId) throw conflict('Ya vives en un piso', 'already_member');
      const [target] = await db
        .select({ id: household.id })
        .from(household)
        .where(eq(household.joinCode, request.body.code))
        .limit(1);
      if (!target)
        throw new AppError(404, 'invalid_code', 'Ese código no corresponde a ningún piso');

      const [active] = await db
        .select({ total: count() })
        .from(member)
        .where(and(eq(member.householdId, target.id), isNull(member.leftAt)));
      if ((active?.total ?? 0) >= MAX_MEMBERS) {
        throw conflict(`El piso ya tiene ${MAX_MEMBERS} personas`, 'household_full');
      }

      const userId = request.ctx.user.id;
      const [previous] = await db
        .select({ userId: member.userId })
        .from(member)
        .where(and(eq(member.householdId, target.id), eq(member.userId, userId)))
        .limit(1);
      if (previous) {
        // Vuelve alguien que ya vivio aqui: recupera su historial.
        await db
          .update(member)
          .set({ leftAt: null, role: 'member', joinedAt: new Date() })
          .where(and(eq(member.householdId, target.id), eq(member.userId, userId)));
      } else {
        await db.insert(member).values({ householdId: target.id, userId, role: 'member' });
      }
      request.changedHousehold = target.id;
      return loadHousehold(db, target.id);
    },
  );

  app.patch(
    '/api/v1/household',
    {
      preHandler: app.authenticate,
      schema: { body: updateHouseholdSchema, response: { 200: householdSchema } },
    },
    async (request) => {
      const { householdId } = requireHousehold(request);
      await db
        .update(household)
        .set({ name: request.body.name })
        .where(eq(household.id, householdId));
      return loadHousehold(db, householdId);
    },
  );

  app.post(
    '/api/v1/household/code',
    { preHandler: app.authenticate, schema: { response: { 200: householdSchema } } },
    async (request) => {
      const { householdId } = requireHousehold(request);
      if (request.ctx.role !== 'owner')
        throw forbidden('Solo quien creó el piso puede cambiar el código');
      await db
        .update(household)
        .set({ joinCode: await uniqueJoinCode(db) })
        .where(eq(household.id, householdId));
      return loadHousehold(db, householdId);
    },
  );

  app.post(
    '/api/v1/household/leave',
    { preHandler: app.authenticate, schema: { response: { 200: okResponseSchema } } },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      await db.transaction(async (tx) => {
        await tx
          .update(member)
          .set({ leftAt: new Date() })
          .where(and(eq(member.householdId, householdId), eq(member.userId, userId)));
        if (request.ctx.role === 'owner') {
          // El piso no se queda sin responsable: pasa a quien lleva mas tiempo.
          const [next] = await tx
            .select({ userId: member.userId })
            .from(member)
            .where(
              and(
                eq(member.householdId, householdId),
                isNull(member.leftAt),
                ne(member.userId, userId),
              ),
            )
            .orderBy(asc(member.joinedAt))
            .limit(1);
          await tx
            .update(member)
            .set({ role: 'member' })
            .where(and(eq(member.householdId, householdId), eq(member.userId, userId)));
          if (next) {
            await tx
              .update(member)
              .set({ role: 'owner' })
              .where(and(eq(member.householdId, householdId), eq(member.userId, next.userId)));
          }
        }
      });
      events.disconnect(householdId, userId);
      return { ok: true as const };
    },
  );

  app.delete(
    '/api/v1/household/members/:userId',
    {
      preHandler: app.authenticate,
      schema: { params: z.object({ userId: idSchema }), response: { 200: householdSchema } },
    },
    async (request) => {
      const { householdId, userId } = requireHousehold(request);
      if (request.ctx.role !== 'owner')
        throw forbidden('Solo quien creó el piso puede quitar a alguien');
      if (request.params.userId === userId) {
        throw conflict('Para irte del piso usa «Salir del piso»', 'cannot_remove_self');
      }
      const updated = await db
        .update(member)
        .set({ leftAt: new Date() })
        .where(
          and(
            eq(member.householdId, householdId),
            eq(member.userId, request.params.userId),
            isNull(member.leftAt),
          ),
        )
        .returning({ userId: member.userId });
      if (updated.length === 0) throw notFound('Miembro');
      events.disconnect(householdId, request.params.userId);
      return loadHousehold(db, householdId);
    },
  );
};
