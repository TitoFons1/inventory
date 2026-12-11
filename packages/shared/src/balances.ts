import type { Share } from './money';

export interface LedgerEntry {
  paidBy: string;
  amountCents: number;
  shares: readonly Share[];
}

/**
 * Saldo neto de cada persona: lo que ha pagado menos lo que le corresponde.
 * Positivo = le deben; negativo = debe. La suma de todos los saldos es siempre 0.
 *
 * Saldar cuentas es un apunte mas: quien debe "paga" X y se le asigna entero a quien cobra,
 * asi que el saldo de ambos se mueve X hacia el cero.
 */
export function computeBalances(entries: readonly LedgerEntry[]): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (userId: string, cents: number) =>
    balances.set(userId, (balances.get(userId) ?? 0) + cents);
  for (const entry of entries) {
    add(entry.paidBy, entry.amountCents);
    for (const share of entry.shares) add(share.userId, -share.amountCents);
  }
  return balances;
}

export interface Transfer {
  from: string;
  to: string;
  amountCents: number;
}

/**
 * Pagos minimos para quedar en paz: el que mas debe paga al que mas le deben, y se repite.
 * Con dos personas es siempre un unico pago. Determinista (empates por id).
 */
export function settleUp(balances: ReadonlyMap<string, number>): Transfer[] {
  const debtors: { id: string; cents: number }[] = [];
  const creditors: { id: string; cents: number }[] = [];
  for (const [id, cents] of balances) {
    if (cents < 0) debtors.push({ id, cents: -cents });
    else if (cents > 0) creditors.push({ id, cents });
  }
  const order = (a: { id: string; cents: number }, b: { id: string; cents: number }) =>
    b.cents - a.cents || a.id.localeCompare(b.id);
  debtors.sort(order);
  creditors.sort(order);

  const transfers: Transfer[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d]!;
    const creditor = creditors[c]!;
    const amount = Math.min(debtor.cents, creditor.cents);
    transfers.push({ from: debtor.id, to: creditor.id, amountCents: amount });
    debtor.cents -= amount;
    creditor.cents -= amount;
    if (debtor.cents === 0) d++;
    if (creditor.cents === 0) c++;
  }
  return transfers;
}
