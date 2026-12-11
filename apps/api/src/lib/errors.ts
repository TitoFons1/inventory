/** Error esperado de la aplicacion: se traduce a una respuesta HTTP limpia. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const unauthorized = (message = 'Inicia sesión para continuar') =>
  new AppError(401, 'unauthorized', message);
export const forbidden = (message = 'No tienes permiso para hacer esto') =>
  new AppError(403, 'forbidden', message);
export const notFound = (what = 'Recurso') =>
  new AppError(404, 'not_found', `${what} no encontrado`);
export const badRequest = (message: string, code = 'bad_request') =>
  new AppError(400, code, message);
export const conflict = (message: string, code = 'conflict', extra: Record<string, unknown> = {}) =>
  new AppError(409, code, message, extra);
export const tooManyRequests = (message = 'Demasiados intentos. Espera un momento.') =>
  new AppError(429, 'too_many_requests', message);
