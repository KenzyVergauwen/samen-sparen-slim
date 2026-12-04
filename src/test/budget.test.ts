import { describe, expect, it } from "vitest";
import { accountBalance, activePots, currentMonth, formatEuro, formatMonth, incomesForMonth, monthsToGoal, parseEuro, shiftMonth, totals, transferPlan } from "@/lib/budget";

const accounts = [
  { id: "a", name: "Spaarrekening A", owner_partner: null, unassigned: 0, goal_target: 10000 },
  { id: "p1", name: "Partner 1", owner_partner: 1, unassigned: 4000, goal_target: 10000 },
  { id: "p2", name: "Partner 2", owner_partner: 2, unassigned: 0, goal_target: 10000 },
];
const pots = [
  { id: "1", name: "Dieren", account_id: "a", balance: 10, monthly_budget: 200 },
  { id: "2", name: "Activiteiten", account_id: "a", balance: 20, monthly_budget: 100 },
  { id: "3", name: "Kapper", account_id: "a", balance: 30, monthly_budget: 70 },
];
const incomes = [{ amount: 1500 }, { amount: 1070 }];

describe("budget", () => {
  it("formats euro in Dutch style", () => expect(formatEuro(1250)).toBe("€ 1.250,00"));
  it("parses Dutch amounts", () => {
    expect(parseEuro("1.250,50")).toBe(1250.5);
    expect(parseEuro("abc")).toBeNaN();
  });
  it("surplus = income minus budgets, split 50/50", () => {
    expect(totals([{ amount: 3000 }], [{ ...pots[0]!, monthly_budget: 1800 }])).toEqual({ income: 3000, budgeted: 1800, surplus: 1200, perPerson: 600 });
  });
  it("does not split a negative surplus", () => {
    expect(totals([{ amount: 100 }], pots)).toEqual({ income: 100, budgeted: 370, surplus: -270, perPerson: 0 });
  });
  it("ignores archived pots in monthly budgets", () => {
    expect(totals(incomes, [{ ...pots[0]!, archived_at: "2026-12-01T10:00:00Z" }, ...pots.slice(1)]).budgeted).toBe(170);
    expect(activePots([{ ...pots[0]!, archived_at: "2026-12-01T10:00:00Z" }])).toHaveLength(0);
  });
  it("account balance equals pots plus unassigned", () => expect(accountBalance(accounts[0]!, pots)).toBe(60));
  it("groups transfers per account", () => {
    const plan = transferPlan(accounts, pots, incomes);
    expect(plan[0]).toMatchObject({ accountName: "Spaarrekening A", amount: 370 });
    expect(plan[1]?.amount).toBe(1100);
    expect(plan[2]?.amount).toBe(1100);
  });
  it("leaves archived pots out of the transfer plan", () => {
    const plan = transferPlan(accounts, [{ ...pots[0]!, archived_at: "2026-12-01T10:00:00Z" }], [{ amount: 1000 }]);
    expect(plan.find((p) => p.accountId === "a")).toBeUndefined();
    expect(plan.find((p) => p.accountId === "p1")?.amount).toBe(500);
  });
  it("uses only the selected month's income", () => {
    const rows = [{ amount: 2000, month: "2026-11-01" }, { amount: 2500, month: "2026-12-01" }, { amount: 500, month: "2026-12-01" }];
    expect(incomesForMonth(rows, "2026-12-01").map((r) => r.amount)).toEqual([2500, 500]);
    expect(totals(incomesForMonth(rows, "2026-12-01"), []).income).toBe(3000);
  });
  it("moves between months without changing the stored month format", () => {
    expect(shiftMonth("2026-01-01", -1)).toBe("2025-12-01");
    expect(shiftMonth("2026-12-01", 1)).toBe("2027-01-01");
    expect(formatMonth("2026-12-01")).toBe("december 2026");
    expect(currentMonth(new Date("2026-12-04T20:28:00Z"))).toBe("2026-12-01");
  });
  it("months to goal", () => {
    expect(monthsToGoal(4000, 10000, 600)).toBe(10);
    expect(monthsToGoal(10000, 10000, 600)).toBe(0);
    expect(monthsToGoal(0, 10000, 0)).toBeNull();
  });
});
