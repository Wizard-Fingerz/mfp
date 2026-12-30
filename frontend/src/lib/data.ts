import type { Row } from "./finance.ts";

let i = 0;
const r = (o: object) => ({ id: "s" + i++, ...o }) as Row;

export const cats = [
  "Feeding",
  "Transportation",
  "Groceries",
  "Electricity",
  "Water",
  "Internet and subscriptions",
  "Household supplies",
  "Personal care",
  "Healthcare",
  "Education",
  "Family support",
  "Entertainment",
  "Miscellaneous",
];

export const buckets = [
  "Feeding",
  "Transportation",
  "Accommodation",
  "Utilities",
  "Existing loan repayments",
  "New loan repayments",
  "Cooperative savings",
  "Wedding savings",
  "Personal wedding obligations",
  "Emergency savings",
  "Personal spending",
];

export const seed = {
  settings: {
    salary: 350000,
    rate: 1,
    tax: 20,
    rounding: "kobo",
    loan: 300000,
    savings: 0,
    start: "2027-01",
    cash: 0,
    target: 40000,
    myShare: 50,
    principal: 800000,
    term: 8,
    method: "equal",
    payment: 105000,
    extra: 0,
    loanStart: "2027-02",
    coopSave: 10000,
    existingMonths: 4,
  } as Record<string, any>,
  // SAMPLE transactions: replace with real records.
  income: [
    r({ date: "2027-01-15", source: "Salary", amount: 175000 }),
    r({ date: "2027-01-28", source: "Salary", amount: 175000 }),
  ],
  expenses: [
    r({ date: "2027-01-04", category: "Feeding", amount: 5000, note: "sample" }),
    r({ date: "2027-01-05", category: "Transportation", amount: 2500, note: "sample" }),
  ],
  payments: [
    r({ date: "2027-01-15", amount: 50000, note: "sample" }),
    r({ date: "2027-01-29", amount: 45000, note: "sample" }),
  ],
  coop: [
    r({ date: "2027-01-15", loan: 40000, savings: 10000, posted: 3000, note: "sample" }),
    r({ date: "2027-01-29", loan: 40000, savings: 5000, posted: "", note: "sample" }),
  ],
  budget: [
    ["Feeding", 75000, 75000],
    ["Transportation", 25000, 25000],
    ["Existing loan repayments", 40000, 40000],
    ["Cooperative savings", 10000, 10000],
    ["Wedding savings", 10000, 10000],
  ].flatMap(([bucket, a, b]) => [
    r({ date: "2027-01-15", bucket, amount: a }),
    r({ date: "2027-01-28", bucket, amount: b }),
  ]),
  joint: [
    r({ date: "2027-01-28", type: "My contribution", amount: 20000 }),
    r({ date: "2027-01-28", type: "Fiancée contribution", amount: 20000 }),
  ],
  personal: ["Traditional marriage obligations", "Bride price", "Family-related expenses", "Wedding attire"].map(
    (item) => r({ date: "2027-01-01", item, target: 0, paid: 0 })
  ),
  goals: ["Emergency fund", "Rent and accommodation", "General savings"].map((goal) =>
    r({ date: "2027-12-31", goal, target: 0, balance: 0, monthly: 0 })
  ),
  // Contribution history for goals
  goalLog: [] as Row[],
  // Moving costs and monthly costs: enter your own estimates
  moving: ["Rent", "Agency fees", "Legal fees", "Caution deposit", "Moving expenses", "Household setup"].map(
    (item) => r({ item, amount: 0 })
  ),
  living: [
    ["Feeding", 150000, 110000],
    ["Transportation", 50000, 15000],
    ["Utilities", 0, 10000],
    ["Other household", 0, 10000],
  ].map(([item, before, after]) => r({ item, before, after })),
};

export type PlannerData = typeof seed & {
  accounts?: any[];
  plan?: any[];
  sims?: any[];
  cleared?: boolean;
  fix1?: boolean;
  fix2?: boolean;
  fix3?: boolean;
  fix5?: boolean;
};
