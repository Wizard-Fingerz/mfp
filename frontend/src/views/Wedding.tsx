import { usePlanner } from "../store.tsx";
import { inMonth, sum } from "../lib/finance.ts";
import { CrudCard } from "../components/Crud.tsx";
import { Section, SettingsCard, StatGrid } from "../components/ui.tsx";

export default function Wedding() {
  const { engine: e, d } = usePlanner();
  const { period } = e;

  const jointRows = inMonth(d.joint, period);
  const personalRows = inMonth(d.personal, period);

  return (
    <div className="space-y-4">
      <SettingsCard
        fields={[
          { key: "target", label: "Joint monthly target" },
          { key: "myShare", label: "My share %" },
        ]}
      />
      <StatGrid
        stats={[
          { label: "My contributions", value: e.mine },
          { label: "Fiancée contributions", value: e.hers },
          { label: "Shared expenses", value: e.shared },
          { label: "Fund remaining", value: e.fund },
        ]}
      />
      <CrudCard
        collection="joint"
        title="Joint fund"
        fields={[
          { key: "date", label: "Date", type: "date" },
          {
            key: "type",
            label: "Type",
            type: "select",
            options: ["My contribution", "Fiancée contribution", "Shared expense"],
          },
          { key: "amount", label: "Amount", type: "number" },
        ]}
        rows={jointRows}
      />
      <CrudCard
        collection="personal"
        title="My individual obligations"
        fields={[
          { key: "date", label: "Date", type: "date" },
          { key: "item", label: "Obligation" },
          { key: "target", label: "Budget", type: "number" },
          { key: "paid", label: "Paid", type: "number" },
        ]}
        rows={personalRows}
      />
      <StatGrid
        stats={[{ label: "Individual still to pay", value: sum(d.personal, "target") - sum(d.personal, "paid") }]}
      />
    </div>
  );
}
