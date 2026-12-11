import { z } from 'zod';
import { isValidDate, MONTH_PATTERN } from '../months';

export const idSchema = z.string().min(1).max(64);
export const idParamsSchema = z.object({ id: idSchema });

export const dateSchema = z
  .string()
  .refine(isValidDate, { message: 'Fecha no válida (AAAA-MM-DD)' });
export const monthSchema = z.string().regex(MONTH_PATTERN, 'Mes no válido (AAAA-MM)');

/** Texto obligatorio: se recortan espacios y no puede quedar vacio. */
export const requiredText = (max: number) =>
  z.string().trim().min(1, 'Obligatorio').max(max, `Máximo ${max} caracteres`);

/** Texto opcional: vacio = null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((value) => (value === '' ? null : value))
    .nullable();

/** Centimos: hasta 10 millones de euros, que sobra para un piso. */
export const centsSchema = z
  .number()
  .int('Importe en céntimos')
  .min(0, 'El importe no puede ser negativo')
  .max(1_000_000_000, 'Importe demasiado grande');

export const okResponseSchema = z.object({ ok: z.literal(true) });

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  db: z.enum(['up', 'down']),
  time: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const appConfigSchema = z.object({ allowSignup: z.boolean() });
export type AppConfig = z.infer<typeof appConfigSchema>;
