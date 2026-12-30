import { usePlanner } from "../store.tsx";
import { inMonth } from "../lib/finance.ts";
import { cats } from "../lib/data.ts";
import { CrudCard } from "../components/Crud.tsx";
import { Bars, DataTable, Section, SettingsCard, StatGrid } from "../components/ui.tsx";

export default function Expenses() {
  const { engine: e, d } = usePlanner();
  const { s, month, period } = e;
  const tracker = e.trackerRows();
  const info = e.plannerInfo();
  const impact = e.impactInfo();

  const expenseRows = inMonth(d.expenses, period);
  const depositRows = inMonth(d.payments, period).map((p) => [
    "Account " + ((p.acc ?? 0) + 1),
    p.date,
    p.note ?? "",
    Number(p.amount),
  ]);

  const dailySpend: [string, number][] = [...new Set(e.exp.map((x) => x.date))]
    .sort()
    .map((x) => [x, e.amt(e.of(e.exp, "date", x))] as [string, number]);

  const plannerFields = [
    { key: "feedDay", label: "Daily feeding" },
    { key: "fareMax", label: "Highest daily fare" },
    { key: "m:Internet and subscriptions", label: "Internet (monthly)" },
    ...cats
      .slice(2)
      .filter((c) => c !== "Internet and subscriptions")
      .map((c) => ({ key: "m:" + c, label: c + " (monthly)" })),
  ];

  return (
    <div className="space-y-4">
      <Section title={"Budget tracker for " + month}>
        <DataTable
          head={["Item", "Budget", "Spent", "Left", "Per day", "Will last", "Status"]}
          rows={tracker.map((t) => [t.item, t.budget, t.spent, t.left, t.perDay, t.willLast, t.status])}
        />
      </Section>

      <SettingsCard fields={plannerFields} />
      <StatGrid
        stats={[
          { label: "Expected money", value: info.income },
          { label: "Planned spending", value: info.planned },
          { label: info.diffLabel, value: info.diff },
        ]}
      />
      <Section title={"My plan for " + month}>
        <DataTable
          head={["Item", "Planned", "Spent so far", "Remaining"]}
          rows={info.items.map((i) => [i.label, i.planned, i.spent, i.remaining])}
        />
      </Section>

      <CrudCard
        collection="expenses"
        title="Daily expenses"
        fields={[
          { key: "date", label: "Date", type: "date" },
          {
            key: "category",
            label: "Category",
            type: "select",
            options: [...cats, ...[1, 2, 3].map((i) => "Cooperative deposit: Account " + i)],
          },
          { key: "amount", label: "Amount", type: "number" },
          { key: "note", label: "What was it for?" },
        ]}
        rows={expenseRows}
      />

      <Section title="Cooperative deposits (edit these under Cooperative)">
        <DataTable head={["Account", "Date", "What for", "Amount"]} rows={depositRows} />
      </Section>

      <Section title="Effect of your spending">
        <DataTable head={["Measure", "Without it", "With it"]} rows={impact.rows} />
      </Section>
      <StatGrid stats={impact.stats} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Daily spending" data={dailySpend} />
        <Bars title="By category" data={e.byCat} />
      </div>
    </div>
  );
}
