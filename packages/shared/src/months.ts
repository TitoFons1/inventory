/**
 * Meses "civiles" en formato `YYYY-MM` y fechas `YYYY-MM-DD` (sin zona horaria: un gasto del
 * 31 de diciembre es de diciembre aunque se registre desde otro huso).
 */

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Numero de mes absoluto (año * 12 + mes) para poder restar meses. */
function monthIndex(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return y * 12 + (m - 1);
}

function fromIndex(index: number): string {
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
}

export function addMonths(month: string, count: number): string {
  return fromIndex(monthIndex(month) + count);
}

/** Meses de `from` a `to` (negativo si `to` es anterior). */
export function monthsBetween(from: string, to: string): number {
  return monthIndex(to) - monthIndex(from);
}

export function monthOfDate(date: string): string {
  return date.slice(0, 7);
}

/** Fecha y mes de hoy en la hora local del dispositivo (o la de `now`). */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonth(now: Date = new Date()): string {
  return todayIso(now).slice(0, 7);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export interface BillRule {
  everyMonths: number;
  /** Primer mes en que llega (`YYYY-MM`). Marca tambien la "paridad" de las bimestrales. */
  startMonth: string;
  active: boolean;
}

/** ¿Toca esta factura en `month`? Luz cada mes; agua cada 3 meses desde enero → ene, abr, jul, oct. */
export function isBillDue(bill: BillRule, month: string): boolean {
  if (!bill.active) return false;
  const diff = monthsBetween(bill.startMonth, month);
  return diff >= 0 && diff % bill.everyMonths === 0;
}

/** Proximo mes (desde `month` incluido) en que toca la factura, o null si esta pausada. */
export function nextDueMonth(bill: BillRule, month: string): string | null {
  if (!bill.active) return null;
  const diff = monthsBetween(bill.startMonth, month);
  if (diff <= 0) return bill.startMonth;
  const remainder = diff % bill.everyMonths;
  return remainder === 0 ? month : addMonths(month, bill.everyMonths - remainder);
}
