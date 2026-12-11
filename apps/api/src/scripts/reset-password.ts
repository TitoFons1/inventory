// Desarrollo:  npm run user:reset-password -- correo@ejemplo.com [nueva-contraseña]
// Contenedor:  docker compose exec piso node dist/reset-password.js correo@ejemplo.com
// Sin contraseña, genera una aleatoria y la muestra. Cierra las sesiones abiertas de esa cuenta.
import { createAuth } from '../auth';
import { createDb } from '../db/client';
import { runMigrations } from '../db/migrate';
import { loadEnv } from '../env';
import { generatePassword, resetPassword } from '../lib/admin';

const [email, chosen] = process.argv.slice(2);
if (!email) {
  console.error('Uso: reset-password <correo> [nueva-contraseña]');
  process.exit(1);
}

const env = loadEnv();
const database = createDb(env.databaseUrl, env.databaseAuthToken);
try {
  await runMigrations(database);
  const password = chosen ?? generatePassword();
  await resetPassword(database.db, createAuth(database, env), email, password);
  console.log(
    `Contraseña de ${email} restablecida.${chosen ? '' : `\nNueva contraseña: ${password}`}`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  database.client.close();
}
