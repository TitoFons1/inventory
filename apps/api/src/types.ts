import type { Auth } from './auth';
import type { Database } from './db/client';
import type { Env } from './env';
import type { RequestContext } from './lib/context';
import type { EventHub } from './lib/events';

export interface AppDeps {
  database: Database;
  env: Env;
  auth: Auth;
  events: EventHub;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: AppDeps;
    /** preHandler: exige sesion y rellena `request.ctx` con el usuario y su piso. */
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    ctx: RequestContext;
    /** Piso cuyos datos ha cambiado la peticion (si no es el de `ctx`, p. ej. al unirse). */
    changedHousehold: string | null;
  }
}
