// Esquema de la base de datos (SQLite/libSQL).
//
// - Las fechas "civiles" de los gastos son texto: YYYY-MM-DD; los meses, YYYY-MM.
// - Los instantes (creado, actualizado, borrado) son enteros en milisegundos (`Date` en TS).
// - Todo el contenido cuelga de `householdId` (el piso). El dinero, en centimos enteros.
// - Secciones, articulos, facturas y gastos se borran de forma logica (`deletedAt`) para deshacer.

import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });
const createdAt = () =>
  timestamp('created_at')
    .notNull()
    .$defaultFn(() => new Date());

// ── Autenticacion (Better Auth) ──────────────────────────────────────────────────────────────
// Los nombres de propiedad (`emailVerified`, `userId`…) son los que espera el adaptador.

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at')
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_idx').on(table.userId)],
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [index('account_user_idx').on(table.userId)],
);

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

// ── Piso ─────────────────────────────────────────────────────────────────────────────────────

export const household = sqliteTable('household', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** 8 caracteres sin guion (K7QM4XD9). */
  joinCode: text('join_code').notNull().unique(),
  currency: text('currency').notNull().default('EUR'),
  createdBy: text('created_by')
    .notNull()
    .references(() => user.id),
  /** Ultima vez que alguien pulso «Terminar la compra»: vacia el carro. */
  lastCheckoutAt: timestamp('last_checkout_at'),
  createdAt: createdAt(),
});

/** Quien vive (o vivio) en el piso. Al salir se rellena `leftAt`: sus gastos siguen contando. */
export const member = sqliteTable(
  'member',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'member'] }).notNull(),
    joinedAt: timestamp('joined_at')
      .notNull()
      .$defaultFn(() => new Date()),
    leftAt: timestamp('left_at'),
  },
  (table) => [
    primaryKey({ columns: [table.householdId, table.userId] }),
    index('member_user_idx').on(table.userId),
    // Un piso activo por persona (MVP): como mucho una fila sin `leftAt` por usuario.
    uniqueIndex('member_active_user_idx')
      .on(table.userId)
      .where(sql`left_at is null`),
  ],
);

// ── Inventario ───────────────────────────────────────────────────────────────────────────────

export const section = sqliteTable(
  'section',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    kind: text('kind', { enum: ['inventory', 'expenses'] }).notNull(),
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => [index('section_household_idx').on(table.householdId)],
);

export const item = sqliteTable(
  'item',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    sectionId: text('section_id')
      .notNull()
      .references(() => section.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    status: text('status', { enum: ['ok', 'low', 'out'] })
      .notNull()
      .default('ok'),
    onList: integer('on_list', { mode: 'boolean' }).notNull().default(false),
    quantity: real('quantity'),
    unit: text('unit'),
    minQuantity: real('min_quantity'),
    note: text('note'),
    /** Estado antes de tacharlo en la lista, para poder desmarcarlo. */
    statusBeforePurchase: text('status_before_purchase', { enum: ['ok', 'low', 'out'] }),
    quantityBeforePurchase: real('quantity_before_purchase'),
    lastBoughtAt: timestamp('last_bought_at'),
    lastBoughtBy: text('last_bought_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date()),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => [
    index('item_household_idx').on(table.householdId),
    index('item_section_idx').on(table.sectionId),
  ],
);

// ── Gastos ───────────────────────────────────────────────────────────────────────────────────

export const bill = sqliteTable(
  'bill',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    sectionId: text('section_id').references(() => section.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    icon: text('icon').notNull(),
    everyMonths: integer('every_months').notNull().default(1),
    startMonth: text('start_month').notNull(),
    dueDay: integer('due_day'),
    estimateCents: integer('estimate_cents'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    createdAt: createdAt(),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => [index('bill_household_idx').on(table.householdId)],
);

export const expense = sqliteTable(
  'expense',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['expense', 'settlement'] })
      .notNull()
      .default('expense'),
    title: text('title').notNull(),
    amountCents: integer('amount_cents').notNull(),
    date: text('date').notNull(),
    sectionId: text('section_id').references(() => section.id, { onDelete: 'set null' }),
    billId: text('bill_id').references(() => bill.id, { onDelete: 'set null' }),
    /** Mes de la factura (`YYYY-MM`) cuando el gasto registra una factura fija. */
    period: text('period'),
    paidBy: text('paid_by')
      .notNull()
      .references(() => user.id),
    note: text('note'),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date()),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => [
    index('expense_household_date_idx').on(table.householdId, table.date),
    index('expense_bill_idx').on(table.billId),
    index('expense_section_idx').on(table.sectionId),
  ],
);

export const expenseShare = sqliteTable(
  'expense_share',
  {
    expenseId: text('expense_id')
      .notNull()
      .references(() => expense.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id),
    amountCents: integer('amount_cents').notNull(),
  },
  (table) => [primaryKey({ columns: [table.expenseId, table.userId] })],
);
