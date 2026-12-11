import { z } from 'zod';
import { ITEM_STATUSES, SECTION_COLORS, SECTION_KINDS } from '../constants';
import { idSchema, optionalText, requiredText } from './common';

export const sectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  color: z.enum(SECTION_COLORS),
  kind: z.enum(SECTION_KINDS),
  position: z.number().int(),
});
export type Section = z.infer<typeof sectionSchema>;

const iconSchema = z.string().trim().min(1).max(16);

export const createSectionSchema = z.object({
  name: requiredText(40),
  icon: iconSchema.default('package'),
  color: z.enum(SECTION_COLORS).default('gris'),
  kind: z.enum(SECTION_KINDS).default('inventory'),
});
export type CreateSectionInput = z.input<typeof createSectionSchema>;

export const updateSectionSchema = z
  .object({
    name: requiredText(40),
    icon: iconSchema,
    color: z.enum(SECTION_COLORS),
    kind: z.enum(SECTION_KINDS),
  })
  .partial();
export type UpdateSectionInput = z.input<typeof updateSectionSchema>;

export const reorderSectionsSchema = z.object({ ids: z.array(idSchema).min(1).max(200) });

const quantitySchema = z.number().min(0).max(100_000).nullable();

export const itemSchema = z.object({
  id: z.string(),
  sectionId: z.string(),
  name: z.string(),
  status: z.enum(ITEM_STATUSES),
  onList: z.boolean(),
  quantity: z.number().nullable(),
  unit: z.string().nullable(),
  minQuantity: z.number().nullable(),
  note: z.string().nullable(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
  lastBoughtAt: z.string().nullable(),
  lastBoughtBy: z.string().nullable(),
});
export type Item = z.infer<typeof itemSchema>;

export const createItemSchema = z.object({
  sectionId: idSchema,
  name: requiredText(60),
  status: z.enum(ITEM_STATUSES).default('ok'),
  onList: z.boolean().optional(),
  quantity: quantitySchema.optional(),
  unit: optionalText(20).optional(),
  minQuantity: quantitySchema.optional(),
  note: optionalText(200).optional(),
});
export type CreateItemInput = z.input<typeof createItemSchema>;

export const updateItemSchema = z
  .object({
    sectionId: idSchema,
    name: requiredText(60),
    status: z.enum(ITEM_STATUSES),
    onList: z.boolean(),
    quantity: quantitySchema,
    unit: optionalText(20),
    minQuantity: quantitySchema,
    note: optionalText(200),
  })
  .partial();
export type UpdateItemInput = z.input<typeof updateItemSchema>;

export const inventorySchema = z.object({
  sections: z.array(sectionSchema),
  items: z.array(itemSchema),
});
export type Inventory = z.infer<typeof inventorySchema>;
