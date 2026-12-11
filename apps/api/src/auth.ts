import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Database } from './db/client';
import * as schema from './db/schema';
import type { Env } from './env';

const DAY = 60 * 60 * 24;

/**
 * Autenticacion con Better Auth: email + contraseña (scrypt), sesion en cookie httpOnly.
 * Monta sus rutas en /api/v1/auth/* (ver `registerAuthRoutes`).
 */
export function createAuth(database: Database, env: Env) {
  return betterAuth({
    baseURL: env.baseUrl,
    basePath: '/api/v1/auth',
    secret: env.secret,
    trustedOrigins: [env.baseUrl, ...env.trustedOrigins],
    database: drizzleAdapter(database.db, {
      provider: 'sqlite',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !env.allowSignup,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    // Sesion larga: es una app de casa que se abre desde el movil en el super.
    session: { expiresIn: 60 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: env.rateLimit,
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 8 },
        '/sign-up/email': { window: 60 * 60, max: 10 },
      },
    },
    advanced: {
      useSecureCookies: env.baseUrl.startsWith('https://'),
      // La IP la fija nuestra pasarela (request.ip respeta TRUST_PROXY); no se fia del cliente.
      ipAddress: { ipAddressHeaders: ['x-client-ip'] },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
