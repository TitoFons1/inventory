/**
 * El dinero viaja y se guarda en centimos enteros: 12,50 € = 1250. Asi no hay errores de coma
 * flotante al sumar ni al repartir.
 */

export interface Share {
  userId: string;
  amountCents: number;
}

/**
 * Reparte un importe a partes iguales. Los centimos que sobran van a los primeros de la lista,
 * de uno en uno: 1000 entre 3 → 334, 333, 333. La suma siempre es exactamente el total.
 */
export function splitEqually(totalCents: number, userIds: readonly string[]): Share[] {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new Error('El importe debe ser un numero entero de centimos >= 0');
  }
  const unique = [...new Set(userIds)];
  if (unique.length === 0) throw new Error('Hay que repartir entre al menos una persona');
  const base = Math.floor(totalCents / unique.length);
  const remainder = totalCents - base * unique.length;
  return unique.map((userId, index) => ({
    userId,
    amountCents: base + (index < remainder ? 1 : 0),
  }));
}

/**
 * Interpreta lo que escribe una persona: `12,5`, `12.50`, `1.234,56`, `12 €` → centimos.
 * Devuelve `null` si no es un importe valido (vacio, negativo, mas de 2 decimales...).
 */
export function parseAmount(input: string): number | null {
  let text = input.replace(/[€\s]/g, '');
  if (!text) return null;
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma !== -1 && lastDot !== -1) {
    // El ultimo separador es el decimal; el otro, de miles.
    const decimal = lastComma > lastDot ? ',' : '.';
    const thousands = decimal === ',' ? '.' : ',';
    text = text.split(thousands).join('').replace(decimal, '.');
  } else if (lastComma !== -1) {
    text = text.replace(',', '.');
  } else if (lastDot !== -1 && /^\d{1,3}(\.\d{3})+$/.test(text)) {
    // `1.234` en España son mil doscientos treinta y cuatro.
    text = text.split('.').join('');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole = '0', fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Centimos → `12,50` (sin simbolo), util para rellenar un campo de importe. */
export function centsToInput(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}
