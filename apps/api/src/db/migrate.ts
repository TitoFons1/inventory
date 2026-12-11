import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import type { Database } from './client';

/** Busca `drizzle/` subiendo desde este archivo: sirve en src/ (tsx) y en dist/ (tsup). */
function findMigrationsFolder(): string {
  let dir = import.meta.dirname;
  for (let depth = 0; depth < 6; depth++) {
    const candidate = join(dir, 'drizzle');
    if (existsSync(join(candidate, 'meta', '_journal.json'))) return candidate;
    dir = dirname(dir);
  }
  throw new Error('No se encuentra la carpeta de migraciones (apps/api/drizzle).');
}

/** Aplica las migraciones pendientes. Es idempotente: se puede llamar en cada arranque. */
export async function runMigrations(database: Database): Promise<void> {
  await migrate(database.db, { migrationsFolder: findMigrationsFolder() });
}
