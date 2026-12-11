/** Codigo para unirse a un piso: 8 simbolos sin los que se confunden (0/O, 1/I/L). */
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 8;
export const MAX_MEMBERS = 8;

/** Admite el codigo con guion, espacios o en minusculas: `k7qm-4xd9` → `K7QM4XD9`. */
export function normalizeJoinCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** `K7QM4XD9` → `K7QM-4XD9` (mas facil de dictar). */
export function formatJoinCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Colores de seccion: se guardan por nombre y la web los resuelve a un tono con buen contraste. */
export const SECTION_COLORS = [
  'verde',
  'azul',
  'naranja',
  'violeta',
  'rosa',
  'turquesa',
  'amarillo',
  'rojo',
  'gris',
] as const;
export type SectionColor = (typeof SECTION_COLORS)[number];

export const ITEM_STATUSES = ['ok', 'low', 'out'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const SECTION_KINDS = ['inventory', 'expenses'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

/** Unidades sugeridas (se puede escribir cualquier otra). */
export const UNIT_SUGGESTIONS = ['ud', 'kg', 'g', 'L', 'ml', 'paquete', 'bote', 'rollo', 'docena'];

/** Cada cuantos meses llega una factura fija. */
export const BILL_FREQUENCIES = [1, 2, 3, 6, 12] as const;
