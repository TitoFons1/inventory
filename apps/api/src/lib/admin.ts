import { randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Auth } from '../auth';
import type { Db } from '../db/client';
import { account, session, user } from '../db/schema';

/** Contraseña aleatoria legible (sin simbolos ambiguos) para cuando no se elige una. */
export function generatePassword(length = 16): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(randomBytes(length), (byte) => alphabet[byte % alphabet.length]).join('');
}

/**
 * Restablece la contraseña de una cuenta (no hay recuperacion por correo en el MVP) y cierra
 * todas sus sesiones. Misma funcion de hash (scrypt) que usa el registro.
 */
export async function resetPassword(
  db: Db,
  auth: Auth,
  email: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres');
  const [found] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email.trim().toLowerCase()))
    .limit(1);
  if (!found) throw new Error(`No existe ninguna cuenta con el correo ${email}`);

  const context = await auth.$context;
  const hash = await context.password.hash(newPassword);
  const updated = await db
    .update(account)
    .set({ password: hash })
    .where(and(eq(account.userId, found.id), eq(account.providerId, 'credential')))
    .returning({ id: account.id });
  if (updated.length === 0) throw new Error('La cuenta no usa contraseña');
  await db.delete(session).where(eq(session.userId, found.id));
}
