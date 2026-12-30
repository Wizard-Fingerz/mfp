import { usePlanner } from "../store.tsx";
import { inMonth, sum } from "../lib/finance.ts";
import { budgetFor, pay } from "../lib/normalize.ts";
import { money } from "../lib/format.ts";
import { buckets } from "../lib/data.ts";
import { CrudCard } from "../components/Crud.tsx";
import { DataTable, Section, SettingsCard, StatGrid } from "../components/ui.tsx";

export default function Budget() {
  const { engine: e, d } = usePlanner();
  const { s, month, period, year } = e;
  const expected = e.expectedMoney();
  const planned = e.predict(month).items;

  const incomeRows = inMonth(d.income, period);
  const budgetRows = inMonth(d.budget, period);

  const plannedActual = buckets.map((b) => [
    b,
    (b === "Feeding" || b === "Transportation") && !year && planned.some((i) => i[0] === b)
      ? planned.find((i) => i[0] === b)![1]
      : e.amt(e.of(budgetRows, "bucket", b)),
    b === "Feeding" || b === "Transportation"
      ? e.amt(e.of(e.exp, "category", b))
      : b === "Cooperative savings"
        ? sum(inMonth(d.coop, period), "savings")
        : "See its ledger",
  ]);

  const unallocated = (year ? (s.salary - s.paye) * 12 : budgetFor(s, month)) - e.amt(budgetRows);

  return (
    <div className="space-y-4">
      <Section title={expected.title}>
        <DataTable head={expected.head} rows={expected.rows} />
      </Section>
      <p className="text-sm text-slate-600">
        Take-home: {money(pay(s, 15))} on the 15th and {money(pay(s, 28))} on the 28th, after PAYE.
      </p>
      <SettingsCard
        fields={[
          { key: "salary", label: "Gross monthly salary" },
          { key: "paye", label: "PAYE (taken from the 28th)" },
          { key: "cash", label: "Opening cash" },
        ]}
      />
      <CrudCard
        collection="income"
        title="Income"
        fields={[
          { key: "date", label: "Date", type: "date" },
          { key: "source", label: "Source" },
          { key: "amount", label: "Amount", type: "number" },
        ]}
        rows={incomeRows}
      />
      <CrudCard
        collection="budget"
        title="Instalment allocations (15th or 28th)"
        fields={[
          { key: "date", label: "Pay date", type: "date" },
          { key: "bucket", label: "Allocation", type: "select", options: buckets },
          { key: "amount", label: "Amount", type: "number" },
        ]}
        rows={budgetRows}
      />
      <Section title="Planned and actual">
        <DataTable head={["Allocation", "Planned", "Actual"]} rows={plannedActual} />
      </Section>
      <StatGrid stats={[{ label: "Unallocated", value: unallocated }]} />
    </div>
  );
}
