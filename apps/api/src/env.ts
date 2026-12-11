import { z } from 'zod';

const DEV_SECRET = 'solo-para-desarrollo-no-usar-en-produccion-0123456789';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  HOST: z.string().default('127.0.0.1'),
  DATABASE_URL: z.string().default('file:./data/dev.db'),
  DATABASE_AUTH_TOKEN: z.string().optional(),

  /** URL publica de la web (origen que ve el navegador). En desarrollo, la de Vite. */
  BASE_URL: z.string().url().default('http://localhost:5180'),
  /** Origenes extra autorizados a hacer peticiones que modifican datos (separados por comas). */
  TRUSTED_ORIGINS: z.string().default(''),
  /** Clave para firmar cookies y tokens. Obligatoria en produccion (>= 32 caracteres). */
  BETTER_AUTH_SECRET: z.string().optional(),
  /** Abre/cierra el registro. Por defecto cerrado en produccion (decision D7). */
  ALLOW_SIGNUP: z.stringbool().optional(),
  /**
   * Detras de un proxy: de donde sale la IP del cliente (limites de intentos). Un NUMERO de saltos
   * (1 = un proxy delante, p. ej. Cloudflare Tunnel o Tailscale Serve), o una lista de CIDR de
   * confianza. `true` confia en cualquier X-Forwarded-For y es falsificable.
   */
  TRUST_PROXY: z.string().default('false'),
  /** Limitador de peticiones. Se desactiva en los tests. */
  RATE_LIMIT: z.stringbool().optional(),
  /** Carpeta con el build de la web. Si existe, la API la sirve. */
  WEB_DIST: z.string().optional(),
  /** Si se define, la API copia la base de datos (solo SQLite local) a esta carpeta. */
  BACKUP_DIR: z.string().optional(),
  BACKUP_KEEP: z.coerce.number().int().min(1).max(365).default(14),
  BACKUP_INTERVAL_HOURS: z.coerce.number().min(1).max(168).default(24),
});

export interface Env {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: string;
  databaseUrl: string;
  databaseAuthToken: string | undefined;
  baseUrl: string;
  trustedOrigins: string[];
  secret: string;
  allowSignup: boolean;
  trustProxy: boolean | number | string[];
  rateLimit: boolean;
  webDist: string | undefined;
  backupDir: string | undefined;
  backupKeep: number;
  backupIntervalHours: number;
}

export function parseTrustProxy(value: string): boolean | number | string[] {
  const text = value.trim().toLowerCase();
  if (['', 'false', 'no', 'off'].includes(text)) return false;
  if (['true', 'yes', 'on'].includes(text)) return true;
  if (/^\d+$/.test(text)) return Number(text); // "0" = sin proxy; "1" = un salto
  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Variables de entorno invalidas:\n${z.prettifyError(parsed.error)}`);
  }
  const raw = parsed.data;
  const production = raw.NODE_ENV === 'production';

  if (production && (!raw.BETTER_AUTH_SECRET || raw.BETTER_AUTH_SECRET.length < 32)) {
    throw new Error(
      'Variables de entorno invalidas:\nBETTER_AUTH_SECRET es obligatoria en produccion (minimo 32 caracteres).',
    );
  }

  return {
    nodeEnv: raw.NODE_ENV,
    port: raw.PORT,
    host: raw.HOST,
    databaseUrl: raw.DATABASE_URL,
    databaseAuthToken: raw.DATABASE_AUTH_TOKEN || undefined,
    baseUrl: raw.BASE_URL.replace(/\/+$/, ''),
    trustedOrigins: [
      ...raw.TRUSTED_ORIGINS.split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      // En desarrollo la web se abre por localhost o por 127.0.0.1 indistintamente.
      ...(raw.NODE_ENV === 'development' ? ['http://localhost:5180', 'http://127.0.0.1:5180'] : []),
    ],
    secret: raw.BETTER_AUTH_SECRET || DEV_SECRET,
    allowSignup: raw.ALLOW_SIGNUP ?? !production,
    trustProxy: parseTrustProxy(raw.TRUST_PROXY),
    rateLimit: raw.RATE_LIMIT ?? raw.NODE_ENV !== 'test',
    webDist: raw.WEB_DIST || undefined,
    backupDir: raw.BACKUP_DIR || undefined,
    backupKeep: raw.BACKUP_KEEP,
    backupIntervalHours: raw.BACKUP_INTERVAL_HOURS,
  };
}
