import { seed, type PlannerData } from "./data.ts";
import { n } from "./finance.ts";

const same = (a: any[], x: any) => a.some((y) => JSON.stringify(y) === JSON.stringify(x));

/**
 * Merge stored/seed data into a complete planner blob.
 * Ports the one-time migrations that lived in planner.js so behaviour is
 * identical for both fresh installs and data carried over from localStorage.
 */
export function normalize(input?: Partial<PlannerData> | null): PlannerData {
  const d: PlannerData = { ...structuredClone(seed), ...(input ?? {}) } as PlannerData;

  d.accounts ??= [0, 1, 2].map((i) => ({
    loan: i ? 0 : d.settings.loan,
    savings: i ? 0 : d.settings.savings,
    rate: d.settings.rate,
    months: i ? 0 : d.settings.existingMonths,
    save: i ? 0 : d.settings.coopSave,
  }));

  if (d.settings.share15 === undefined) {
    d.income = d.income.map((x) =>
      same(seed.income, x)
        ? { ...x, amount: String(x.date).endsWith("15") ? 70000 : 280000 }
        : x
    );
    d.budget = d.budget.filter((x) => !same(seed.budget, x));
  }

  d.settings = { newLoan: "yes", oblig: 0, emergency: 50, paye: 0, share15: 20, ...d.settings };

  // One-time removal of untouched demo data; anything entered or changed is kept.
  if (!d.cleared) {
    for (const k in seed) {
      if (!Array.isArray((seed as any)[k])) continue;
      if (!Array.isArray((d as any)[k])) continue;
      (d as any)[k] = (d as any)[k].filter(
        (x: any) =>
          !same((seed as any)[k], x) &&
          !(k === "income" && x.id?.[0] === "s" && x.source === "Salary" && [70000, 280000].includes(x.amount))
      );
    }
    for (const k of ["salary", "loan", "principal", "target", "coopSave", "payment", "existingMonths"])
      if ((d.settings as any)[k] == (seed.settings as any)[k]) (d.settings as any)[k] = 0;
    d.settings.newLoan = "no";
    const a = d.accounts![0];
    if (a.loan == seed.settings.loan) {
      a.loan = 0;
      a.months = 0;
    }
    if (a.save == seed.settings.coopSave) a.save = 0;
    d.cleared = true;
  }

  // One-time corrections the user asked for; every value stays editable.
  if (!d.fix2) {
    Object.assign(d.settings, { cash: 80000, cashDate: "2026-12-26", nextPay: "2027-01-15" });
    d.fix2 = true;
  }
  if (!d.fix3) {
    d.settings.fromDate = "2027-01-06";
    d.fix3 = true;
  }
  if (!d.plan) {
    const item = (id: string, name: string, dir: string, amount: number, freq: string, from: string, to = "") => ({
      id,
      scn: "Until January salary",
      name,
      dir,
      amount,
      freq,
      from,
      to,
    });
    d.plan = [
      item("p1", "Cash set aside", "Money in", 80000, "Once", "2027-01-06"),
      item("p2", "Feeding", "Money out", 5000, "Every day", "2027-01-06", "2027-01-14"),
      item("p3", "Transport", "Money out", 3000, "Weekdays", "2027-01-06", "2027-01-14"),
    ];
  }
  if (!d.fix5) {
    const item = (id: string, name: string, dir: string, amount: number, freq: string, from: string, to = "") => ({
      id,
      scn: "6 to 27 January",
      name,
      dir,
      amount,
      freq,
      from,
      to,
    });
    d.plan = [
      ...d.plan!,
      item("q1", "Cash set aside", "Money in", 80000, "Once", "2027-01-06"),
      item("q2", "December 20% (15 Jan)", "Money in", 70000, "Once", "2027-01-15"),
      item("q3", "Feeding", "Money out", 5000, "Every day", "2027-01-06", "2027-01-27"),
      item("q4", "Transport", "Money out", 3000, "Weekdays", "2027-01-06", "2027-01-27"),
    ];
    d.fix5 = true;
  }
  if (!d.fix1) {
    const s = d.settings;
    if (s.paye == 4000) s.paye = 40000;
    if (s.feedDay == 2000) s.feedDay = 5000;
    if (!n(s.target)) s.target = 40000;
    d.fix1 = true;
  }
  return d;
}

export function pay(s: any, day: number) {
  return day === 15 ? (s.salary * s.share15) / 100 : s.salary * (1 - s.share15 / 100) - s.paye;
}

export function budgetFor(s: any, m: string) {
  return (m === s.start ? n(s.cash) : pay(s, 28)) + pay(s, 15);
}
