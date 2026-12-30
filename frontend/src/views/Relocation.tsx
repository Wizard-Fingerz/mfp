import { usePlanner } from "../store.tsx";
import { sum } from "../lib/finance.ts";
import { CrudCard } from "../components/Crud.tsx";
import { StatGrid } from "../components/ui.tsx";

export default function Relocation() {
  const { engine: e, d } = usePlanner();
  const before = sum(d.living, "before"),
    after = sum(d.living, "after"),
    moving = sum(d.moving, "amount");

  return (
    <div className="space-y-4">
      <StatGrid
        stats={[
          { label: "Monthly now", value: before },
          { label: "Monthly after", value: after },
          { label: "Monthly saving", value: before - after },
          { label: "Moving cost", value: moving },
          { label: "Months to recover", value: before > after ? String(Math.ceil(moving / (before - after))) : "Never" },
        ]}
      />
      <CrudCard
        collection="living"
        title="Monthly costs"
        fields={[
          { key: "item", label: "Item" },
          { key: "before", label: "Before", type: "number" },
          { key: "after", label: "After", type: "number" },
        ]}
        rows={d.living}
      />
      <CrudCard
        collection="moving"
        title="Moving costs"
        fields={[
          { key: "item", label: "Item" },
          { key: "amount", label: "Amount", type: "number" },
        ]}
        rows={d.moving}
      />
    </div>
  );
}
