const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

/** 1250 → «12,50 €» */
export function formatMoney(cents: number): string {
  return money.format(cents / 100);
}

/** 2 + «kg» → «2 kg»; 1.5 → «1,5». */
export function formatQuantity(quantity: number, unit: string | null): string {
  return unit ? `${number.format(quantity)} ${unit}` : number.format(quantity);
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));
const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const parts = (date: string) => date.split('-').map(Number) as [number, number, number];

/** «2026-12» → «Diciembre 2026» */
export function formatMonth(month: string): string {
  const [y, m] = parts(month);
  const name = MONTHS[m - 1] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
}

/** «2026-12» → «dic» */
export function formatMonthShort(month: string): string {
  return MONTHS_SHORT[parts(month)[1] - 1] ?? month;
}

/** «2026-12-09» → «mié 9 dic» */
export function formatDay(date: string): string {
  const [y, m, d] = parts(date);
  const weekday = WEEKDAYS_SHORT[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${d} ${MONTHS_SHORT[m - 1]}`;
}

/** Instante ISO → «ahora», «hace 5 min», «hace 3 h», «ayer», «3 dic». */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24 && date.getDate() === now.getDate()) return `hace ${hours} h`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'ayer';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

/** «Cada mes», «Cada 3 meses». */
export function formatFrequency(everyMonths: number): string {
  if (everyMonths === 1) return 'Cada mes';
  if (everyMonths === 12) return 'Cada año';
  return `Cada ${everyMonths} meses`;
}

/** Variacion respecto al mes anterior: «+8 %», «−12 %», o null si no hay con que comparar. */
export function formatChange(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return 'igual';
  return change > 0 ? `+${change} %` : `−${Math.abs(change)} %`;
}

/** Lista legible: «Ana», «Ana y Rober», «Ana, Lu y Rober». */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}
