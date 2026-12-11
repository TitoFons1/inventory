import { and, isNotNull, lt } from 'drizzle-orm';
import type { Db } from '../db/client';
import { bill, expense, item, section } from '../db/schema';

export const PURGE_AFTER_DAYS = 30;

/**
 * Elimina de verdad lo borrado hace mas de 30 dias. Los repartos de un gasto se van con el
 * (cascada); los gastos de una seccion o factura eliminada se quedan sin ella (set null).
 */
export async function purgeDeleted(db: Db, now: Date = new Date()): Promise<number> {
  const limit = new Date(now.getTime() - PURGE_AFTER_DAYS * 24 * 60 * 60 * 1000);
  let removed = 0;
  for (const table of [expense, item, bill, section]) {
    const rows = await db
      .delete(table)
      .where(and(isNotNull(table.deletedAt), lt(table.deletedAt, limit)))
      .returning({ id: table.id });
    removed += rows.length;
  }
  return removed;
}
