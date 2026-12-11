import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Client } from '@libsql/client';

const BACKUP_NAME = /^piso-\d{8}-\d{6}\.db$/;

export interface BackupOptions {
  dir: string;
  /** Cuantas copias se conservan; las mas antiguas se borran. */
  keep: number;
  now?: Date;
}

const stamp = (date: Date) =>
  date.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

/** Copias existentes, de la mas nueva a la mas antigua. Ignora cualquier otro fichero de la carpeta. */
export function listBackups(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((name) => BACKUP_NAME.test(name))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Copia la base de datos con `VACUUM INTO`: es consistente aunque haya escrituras en curso
 * (a diferencia de copiar el fichero a mano, que con WAL puede dar una copia rota).
 * Se escribe a un fichero temporal y se renombra, asi nunca queda una copia a medias.
 */
export async function backupDatabase(client: Client, options: BackupOptions): Promise<string> {
  const { dir, keep, now = new Date() } = options;
  mkdirSync(dir, { recursive: true });
  const target = join(dir, `piso-${stamp(now)}.db`);
  const partial = `${target}.tmp`;
  rmSync(partial, { force: true });
  await client.execute({ sql: 'VACUUM INTO ?', args: [partial] });
  renameSync(partial, target);

  for (const old of listBackups(dir).slice(Math.max(keep, 1))) {
    rmSync(join(dir, old), { force: true });
  }
  return target;
}

/** Edad (ms) de la copia mas reciente, o `Infinity` si no hay ninguna. */
export function newestBackupAge(dir: string, now: Date = new Date()): number {
  const [newest] = listBackups(dir);
  if (!newest) return Infinity;
  return now.getTime() - statSync(join(dir, newest)).mtimeMs;
}

interface ScheduleOptions extends Omit<BackupOptions, 'now'> {
  intervalHours: number;
  log: { info: (message: string) => void; error: (error: unknown, message: string) => void };
}

/**
 * Hace una copia al arrancar si la ultima es mas vieja que el intervalo (un reinicio no genera
 * una copia nueva cada vez) y despues cada `intervalHours`. El temporizador no impide cerrar.
 */
export function scheduleBackups(client: Client, options: ScheduleOptions): () => void {
  const { intervalHours, log, ...backup } = options;
  const intervalMs = intervalHours * 3_600_000;

  const run = async () => {
    try {
      const file = await backupDatabase(client, backup);
      log.info(`Copia de seguridad creada: ${file}`);
    } catch (error) {
      log.error(error, 'No se pudo crear la copia de seguridad');
    }
  };

  if (newestBackupAge(backup.dir) >= intervalMs) void run();
  const timer = setInterval(() => void run(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
