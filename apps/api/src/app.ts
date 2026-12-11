import compress from '@fastify/compress';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { createAuth } from './auth';
import type { Database } from './db/client';
import type { Env } from './env';
import { EventHub } from './lib/events';
import { eventRoutes, registerChangeEvents } from './modules/events';
import { expenseRoutes } from './modules/expenses';
import { householdRoutes } from './modules/household';
import { inventoryRoutes } from './modules/inventory';
import { systemRoutes } from './modules/system';
import {
  decorateAuthentication,
  findWebDist,
  registerAuthRoutes,
  registerErrorHandling,
  registerNotFound,
  registerOriginCheck,
  registerWebApp,
} from './plugins';
import type { AppDeps } from './types';

interface BuildAppOptions {
  database: Database;
  env: Env;
  logger?: FastifyServerOptions['logger'];
}

export async function buildApp({ database, env, logger = false }: BuildAppOptions) {
  // Un numero N = «hay N proxies delante»: la IP del cliente es la que añadio el ultimo de ellos
  // (la de mas a la derecha de X-Forwarded-For), que quien llame no puede falsificar. Se pasa como
  // funcion porque el numero a secas, en esta version de Fastify, devuelve siempre la IP del socket.
  const hops = env.trustProxy;
  const trustProxy =
    typeof hops === 'number' ? (_address: string, hop: number) => hop < hops : hops;
  const app = Fastify({ logger, trustProxy }).withTypeProvider<ZodTypeProvider>();
  const deps: AppDeps = {
    database,
    env,
    auth: createAuth(database, env),
    events: new EventHub(),
  };

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        // React usa atributos style en linea (barras de color, anchos calculados).
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
  });

  // Texto comprimido (br/gzip). El canal de eventos se salta la compresion (respuesta propia).
  await app.register(compress, { threshold: 1024, encodings: ['br', 'gzip'] });

  if (env.rateLimit) {
    // Freno general por IP; las rutas sensibles (unirse a un piso, auth) tienen el suyo.
    await app.register(rateLimit, { max: 600, timeWindow: '1 minute' });
  }

  registerErrorHandling(app);
  registerOriginCheck(app, deps);
  decorateAuthentication(app, deps);
  registerAuthRoutes(app, deps);
  registerChangeEvents(app, deps);

  await app.register(systemRoutes);
  await app.register(eventRoutes);
  await app.register(householdRoutes);
  await app.register(inventoryRoutes);
  await app.register(expenseRoutes);

  const webDist = findWebDist(deps);
  if (webDist) await registerWebApp(app, webDist);
  registerNotFound(app, webDist !== null);

  return app as FastifyInstance & { withTypeProvider: typeof app.withTypeProvider };
}

export type App = Awaited<ReturnType<typeof buildApp>>;
