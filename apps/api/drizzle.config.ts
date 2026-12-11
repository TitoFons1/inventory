import { defineConfig } from 'drizzle-kit';

const url = process.env.DATABASE_URL ?? 'file:./data/dev.db';
const isRemote = url.startsWith('libsql://') || url.startsWith('https://');

// Las migraciones se generan con `npm run db:generate` y se aplican solas al arrancar la API
// (src/db/migrate.ts). Para Turso, drizzle-kit necesita el dialecto `turso` y el token.
export default defineConfig(
  isRemote
    ? {
        dialect: 'turso',
        schema: './src/db/schema.ts',
        out: './drizzle',
        dbCredentials: { url, authToken: process.env.DATABASE_AUTH_TOKEN ?? '' },
      }
    : {
        dialect: 'sqlite',
        schema: './src/db/schema.ts',
        out: './drizzle',
        dbCredentials: { url },
      },
);
