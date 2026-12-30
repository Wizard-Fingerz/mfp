import { cats } from "./data.ts";
import { money } from "./format.ts";
import type { PlannerData } from "./data.ts";
import { addMonths, inMonth, n, passbook, schedule, sum, type Row } from "./finance.ts";
import { budgetFor, pay } from "./normalize.ts";

export type Cell = string | number;
export type TableRows = Cell[][];

export interface GridVM {
  title: string;
  head: string[];
  rows: TableRows;
}

export interface StatVM {
  label: string;
  value: Cell;
}

export interface UiSel {
  month: string; // "YYYY-MM"
  year: boolean; // year view
  acc: number; // cooperative account index
}

export interface SendInfo {
  account: number;
  need: number;
  paid: number;
  rest: number;
  fridayLabel: string;
  fridayAmount: number;
}

export interface TrackerRow {
  item: string;
  budget: number;
  spent: number;
  left: number;
  perDay: Cell;
  willLast: string;
  status: string;
}

export interface PlanItemVM {
  label: string;
  planned: number;
  spent: Cell;
  remaining: Cell;
}

export interface PlannerInfo {
  income: number;
  planned: number;
  diffLabel: string;
  diff: number;
  items: PlanItemVM[];
}

export interface ImpactInfo {
  rows: TableRows;
  stats: StatVM[];
}

const EMPTY_BOOK = {
  month: "",
  opening: 0,
  estimate: 0,
  interest: 0,
  actual: false,
  repayment: 0,
  closing: 0,
  savingsOpening: 0,
  credit: 0,
  tax: 0,
  savingsClosing: 0,
};

/**
 * Builds the full derived-state context for the planner.
 * Faithful port of the computations that lived inside planner.js render().
 */
export function createEngine(d: PlannerData, ui: UiSel, today: Date = new Date()) {
  const s = d.settings;
  const { month, acc } = ui;
  const year = ui.year;
  const period = year ? month.slice(0, 4) : month;
  const end = [month, s.start].sort()[1];
  const mineOf = (r: Row[], i: number) => r.filter((x) => (x.acc ?? 0) == i);

  const books = (d.accounts ?? []).map((a: any, i: number) =>
    passbook(mineOf(d.coop, i), { ...s, ...a }, end)
  );
  const book = books[acc] ?? [];
  const all = book.map((b, j) =>
    Object.fromEntries(
      Object.keys(b).map((k) => [
        k,
        typeof (b as any)[k] === "number"
          ? books.reduce((t, x) => t + ((x[j] as any)[k] ?? 0), 0)
          : (b as any)[k],
      ])
    )
  );
  const now = (all.find((b: any) => b.month === month) ?? all[0] ?? EMPTY_BOOK) as any;
  const opening = (d.accounts ?? []).reduce((t: number, a: any) => t + n(a.loan), 0);

  const upTo = (r: Row[]) => r.filter((x) => String(x.date).slice(0, 7) <= end);
  const of = (r: Row[], k: string, v: any) => r.filter((x) => x[k] === v);
  const amt = (r: Row[]) => sum(r, "amount");

  const joint = upTo(d.joint);
  const mine = amt(of(joint, "type", "My contribution"));
  const hers = amt(of(joint, "type", "Fiancée contribution"));
  const shared = amt(of(joint, "type", "Shared expense"));
  const fund = mine + hers - shared;

  const goalBal = (g: Row) => n(g.balance) + amt(of(upTo(d.goalLog), "goal", g.goal));
  const goals = d.goals.reduce((a, g) => a + goalBal(g), 0);

  const since = (r: Row[]) => upTo(r).filter((x) => x.date >= (s.cashDate || ""));
  const cash =
    n(s.cash) +
    amt(since(d.income)) -
    amt(since(d.expenses)) -
    amt(since(d.payments)) -
    amt(of(since(d.joint), "type", "My contribution")) -
    sum(since(d.personal), "paid") -
    amt(since(d.goalLog));
  const pending = (d.accounts ?? []).reduce(
    (t: number, a: any, i: number) =>
      t +
      Math.max(
        0,
        amt(mineOf(upTo(d.payments), i)) -
          sum(mineOf(upTo(d.coop), i), "loan") -
          sum(mineOf(upTo(d.coop), i), "savings")
      ),
    0
  );
  const assets = pending + cash + now.savingsClosing + goals + (mine + hers ? (fund * mine) / (mine + hers) : 0);

  const exp = inMonth(d.expenses, period);
  const budget = inMonth(d.budget, period);
  const byCat = cats
    .map((c) => [c, amt(of(exp, "category", c))] as [string, number])
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1]);

  const proj = (d.accounts ?? []).map((a: any, i: number) => {
    const rows = mineOf(d.coop, i);
    const last = rows
      .filter((x) => n(x.loan) > 0)
      .map((x) => String(x.date).slice(0, 7))
      .filter((m) => m >= s.start)
      .sort()
      .pop();
    const done = last ? passbook(rows, { ...s, ...a }, last) : [];
    const bal = done.length ? (done.at(-1) as any).closing : n(a.loan);
    const left = Math.max(1, n(a.months) - done.filter((x) => x.repayment > 0).length);
    return [
      ...done,
      ...(a.months > 0 && bal > 0
        ? schedule(bal, a.rate, left, "equal", done.length ? addMonths(last!, 1) : s.start, 0, 0, s.rounding)
        : []),
    ];
  });

  const neu = schedule(
    s.principal,
    s.rate,
    Math.max(1, s.term),
    s.method,
    addMonths(s.loanStart, 1),
    s.payment,
    s.extra,
    s.rounding
  );
  const due = (a: any[], m: string) => a.find((x) => x.month === m)?.repayment ?? 0;
  const debt = (m: string) => proj.reduce((t: number, x: any[]) => t + due(x, m), 0);
  const wed = (s.target * s.myShare) / 100;

  const fare = (m: string, on: boolean = s.newLoan === "yes") => {
    const moved = m >= s.loanStart && on && s.fareMaxAfter > 0;
    const lo = n(moved ? s.fareMinAfter : s.fareMin),
      hi = n(moved ? s.fareMaxAfter : s.fareMax);
    const [y, mo] = m.split("-").map(Number);
    const first = s.fromDate && m === s.fromDate.slice(0, 7);
    const from = first ? +s.fromDate.slice(8) : 1;
    let w = 0;
    for (let i = new Date(y, mo, 0).getDate(); i >= from; i--)
      if (new Date(y, mo - 1, i).getDay() % 6) w++;
    const days = first ? w : n(s.days) || w;
    return {
      days,
      min: lo * days,
      max: hi * days,
      plan: days * (s.fareBasis === "minimum" ? lo : s.fareBasis === "average" ? (lo + hi) / 2 : hi),
    };
  };

  const predict = (m: string, on: boolean = s.newLoan === "yes") => {
    let living: any[] = d.living.map((x) => [x.item, n(x[m >= s.loanStart && on ? "after" : "before"])]);
    const tf = fare(m, on).plan;
    if (tf) living = [...living.filter((x) => x[0] !== "Transportation"), ["Transportation", tf]];
    const dim = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
    const daily = n(m >= s.loanStart && on && s.feedAfter > 0 ? s.feedAfter : s.feedDay);
    const extra: any[] = [
      [
        "Feeding",
        daily *
          (s.fromDate && m === s.fromDate.slice(0, 7)
            ? n(s.feedDays) > 0 && n(s.feedDays) <= 23
              ? fare(m, on).days
              : dim - +s.fromDate.slice(8) + 1
            : n(s.feedDays) || dim),
      ],
      ...cats.slice(2).map((c) => [c, n(s["m:" + c])] as [string, number]),
    ].filter((x) => x[1]);
    living = [...living.filter((x) => !extra.some((e) => e[0] === x[0])), ...extra];
    const items: [string, number][] = [
      ...proj.map((x, i) => ["Loan repayment, account " + (i + 1), due(x, m)] as [string, number]),
      ["Proposed new loan", on ? due(neu, m) : 0],
      ...(d.accounts ?? []).map(
        (a: any, i: number) =>
          [
            "Cooperative savings, account " + (i + 1),
            Math.max(n(a.save), sum(inMonth(mineOf(d.coop, i), m), "savings")),
          ] as [string, number]
      ),
      ...living,
      ["Joint wedding savings (my share)", m >= "2027-02" ? wed : 0],
      ["My wedding obligations", n(s.oblig)],
    ];
    const left = budgetFor(s, m) - items.reduce((t, x) => t + x[1], 0);
    const em = Math.max(0, left) * Math.min(100, s.emergency) / 100;
    return {
      items: [...items, ["Emergency savings", em], ["Personal spending", Math.max(0, left) - em]].filter(
        (x) => x[1]
      ) as [string, number][],
      left,
    };
  };

  const plan = Array.from({ length: Math.max(10, neu.length + 1) }, (_, i) => {
    const m = addMonths(s.start, i),
      x = predict(m);
    return [m, debt(m), s.newLoan === "yes" ? due(neu, m) : 0, x.left];
  });

  const day = today.getDate();
  const paydayDate = new Date(
    today.getFullYear(),
    today.getMonth() + (day > 28 ? 1 : 0),
    day <= 15 || day > 28 ? 15 : 28
  );
  const payday = paydayDate.toDateString();

  // ---- view-model helpers -------------------------------------------------

  const expectedMoney = (): GridVM => {
    const prev = addMonths(month, -1),
      other = inMonth(d.income, month).filter((x) => x.source !== "Salary");
    const rows: any[] = [
      month === s.start
        ? ["Carried in", "Cash set aside", n(s.cash)]
        : [prev + "-28", prev + " salary paid on the 28th, after PAYE", pay(s, 28)],
      [month + "-15", prev + " salary paid on the 15th", pay(s, 15)],
      ...other.map((x) => [x.date, x.source, n(x.amount)]),
    ];
    return {
      title: "Money for " + month + " spending",
      head: ["Date", "Source", "Amount"],
      rows: [
        ...rows,
        ["", "Total to plan with", rows.reduce((a, r) => a + r[2], 0)],
        ["", month + " salary on the 28th is kept for " + addMonths(month, 1), pay(s, 28)],
      ],
    };
  };

  const sendInfo = (): SendInfo => {
    const a: any = (d.accounts ?? [])[acc] ?? {};
    const h = proj[acc]?.find((y: any) => y.month === month);
    const left = Math.max(1, n(a.months) - (proj[acc] ?? []).filter((y: any) => y.month < month && y.repayment > 0).length);
    const fridays = (from: string) => {
      const list: string[] = [],
        [y, mo] = month.split("-").map(Number);
      for (let i = 1; i <= new Date(y, mo, 0).getDate(); i++) {
        const iso = month + "-" + String(i).padStart(2, "0");
        if (new Date(y, mo - 1, i).getDay() === 5 && iso >= from) list.push(iso);
      }
      return list;
    };
    const fridaysAll = fridays(""),
      ahead = fridays(today.toLocaleDateString("en-CA"));
    const need = n(a.weekly)
      ? n(a.weekly) * fridaysAll.length
      : Math.ceil((h ? Math.min(h.opening + h.interest, h.opening / left + (h.opening * a.rate) / 100) : 0) + n(a.save));
    const paid = amt(inMonth(mineOf(d.payments, acc), month)),
      rest = Math.max(0, need - paid);
    return {
      account: acc + 1,
      need,
      paid,
      rest,
      fridayLabel: ahead.length ? "Send each Friday (" + ahead.length + " left)" : "No Fridays left",
      fridayAmount: ahead.length ? Math.ceil(rest / ahead.length) : rest,
    };
  };

  const trackerRows = (): TrackerRow[] => {
    const todayIso = today.toLocaleDateString("en-CA"),
      planned = predict(month).items,
      iso = (t: Date) => t.toLocaleDateString("en-CA");
    return cats
      .map((c): TrackerRow | null => {
        const set = amt(of(inMonth(d.budget, month), "bucket", c)),
          bgt = set || (planned.find((i) => i[0] === c)?.[1] ?? 0);
        if (!bgt) return null;
        const spentRows = of(inMonth(d.expenses, month), "category", c),
          spent = amt(spentRows),
          left = bgt - spent,
          dates = new Set(spentRows.map((x) => x.date));
        const daily = c === "Feeding" || c === "Transportation",
          avg = dates.size ? spent / dates.size : 0,
          rate = daily ? avg || n(c === "Feeding" ? s.feedDay : s.fareMax) : 0;
        if (!rate)
          return { item: c, budget: bgt, spent, left, perDay: "—", willLast: "—", status: left < 0 ? "Over budget" : "Within budget" };
        let cover = Math.max(0, Math.floor(left / rate)),
          need = 0,
          until = "",
          used = 0;
        const t = new Date([todayIso, s.fromDate || "", month + "-01"].sort().pop()! + "T12:00");
        for (
          let i = 0;
          i < 400 && (iso(t).slice(0, 7) === month || used < cover);
          i++, t.setDate(t.getDate() + 1)
        ) {
          if ((c === "Transportation" && !(t.getDay() % 6)) || dates.has(iso(t))) continue;
          if (iso(t).slice(0, 7) === month) need++;
          if (used < cover) {
            used++;
            until = iso(t);
          }
        }
        return {
          item: c,
          budget: bgt,
          spent,
          left,
          perDay: rate,
          willLast: cover + " days" + (until ? ", to " + until : ""),
          status: left < 0 ? "Over budget" : cover >= need ? "Lasts the month" : "Short by " + (need - cover) + " days",
        };
      })
      .filter(Boolean) as TrackerRow[];
  };

  const plannerInfo = (): PlannerInfo => {
    const items = predict(month).items.filter((i) => i[0] !== "Emergency savings" && i[0] !== "Personal spending");
    const spentOn = (c: string) => amt(of(inMonth(d.expenses, month), "category", c));
    const income = budgetFor(s, month) + amt(inMonth(d.income, month).filter((x) => x.source !== "Salary"));
    const planned = items.reduce((a, i) => a + i[1], 0);
    return {
      income,
      planned,
      diffLabel: income < planned ? "Short by" : "Left after plan",
      diff: Math.abs(income - planned),
      items: items.map(([l, v]) => ({
        label: l,
        planned: v,
        spent: cats.includes(l) ? spentOn(l) : "—",
        remaining: cats.includes(l) ? v - spentOn(l) : "—",
      })),
    };
  };

  const impactInfo = (): ImpactInfo => {
    const total = amt(exp),
      spent = amt(inMonth(d.expenses, month)),
      x = predict(month),
      living = x.items
        .filter((i) => cats.includes(i[0]) || d.living.some((l) => l.item === i[0]))
        .reduce((a, i) => a + i[1], 0),
      personal = (x.items.find((i) => i[0] === "Personal spending") || [0, 0])[1];
    return {
      rows: [
        ["Available cash", cash + total, cash],
        ["Net worth", assets - now.closing + total, assets - now.closing],
      ],
      stats: [
        { label: "Spent in " + month, value: spent },
        { label: "Left in living and personal plan", value: living + personal - spent },
        { label: "Expected surplus or shortfall", value: x.left - Math.max(0, spent - living) },
      ],
    };
  };

  // ---- Simulator helpers ---------------------------------------------------

  const gapInfo = () => {
    const todayIso = today.toLocaleDateString("en-CA"),
      till = (r: Row[]) => amt(r.filter((y) => y.date >= (s.cashDate || "") && y.date <= todayIso));
    let days = 0,
      w = 0;
    for (
      let t = new Date((s.fromDate > todayIso ? s.fromDate : todayIso) + "T12:00");
      s.nextPay && t.toLocaleDateString("en-CA") < s.nextPay && days < 62;
      t.setDate(t.getDate() + 1)
    ) {
      days++;
      if (t.getDay() % 6) w++;
    }
    const hand = n(s.cash) - till(d.expenses) - till(d.payments),
      feed = n(s.feedDay) * (n(s.feedDays) > 0 && n(s.feedDays) <= 23 ? w : days),
      ride =
        w *
        (s.fareBasis === "minimum"
          ? n(s.fareMin)
          : s.fareBasis === "average"
            ? (n(s.fareMin) + n(s.fareMax)) / 2
            : n(s.fareMax)),
      trip = n(s.travel),
      left = hand - feed - ride - trip;
    return {
      days,
      row: [hand, feed, ride, trip, Math.abs(left)] as number[],
      short: left < 0,
    };
  };

  const allocationRows = () => {
    const x = predict(month),
      f = pay(s, 15) / (budgetFor(s, month) || 1);
    return x.items.map(([l, v]) => [l, v - v * f, v * f, v] as Cell[]);
  };

  const borrowCheck = (): TableRows => {
    const need = n(s.principal) / 3;
    return (d.accounts ?? []).map((a: any, i: number) => {
      let v = n(a.savings);
      const mine = mineOf(d.coop, i);
      for (let k = s.start; k < s.loanStart; k = addMonths(k, 1)) {
        const r = inMonth(mine, k),
          [yr, mo] = k.split("-").map(Number);
        let fri = 0;
        for (let j = new Date(yr, mo, 0).getDate(); j > 0; j--)
          if (new Date(yr, mo - 1, j).getDay() === 5) fri++;
        if (r.length) v += sum(r, "savings") - r.filter((x) => n(x.savings) > 0).length * s.tax;
        else if (n(a.save)) v += n(a.save) - s.tax * fri;
      }
      const ok = !(n(a.loan) > 0) || proj[i].some((y: any) => y.month < s.loanStart && y.repayment > 0);
      return [
        "Account " + (i + 1),
        v,
        v * 3,
        ok ? "Met" : "Needs a month of repayment first",
        !(s.principal > 0)
          ? "Enter a loan amount"
          : !ok
            ? "No"
            : v * 3 >= s.principal
              ? "Yes"
              : "No, save " + money(need - v) + " more",
      ];
    });
  };

  const forecast = () => {
    const a = predict(month, false),
      b = predict(month, true),
      get = (p: { items: [string, number][] }, l: string) => p.items.find((i) => i[0] === l)?.[1] ?? 0;
    const labels = [...new Set([...a.items, ...b.items].map((i) => i[0]))];
    s.until ||= addMonths(s.start, 11);
    const count = Math.min(
      120,
      Math.max(
        1,
        (+s.until.slice(0, 4) - +s.start.slice(0, 4)) * 12 + +s.until.slice(5) - +s.start.slice(5) + 1
      )
    );
    let sa = 0,
      sb = 0,
      w = 0,
      ea = 0,
      eb = 0,
      co = (d.accounts ?? []).reduce((t: number, c: any) => t + n(c.savings), 0);
    const rows = Array.from({ length: count }, (_, i) => {
      const m = addMonths(s.start, i),
        x = predict(m, false),
        y = predict(m, true),
        [yr, mo] = m.split("-").map(Number);
      let fri = 0;
      for (let k = new Date(yr, mo, 0).getDate(); k > 0; k--)
        if (new Date(yr, mo - 1, k).getDay() === 5) fri++;
      ea += get(x, "Emergency savings");
      eb += get(y, "Emergency savings");
      co += (d.accounts ?? []).reduce((t: number, c: any, j: number) => {
        const v = Math.max(n(c.save), sum(inMonth(mineOf(d.coop, j), m), "savings"));
        return t + (v ? v - s.tax * fri : 0);
      }, 0);
      sa += Math.min(0, x.left);
      sb += Math.min(0, y.left);
      w += m >= "2027-02" ? wed : 0;
      return [m, x.left, y.left, ea, eb, co];
    });
    const held = d.goals.reduce((t, g) => t + n(g.balance) + sum(d.goalLog.filter((l) => l.goal === g.goal), "amount"), 0);
    const totals: TableRows = [
      ["Cooperative savings", co, co],
      ["Emergency savings", ea, eb],
      ["Joint wedding (my share)", w, w],
      ["Goal savings already held", held, held],
      ["Total saved", co + ea + w + held, co + eb + w + held],
      ["Shortfalls to cover", -sa, -sb],
      ["Net after shortfalls", co + ea + w + held + sa, co + eb + w + held + sb],
    ];
    const allocCompare: TableRows = [
      ...labels.map((l) => [l, get(a, l), get(b, l), get(b, l) - get(a, l)] as Cell[]),
      ["Surplus or shortfall", a.left, b.left, b.left - a.left],
    ];
    return { until: s.until, count, totals, allocCompare, rows };
  };

  // ---- Scenarios ------------------------------------------------------------

  const scenarioRows = () => {
    const times = (p: any) => {
      if (p.freq === "Once") return 1;
      let c = 0;
      const dayNum = +p.from.slice(8);
      for (
        let t = new Date(p.from + "T12:00"), i = 0;
        t.toLocaleDateString("en-CA") <= p.to && i < 3700;
        t.setDate(t.getDate() + 1), i++
      ) {
        const w = t.getDay();
        if (
          p.freq === "Every day" ||
          (p.freq === "Weekdays" && w % 6) ||
          (p.freq === "Fridays" && w === 5) ||
          (p.freq === "Monthly" && t.getDate() === dayNum)
        )
          c++;
      }
      return c;
    };
    const rows = (d.plan ?? []).map((p) => ({ ...p, times: times(p), total: times(p) * n(p.amount) }));
    const names = [...new Set(rows.map((p) => p.scn))];
    const compare: TableRows = names.map((k) => {
      const r = rows.filter((p) => p.scn === k);
      const ai = sum(r.filter((p) => p.dir === "Money in"), "total"),
        bo = sum(r.filter((p) => p.dir === "Money out"), "total");
      return [k, ai, bo, ai - bo];
    });
    const detail: TableRows = rows.map((p) => [p.scn, p.name, String(p.times), p.total]);
    return { compare, detail, rows };
  };

  return {
    d,
    s,
    today,
    month,
    period,
    year,
    end,
    acc,
    books,
    book,
    all,
    now,
    opening,
    mineOf,
    upTo,
    of,
    amt,
    mine,
    hers,
    shared,
    fund,
    goalBal,
    goals,
    cash,
    pending,
    assets,
    netWorth: assets - now.closing,
    exp,
    budget,
    byCat,
    proj,
    neu,
    due,
    debt,
    wed,
    fare,
    predict,
    plan,
    payday,
    paydayDate,
    expectedMoney,
    sendInfo,
    trackerRows,
    plannerInfo,
    impactInfo,
    gapInfo,
    allocationRows,
    borrowCheck,
    forecast,
    scenarioRows,
  };
}

export type Engine = ReturnType<typeof createEngine>;
