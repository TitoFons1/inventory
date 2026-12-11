import { z } from 'zod';
import { JOIN_CODE_LENGTH, normalizeJoinCode } from '../constants';
import { requiredText } from './common';

export const memberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  role: z.enum(['owner', 'member']),
  joinedAt: z.string(),
  /** Si ya no vive en el piso: sus gastos y su saldo se conservan. */
  leftAt: z.string().nullable(),
});
export type Member = z.infer<typeof memberSchema>;

export const householdSchema = z.object({
  id: z.string(),
  name: z.string(),
  joinCode: z.string(),
  currency: z.string(),
  createdBy: z.string(),
  lastCheckoutAt: z.string().nullable(),
  members: z.array(memberSchema),
});
export type Household = z.infer<typeof householdSchema>;

export const meSchema = z.object({
  user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  householdId: z.string().nullable(),
});
export type Me = z.infer<typeof meSchema>;

export const createHouseholdSchema = z.object({
  name: requiredText(60),
  /** Precargar secciones, articulos y facturas de ejemplo (docs/01 §5). */
  withExamples: z.boolean().default(true),
});
export type CreateHouseholdInput = z.input<typeof createHouseholdSchema>;

export const joinHouseholdSchema = z.object({
  code: z
    .string()
    .transform(normalizeJoinCode)
    .pipe(z.string().length(JOIN_CODE_LENGTH, 'El código tiene 8 caracteres')),
});

export const updateHouseholdSchema = z.object({ name: requiredText(60) });

export const updateProfileSchema = z.object({ name: requiredText(60) });
