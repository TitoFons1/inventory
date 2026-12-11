import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client';
import { loadEnv } from '../env';
import { createTestApp } from '../test/helpers';
import { backupDatabase, listBackups, newestBackupAge } from './backup';

describe('copias de seguridad', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  let dir: string;
  beforeAll(async () => {
    ctx = await createTestApp();
    dir = mkdtempSync(join(tmpdir(), 'piso-backup-'));
    const ana = ctx.client();
    await ana.signUp('Ana', 'ana@example.com');
    await ana.json(await ana.post('/api/v1/household', { name: 'Piso Delicias' }), 201);
  });
  afterAll(async () => {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('la copia es una base de datos completa y consistente que se puede abrir', async () => {
    const file = await backupDatabase(ctx.database.client, {
      dir,
      keep: 5,
      now: new Date('2026-10-10T03:00:00Z'),
    });
    expect(file).toBe(join(dir, 'piso-20261010-030000.db'));

    const copy = createDb(`file:${file}`);
    try {
      const households = await copy.client.execute('select name from household');
      expect(households.rows.map((row) => row.name)).toEqual(['Piso Delicias']);
      const users = await copy.client.execute('select email from user');
      expect(users.rows.map((row) => row.email)).toEqual(['ana@example.com']);
    } finally {
      copy.client.close();
    }
  });

  it('no deja ficheros temporales y conserva solo las ultimas N copias', async () => {
    const folder = join(dir, 'retencion');
    mkdirSync(folder);
    writeFileSync(join(folder, 'notas-mias.txt'), 'no tocar');
    for (let day = 1; day <= 5; day++) {
      await backupDatabase(ctx.database.client, {
        dir: folder,
        keep: 3,
        now: new Date(`2026-10-0${day}T03:00:00Z`),
      });
    }
    expect(listBackups(folder)).toEqual([
      'piso-20261005-030000.db',
      'piso-20261004-030000.db',
      'piso-20261003-030000.db',
    ]);
    expect(readdirSync(folder).sort()).toEqual([...listBackups(folder), 'notas-mias.txt'].sort());
  });

  it('calcula la edad de la ultima copia (y Infinity si no hay)', async () => {
    const folder = join(dir, 'edad');
    expect(newestBackupAge(folder)).toBe(Infinity);
    const file = await backupDatabase(ctx.database.client, {
      dir: folder,
      keep: 3,
      now: new Date('2026-10-01T03:00:00Z'),
    });
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(file, hourAgo, hourAgo);
    expect(newestBackupAge(folder)).toBeGreaterThan(3_500_000);
    expect(newestBackupAge(folder)).toBeLessThan(3_700_000);
  });

  it('dos copias en el mismo segundo se reemplazan sin dejar restos ni romper la retencion', async () => {
    const folder = join(dir, 'mismo-segundo');
    const now = new Date('2026-10-01T03:00:00Z');
    const first = await backupDatabase(ctx.database.client, { dir: folder, keep: 3, now });
    const second = await backupDatabase(ctx.database.client, { dir: folder, keep: 3, now });
    expect(second).toBe(first);
    expect(readdirSync(folder)).toEqual(['piso-20261001-030000.db']);
  });

  it('las variables de entorno tienen valores por defecto razonables', () => {
    expect(loadEnv({ NODE_ENV: 'test' })).toMatchObject({
      backupDir: undefined,
      backupKeep: 14,
      backupIntervalHours: 24,
    });
    expect(
      loadEnv({
        NODE_ENV: 'test',
        BACKUP_DIR: '/data/backups',
        BACKUP_KEEP: '30',
        BACKUP_INTERVAL_HOURS: '6',
      }),
    ).toMatchObject({
      backupDir: '/data/backups',
      backupKeep: 30,
      backupIntervalHours: 6,
    });
    expect(() => loadEnv({ NODE_ENV: 'test', BACKUP_KEEP: '0' })).toThrow();
  });
});
