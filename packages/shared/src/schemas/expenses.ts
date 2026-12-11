import { z } from 'zod';
import { BILL_FREQUENCIES } from '../constants';
import {
  centsSchema,
  dateSchema,
  idSchema,
  monthSchema,
  optionalText,
  requiredText,
} from './common';

export const shareSchema = z.object({ userId: z.string(), amountCents: z.number().int() });

export const expenseSchema = z.object({
  id: z.string(),
  kind: z.enum(['expense', 'settlement']),
  title: z.string(),
  amountCents: z.number().int(),
  date: z.string(),
  sectionId: z.string().nullable(),
  billId: z.string().nullable(),
  period: z.string().nullable(),
  paidBy: z.string(),
  note: z.string().nullable(),
  shares: z.array(shareSchema),
  createdBy: z.string(),
  createdAt: z.string(),
});
export type Expense = z.infer<typeof expenseSchema>;

const expenseFields = {
  title: requiredText(80),
  amountCents: centsSchema.min(1, 'El importe tiene que ser mayor que 0'),
  date: dateSchema,
  sectionId: idSchema.nullable(),
  paidBy: idSchema,
  /** A partes iguales entre estas personas (docs/01 §7). */
  splitWith: z.array(idSchema).min(1, 'Elige al menos una persona').max(20),
  note: optionalText(300),
};

export const createExpenseSchema = z.object({
  ...expenseFields,
  sectionId: expenseFields.sectionId.default(null),
  note: expenseFields.note.default(null),
  /** Registrar una factura fija de un mes concreto. */
  billId: idSchema.nullable().default(null),
  period: monthSchema.nullable().default(null),
});
export type CreateExpenseInput = z.input<typeof createExpenseSchema>;

export const updateExpenseSchema = z.object(expenseFields).partial();
export type UpdateExpenseInput = z.input<typeof updateExpenseSchema>;

export const settlementSchema = z.object({
  fromUserId: idSchema,
  toUserId: idSchema,
  amountCents: centsSchema.min(1, 'El importe tiene que ser mayor que 0'),
  date: dateSchema,
});
export type SettlementInput = z.input<typeof settlementSchema>;

export const billSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  sectionId: z.string().nullable(),
  everyMonths: z.number().int(),
  startMonth: z.string(),
  dueDay: z.number().int().nullable(),
  estimateCents: z.number().int().nullable(),
  active: z.boolean(),
});
export type Bill = z.infer<typeof billSchema>;

const frequencySchema = z
  .number()
  .int()
  .refine((value) => (BILL_FREQUENCIES as readonly number[]).includes(value), {
    message: 'Frecuencia no válida',
  });

export const createBillSchema = z.object({
  name: requiredText(40),
  icon: z.string().trim().min(1).max(16).default('receipt'),
  sectionId: idSchema.nullable().default(null),
  everyMonths: frequencySchema.default(1),
  startMonth: monthSchema,
  dueDay: z.number().int().min(1).max(31).nullable().default(null),
  estimateCents: centsSchema.nullable().default(null),
  active: z.boolean().default(true),
});
export type CreateBillInput = z.input<typeof createBillSchema>;

export const updateBillSchema = z
  .object({
    name: requiredText(40),
    icon: z.string().trim().min(1).max(16),
    sectionId: idSchema.nullable(),
    everyMonths: frequencySchema,
    startMonth: monthSchema,
    dueDay: z.number().int().min(1).max(31).nullable(),
    estimateCents: centsSchema.nullable(),
    active: z.boolean(),
  })
  .partial();
export type UpdateBillInput = z.input<typeof updateBillSchema>;

export const monthQuerySchema = z.object({ month: monthSchema });

export const monthExpensesSchema = z.object({
  month: z.string(),
  expenses: z.array(expenseSchema),
  /** Total (sin liquidaciones) del mes anterior, para comparar. */
  previousTotalCents: z.number().int(),
});
export type MonthExpenses = z.infer<typeof monthExpensesSchema>;

export const balanceSchema = z.object({
  balances: z.array(z.object({ userId: z.string(), netCents: z.number().int() })),
  transfers: z.array(z.object({ from: z.string(), to: z.string(), amountCents: z.number().int() })),
});
export type Balance = z.infer<typeof balanceSchema>;

export const checkoutSchema = z.object({
  /** Si se pasa, se registra el ticket como gasto. */
  expense: createExpenseSchema.nullable().default(null),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;
