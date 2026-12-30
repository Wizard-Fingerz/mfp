export type Row = Record<string, any> & { id: string };
export type Rounding = "kobo" | "naira" | "floor";
export type Method = "equal" | "level" | "fixed";

export const n = (v: any) => Number(v) || 0;
export const sum = (r: Row[], k: string) => r.reduce((a, x) => a + n(x[k]), 0);
export const round = (v: number, m: Rounding) =>
  m === "naira" ? Math.round(v) : m === "floor" ? Math.floor(v) : Math.round(v * 100) / 100;
export const addMonths = (m: string, i: number) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + i, 1)).toISOString().slice(0, 7);
};
export const inMonth = (r: Row[], m: string) => r.filter((x) => String(x.date).startsWith(m));

/** Monthly passbook. Posted interest overrides the estimate; records are never altered. */
export function passbook(
  rows: Row[],
  c: { loan: number; savings: number; rate: number; tax: number; start: string; rounding: Rounding },
  end: string
) {
  let loan = c.loan,
    savings = c.savings;
  const out = [];
  for (let m = c.start; m <= end; m = addMonths(m, 1)) {
    const r = inMonth(rows, m);
    const estimate = round((loan * c.rate) / 100, c.rounding);
    const posted = r.filter((x) => x.posted !== "" && x.posted != null);
    const interest = posted.length ? sum(posted, "posted") : estimate;
    const repayment = sum(r, "loan"),
      credit = sum(r, "savings");
    const tax = r.filter((x) => n(x.savings) > 0).length * c.tax;
    const row = {
      month: m,
      opening: loan,
      estimate,
      interest,
      actual: posted.length > 0,
      repayment,
      closing: round(loan + interest - repayment, "kobo"),
      savingsOpening: savings,
      credit,
      tax,
      savingsClosing: savings + credit - tax,
    };
    loan = row.closing;
    savings = row.savingsClosing;
    out.push(row);
  }
  return out;
}

export function schedule(
  p: number,
  rate: number,
  months: number,
  method: Method,
  start: string,
  payment = 0,
  extra = 0,
  rounding: Rounding = "kobo"
) {
  const r = rate / 100;
  let bal = p;
  const out = [];
  const level = r ? (p * r) / (1 - (1 + r) ** -months) : p / months;
  for (let i = 0; i < (method === "fixed" ? 120 : months) && bal > 0.005; i++) {
    const interest = round(bal * r, rounding);
    let pay = (method === "equal" ? p / months + interest : method === "level" ? level : payment) + extra;
    if (i === months - 1 && method !== "fixed") pay = bal + interest;
    pay = round(Math.min(pay, bal + interest), "kobo");
    out.push({
      month: addMonths(start, i),
      opening: bal,
      interest,
      repayment: pay,
      closing: round(bal + interest - pay, "kobo"),
    });
    bal = out[i].closing;
  }
  return out;
}
