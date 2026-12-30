import { usePlanner } from "../store.tsx";
import { CrudCard } from "../components/Crud.tsx";
import { DataTable, Section } from "../components/ui.tsx";

export default function Scenarios() {
  const { engine: e, d } = usePlanner();
  const { compare, detail } = e.scenarioRows();

  return (
    <div className="space-y-4">
      <Section title="Compare scenarios">
        <DataTable head={["Scenario", "Money in", "Money out", "Left over (negative is short)"]} rows={compare} />
      </Section>
      <CrudCard
        collection="plan"
        title="Scenario items"
        fields={[
          { key: "scn", label: "Scenario name" },
          { key: "name", label: "Item" },
          { key: "dir", label: "Type", type: "select", options: ["Money out", "Money in"] },
          { key: "amount", label: "Amount", type: "number" },
          { key: "freq", label: "How often", type: "select", options: ["Once", "Every day", "Weekdays", "Fridays", "Monthly"] },
          { key: "from", label: "From", type: "date" },
          { key: "to", label: "To", type: "date", optional: true },
        ]}
        rows={d.plan ?? []}
      />
      <Section title="How each total is worked out">
        <DataTable head={["Scenario", "Item", "Times", "Total"]} rows={detail} />
      </Section>
    </div>
  );
}
