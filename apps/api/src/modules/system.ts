import { appConfigSchema, healthResponseSchema } from '@piso/shared';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

export const systemRoutes: FastifyPluginAsyncZod = async (app) => {
  const { database, env } = app.deps;

  // Publico. Responde 200 aunque la BD falle (`db: 'down'`) para que la web pueda explicarlo;
  // un monitor externo debe mirar el campo `db` del cuerpo.
  app.get('/api/v1/health', { schema: { response: { 200: healthResponseSchema } } }, async () => {
    let db: 'up' | 'down' = 'up';
    try {
      await database.client.execute('select 1');
    } catch (error) {
      app.log.error({ err: error }, 'La base de datos no responde');
      db = 'down';
    }
    return { status: 'ok' as const, db, time: new Date().toISOString() };
  });

  // Publico: la pantalla de acceso necesita saber si se puede crear cuenta.
  app.get('/api/v1/config', { schema: { response: { 200: appConfigSchema } } }, async () => ({
    allowSignup: env.allowSignup,
  }));
};
