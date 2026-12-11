import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { requireHousehold } from '../lib/context';
import type { AppDeps } from '../types';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CLIENT_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Pestaña que hizo el cambio (cabecera `x-client-id`): asi no se refresca a si misma. */
function clientIdOf(header: string | string[] | undefined): string | null {
  return typeof header === 'string' && CLIENT_ID.test(header) ? header : null;
}

/**
 * Se registra en la raiz (no dentro de un plugin, que encapsularia los hooks): cualquier peticion
 * que modifica datos y sale bien avisa a su piso. Un unico punto en vez de repetirlo en cada
 * ruta: una ruta nueva no puede «olvidarse» de avisar.
 */
export function registerChangeEvents(app: FastifyInstance, { events }: AppDeps) {
  app.addHook('onResponse', async (request, reply) => {
    if (SAFE_METHODS.has(request.method) || reply.statusCode >= 400) return;
    const householdId = request.changedHousehold ?? request.ctx?.householdId;
    if (householdId) events.publish(householdId, clientIdOf(request.headers['x-client-id']));
  });

  const heartbeat = setInterval(() => events.ping(), 25_000);
  heartbeat.unref();
  // Antes de cerrar el servidor: una conexion SSE abierta impediria que `close()` terminase.
  app.addHook('preClose', async () => {
    clearInterval(heartbeat);
    events.closeAll();
  });
}

export const eventRoutes: FastifyPluginAsyncZod = async (app) => {
  const { events } = app.deps;

  app.get('/api/v1/events', { preHandler: app.authenticate }, async (request, reply) => {
    const { householdId, userId } = requireHousehold(request);
    // Se toma el control de la respuesta: un flujo que no termina, sin compresion ni buffer.
    reply.hijack();
    const response = reply.raw;
    const accepted = events.add({ householdId, userId, response });
    if (!accepted) {
      response.writeHead(429, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          statusCode: 429,
          error: 'too_many_connections',
          message: 'Demasiadas conexiones abiertas',
        }),
      );
      return;
    }
    response.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      // nginx y algunos proxies guardan la respuesta entera si no se les pide lo contrario.
      'x-accel-buffering': 'no',
    });
    // Si se corta, el navegador reintenta a los 5 s.
    response.write('retry: 5000\n\nevent: ready\ndata: {}\n\n');
  });
};
