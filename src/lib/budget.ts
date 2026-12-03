// Pure budget logic, shared by pages and tests.
export type AccountLite = { id: string; name: string; owner_partner: number | null; unassigned: number; goal_target: number };
export type PotLite = { id: string; name: string; account_id: string; balance: number; monthly_budget: number };
export type IncomeLite = { amount: number };

const eur = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Formats as "€ 1.250,00". */
export function formatEuro(n: number): string {
  return eur.format(Number.isFinite(n) ? n : 0).replace(/\u00a0/g, " ");
}

/** Parses Dutch input like "1.250,50" or "50" into a number; NaN when invalid. */
export function parseEuro(input: string): number {
  const s = input.replace(/[€\s]/g, "");
  if (!s) return NaN;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}

export function sum(ns: number[]): number {
  return Math.round(ns.reduce((a, b) => a + Number(b), 0) * 100) / 100;
}

/** Actual balance of an account = unassigned buffer + all pots on it. */
export function accountBalance(acc: AccountLite, pots: PotLite[]): number {
  return sum([acc.unassigned, ...pots.filter((p) => p.account_id === acc.id).map((p) => p.balance)]);
}

export function totals(incomes: IncomeLite[], pots: PotLite[]) {
  const income = sum(incomes.map((i) => i.amount));
  const budgeted = sum(pots.map((p) => p.monthly_budget));
  const surplus = Math.round((income - budgeted) * 100) / 100;
  const perPerson = surplus > 0 ? Math.round((surplus / 2) * 100) / 100 : 0;
  return { income, budgeted, surplus, perPerson };
}

/** Months to reach goal with a monthly contribution; null if unreachable, 0 if reached. */
export function monthsToGoal(current: number, goal: number, monthly: number): number | null {
  const remaining = goal - current;
  if (remaining <= 0) return 0;
  if (monthly <= 0) return null;
  return Math.ceil(remaining / monthly);
}

export type Transfer = { accountId: string; accountName: string; amount: number; items: { name: string; amount: number }[] };

/** Groups monthly pot budgets per linked account, plus the 50/50 surplus to personal accounts. */
export function transferPlan(accounts: AccountLite[], pots: PotLite[], incomes: IncomeLite[]): Transfer[] {
  const { perPerson } = totals(incomes, pots);
  const out: Transfer[] = [];
  for (const acc of accounts) {
    const items = pots.filter((p) => p.account_id === acc.id && p.monthly_budget > 0).map((p) => ({ name: p.name, amount: Number(p.monthly_budget) }));
    let amount = sum(items.map((i) => i.amount));
    if (acc.owner_partner && perPerson > 0) {
      items.push({ name: "Spaaroverschot (50%)", amount: perPerson });
      amount = sum([amount, perPerson]);
    }
    if (amount > 0) out.push({ accountId: acc.id, accountName: acc.name, amount, items });
  }
  return out;
}
