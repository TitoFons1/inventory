import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { Db } from '../db/client';
import { member } from '../db/schema';
import { AppError } from './errors';

export interface RequestContext {
  user: { id: string; name: string; email: string };
  /** Piso activo, o null si aun no se ha creado ni unido a ninguno. */
  householdId: string | null;
  role: 'owner' | 'member' | null;
}

export async function resolveContext(
  db: Db,
  user: RequestContext['user'],
): Promise<RequestContext> {
  const [membership] = await db
    .select({ householdId: member.householdId, role: member.role })
    .from(member)
    .where(and(eq(member.userId, user.id), isNull(member.leftAt)))
    .limit(1);
  return {
    user,
    householdId: membership?.householdId ?? null,
    role: membership?.role ?? null,
  };
}

/** Piso de quien llama; sin piso, 409 `no_household` (la web muestra la bienvenida). */
export function requireHousehold(request: FastifyRequest): { householdId: string; userId: string } {
  const { householdId, user } = request.ctx;
  if (!householdId) {
    throw new AppError(409, 'no_household', 'Primero crea un piso o únete a uno');
  }
  return { householdId, userId: user.id };
}
