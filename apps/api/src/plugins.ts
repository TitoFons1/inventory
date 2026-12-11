import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod';
import { AppError, unauthorized } from './lib/errors';
import { resolveContext } from './lib/context';
import type { AppDeps } from './types';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Traduce cualquier error a `{ statusCode, error, message }` sin filtrar detalles internos. */
export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        statusCode: error.statusCode,
        error: error.code,
        message: error.message,
        ...error.extra,
      });
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
      const issues = error.validation.map((issue) => ({
        path: issue.instancePath.replace(/^\//, '').replace(/\//g, '.'),
        message: issue.message ?? 'Valor no válido',
      }));
      return reply.status(400).send({
        statusCode: 400,
        error: 'validation_error',
        message: issues[0]?.message ?? 'Datos no válidos',
        issues,
      });
    }

    if (isResponseSerializationError(error)) {
      request.log.error({ err: error }, 'La respuesta no cumple su esquema');
      return reply
        .status(500)
        .send({ statusCode: 500, error: 'internal_error', message: 'Error interno' });
    }

    const status = (error as { statusCode?: number }).statusCode;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      const message = (error as Error).message;
      return reply.status(status).send({ statusCode: status, error: 'request_error', message });
    }

    request.log.error({ err: error }, 'Error no controlado');
    return reply
      .status(500)
      .send({ statusCode: 500, error: 'internal_error', message: 'Error interno' });
  });
}

/**
 * Defensa en profundidad contra CSRF (ademas de SameSite=Lax): una peticion que modifica
 * datos y trae `Origin` solo se acepta si viene de la propia web o de un origen de confianza.
 */
export function registerOriginCheck(app: FastifyInstance, deps: AppDeps) {
  const allowed = new Set([deps.env.baseUrl, ...deps.env.trustedOrigins]);

  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) return;
    const origin = request.headers.origin;
    if (!origin) return; // clientes que no son navegadores (curl, tests, scripts)
    if (allowed.has(origin)) return;
    // Mismo host que la peticion (despliegue de un solo servicio, o proxy de desarrollo).
    try {
      if (new URL(origin).host === request.headers.host) return;
    } catch {
      /* origen mal formado: se rechaza abajo */
    }
    throw new AppError(403, 'forbidden_origin', 'Origen no autorizado');
  });
}

export function decorateAuthentication(app: FastifyInstance, deps: AppDeps) {
  app.decorate('deps', deps);
  app.decorateRequest('ctx', undefined as never);
  app.decorateRequest('changedHousehold', null);

  app.decorate('authenticate', async function authenticate(request: FastifyRequest) {
    const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    if (!session) throw unauthorized();
    const { id, name, email } = session.user;
    request.ctx = await resolveContext(deps.database.db, { id, name, email });
  });
}

/**
 * Better Auth atiende /api/v1/auth/*. Se reenvia el cuerpo tal cual (sin que Fastify lo
 * interprete) y se conserva la lista completa de cabeceras Set-Cookie.
 */
export function registerAuthRoutes(app: FastifyInstance, deps: AppDeps) {
  app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'string' }, (_request, body, done) =>
      done(null, body),
    );

    scope.route({
      method: ['GET', 'POST'],
      url: '/api/v1/auth/*',
      handler: async (request, reply) => {
        const url = new URL(
          request.url,
          `${request.protocol}://${request.headers.host ?? 'localhost'}`,
        );
        const headers = fromNodeHeaders(request.headers);
        headers.delete('content-length');
        headers.delete('transfer-encoding');
        headers.set('x-client-ip', request.ip);

        const body =
          typeof request.body === 'string' && request.body !== '' ? request.body : undefined;
        const response = await deps.auth.handler(
          new Request(url, {
            method: request.method,
            headers,
            ...(request.method === 'GET' || body === undefined ? {} : { body }),
          }),
        );

        reply.status(response.status);
        response.headers.forEach((value, key) => {
          const name = key.toLowerCase();
          if (name === 'set-cookie' || name === 'content-length' || name === 'transfer-encoding')
            return;
          reply.header(key, value);
        });
        const cookies = response.headers.getSetCookie();
        if (cookies.length > 0) reply.header('set-cookie', cookies);

        return reply.send(response.body ? Buffer.from(await response.arrayBuffer()) : null);
      },
    });
  });
}

/** Carpeta del build de la web, si hay que servirla desde la API. */
export function findWebDist(deps: AppDeps): string | null {
  if (deps.env.webDist) {
    const explicit = resolve(deps.env.webDist);
    return existsSync(join(explicit, 'index.html')) ? explicit : null;
  }
  if (deps.env.nodeEnv !== 'production') return null;
  let dir = import.meta.dirname;
  for (let depth = 0; depth < 6; depth++) {
    const candidate = join(dir, 'web', 'dist');
    if (existsSync(join(candidate, 'index.html'))) return candidate;
    const sibling = join(dir, '..', 'web', 'dist');
    if (existsSync(join(sibling, 'index.html'))) return resolve(sibling);
    dir = dirname(dir);
  }
  return null;
}

/** Sirve la web (SPA) desde la propia API: mismo origen = cookies y CORS sin dolor. */
export async function registerWebApp(app: FastifyInstance, root: string) {
  await app.register(fastifyStatic, {
    root,
    wildcard: false,
    setHeaders(reply, path) {
      if (path.includes('/assets/')) {
        reply.header('cache-control', 'public, max-age=31536000, immutable');
      } else {
        // index.html, sw.js, manifest: siempre revalidar para recibir las versiones nuevas.
        reply.header('cache-control', 'no-cache');
      }
    },
  });
}

/**
 * Un unico manejador de "no encontrado" (Fastify solo admite uno): si se sirve la web, cualquier
 * GET que no sea de la API devuelve index.html para que funcione el router del cliente;
 * lo demas es un 404 en JSON.
 */
export function registerNotFound(app: FastifyInstance, serveSpa: boolean) {
  app.setNotFoundHandler((request, reply) => {
    if (serveSpa && request.method === 'GET' && !request.url.startsWith('/api/')) {
      return reply.header('cache-control', 'no-cache').sendFile('index.html');
    }
    return reply
      .status(404)
      .send({ statusCode: 404, error: 'not_found', message: 'Ruta no encontrada' });
  });
}
