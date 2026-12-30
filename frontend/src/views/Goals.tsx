import { usePlanner } from "../store.tsx";
import { inMonth, n } from "../lib/finance.ts";
import { CrudCard } from "../components/Crud.tsx";
import { DataTable, Section } from "../components/ui.tsx";

export default function Goals() {
  const { engine: e, d } = usePlanner();
  const { period } = e;

  return (
    <div className="space-y-4">
      <CrudCard
        collection="goals"
        title="Goals (cooperative and wedding have their own ledgers)"
        fields={[
          { key: "goal", label: "Goal" },
          { key: "target", label: "Target", type: "number" },
          { key: "balance", label: "Opening balance", type: "number" },
          { key: "monthly", label: "Monthly plan", type: "number" },
          { key: "date", label: "Target date", type: "date" },
        ]}
        rows={d.goals}
      />
      <CrudCard
        collection="goalLog"
        title="Contribution history"
        fields={[
          { key: "date", label: "Date", type: "date" },
          { key: "goal", label: "Goal", type: "select", options: () => d.goals.map((g) => g.goal) },
          { key: "amount", label: "Amount", type: "number" },
        ]}
        rows={inMonth(d.goalLog, period)}
      />
      <Section title="Progress">
        <DataTable
          head={["Goal", "Current", "Complete"]}
          rows={d.goals.map((g) => [
            g.goal,
            e.goalBal(g),
            n(g.target) ? Math.round((100 * e.goalBal(g)) / n(g.target)) + "%" : "Set a target",
          ])}
        />
      </Section>
    </div>
  );
}
