import type { ZodType } from 'zod';
import { es } from '../i18n/es';
import { CLIENT_ID } from './clientId';

/** Error de la API: `status` HTTP, `code` (p. ej. `version_conflict`) y el cuerpo por si trae mas datos. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** `fetch` rechaza con TypeError cuando no hay red. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/** Mensaje para el usuario a partir de cualquier error. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (isNetworkError(error)) return es.common.errors.offline;
  return es.common.errors.generic;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(
  method: Method,
  path: string,
  schema: ZodType<T> | null,
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'x-client-id': CLIENT_ID,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const payload = (json ?? {}) as { message?: string; error?: string };
    throw new ApiError(
      payload.message ?? `${method} ${path} -> ${response.status}`,
      response.status,
      payload.error,
      json,
    );
  }
  return schema ? schema.parse(json) : (json as T);
}

export const api = {
  get: <T>(path: string, schema: ZodType<T>) => request('GET', path, schema),
  post: <T>(path: string, schema: ZodType<T> | null, body: unknown = {}) =>
    request('POST', path, schema, body),
  put: <T>(path: string, schema: ZodType<T> | null, body: unknown = {}) =>
    request('PUT', path, schema, body),
  patch: <T>(path: string, schema: ZodType<T> | null, body: unknown = {}) =>
    request('PATCH', path, schema, body),
  delete: <T>(path: string, schema: ZodType<T> | null, body?: unknown) =>
    request('DELETE', path, schema, body),
};
