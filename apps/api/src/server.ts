import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { buildApp } from './app';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { loadEnv } from './env';
import { scheduleBackups } from './lib/backup';
import { purgeDeleted } from './lib/purge';

const env = loadEnv();

// Con una URL file:./ruta/archivo.db nos aseguramos de que la carpeta exista.
if (env.databaseUrl.startsWith('file:') && !env.databaseUrl.includes(':memory:')) {
  mkdirSync(dirname(env.databaseUrl.slice('file:'.length)), { recursive: true });
}

const database = createDb(env.databaseUrl, env.databaseAuthToken);
await runMigrations(database);

// En desarrollo, log legible; en produccion, JSON (una linea por evento) para el agregador de logs.
const logger =
  env.nodeEnv === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
        },
      }
    : true;

const app = await buildApp({ database, env, logger });
if (env.trustProxy === true && env.nodeEnv === 'production') {
  app.log.warn(
    'TRUST_PROXY=true confia en cualquier X-Forwarded-For: quien llegue al servidor puede falsificar su IP y esquivar los limites de intentos. Usa el numero de proxies (p. ej. TRUST_PROXY=1) o una lista de CIDR.',
  );
}

// Lo borrado se puede deshacer durante 30 dias; despues se elimina de verdad.
const purge = async () => {
  try {
    const removed = await purgeDeleted(database.db);
    if (removed > 0) app.log.info({ removed }, 'Borrados caducados eliminados');
  } catch (error) {
    app.log.error({ err: error }, 'No se pudieron eliminar los borrados caducados');
  }
};
void purge();
const purgeTimer = setInterval(() => void purge(), 6 * 60 * 60 * 1000);
purgeTimer.unref();

// Copias de la base de datos (solo SQLite local; en Turso las gestiona el proveedor).
if (env.backupDir) {
  if (env.databaseUrl.startsWith('file:')) {
    scheduleBackups(database.client, {
      dir: env.backupDir,
      keep: env.backupKeep,
      intervalHours: env.backupIntervalHours,
      log: {
        info: (message) => app.log.info(message),
        error: (error, message) => app.log.error({ err: error }, message),
      },
    });
  } else {
    app.log.warn('BACKUP_DIR se ignora: la base de datos no es un archivo SQLite local');
  }
}

let closing = false;
const close = async (signal: string) => {
  if (closing) return;
  closing = true;
  app.log.info(`${signal} recibido, cerrando`);
  try {
    await app.close();
    database.client.close();
    process.exit(0);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};
process.on('SIGINT', () => void close('SIGINT'));
process.on('SIGTERM', () => void close('SIGTERM'));

try {
  await app.listen({ port: env.port, host: env.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
