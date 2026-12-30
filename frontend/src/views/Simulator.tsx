import { useState } from "react";
import { usePlanner } from "../store.tsx";
import { cats } from "../lib/data.ts";
import { money } from "../lib/format.ts";
import { Button, ConfirmButton, DataTable, Field, Section, SettingsCard, StatGrid, TextInput } from "../components/ui.tsx";

export default function Simulator() {
  const { engine: e, d, saveSim, loadSim, deleteSim, ui } = usePlanner();
  const { s, month } = e;
  const [simName, setSimName] = useState("");
  const x = e.predict(month);
  const gap = e.gapInfo();
  const fc = e.forecast();

  const warnings = [
    ...(d.accounts ?? []).map((a: any, i: number) =>
      a.loan > 0 && !(a.months > 0)
        ? `Account ${i + 1} has a loan but no "Repayment months left". Add it under Cooperative so the repayment is included.`
        : null
    ),
    ...(month < s.start ? [`Loans are predicted from ${s.start}. Choose that month or later at the top.`] : []),
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Section title="Saved simulations">
        <form
          className="mb-4 flex flex-wrap items-end gap-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            saveSim(simName, month, x.left);
            setSimName("");
          }}
        >
          <Field label="Name" className="min-w-48">
            <TextInput
              placeholder="e.g. With 800k loan"
              value={simName}
              onChange={(ev) => setSimName(ev.target.value)}
            />
          </Field>
          <Button type="submit">Save this simulation</Button>
        </form>
        <DataTable
          head={["Name", "Month", "Surplus or shortfall", ""]}
          rows={(d.sims ?? []).map((m: any) => [
            m.name,
            m.month,
            money(m.left),
            <span key="act" className="flex gap-2">
              <ConfirmButton label="Load" confirmLabel="Replace figures?" onConfirm={() => loadSim(m.id)} />
              <ConfirmButton label="Delete" confirmLabel="Sure?" variant="danger" onConfirm={() => deleteSim(m.id)} />
            </span>,
          ])}
        />
      </Section>

      {warnings.map((w, i) => (
        <div key={i} className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {w}
        </div>
      ))}

      <SettingsCard
        fields={[
          { key: "salary", label: "Gross monthly salary" },
          { key: "paye", label: "PAYE (taken from the 28th)" },
          { key: "share15", label: "% paid on the 15th" },
          { key: "emergency", label: "Share of surplus to emergency %" },
          { key: "oblig", label: "Monthly wedding obligations" },
          { key: "newLoan", label: "Include proposed loan", type: "select", options: ["yes", "no"] },
        ]}
      />

      <div className={`rounded-xl border p-4 text-center text-lg font-semibold ${x.left < 0 ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
        {month}: {x.left < 0 ? "short by " + money(-x.left) : "surplus of " + money(x.left) + " after commitments"}
      </div>

      <SettingsCard
        fields={[
          { key: "fareMin", label: "Lowest daily fare (to and from)" },
          { key: "fareMax", label: "Highest daily fare (to and from)" },
          { key: "fareMinAfter", label: "Lowest after moving" },
          { key: "fareMaxAfter", label: "Highest after moving" },
          { key: "days", label: "Working days (0 = count weekdays)" },
          { key: "fareBasis", label: "Plan using", type: "select", options: ["maximum", "average", "minimum"] },
        ]}
      />

      <Section title={"Transport for " + month}>
        <DataTable
          head={["Working days", "At lowest fare", "At highest fare", "Planned"]}
          rows={[[String(e.fare(month).days), e.fare(month).min, e.fare(month).max, e.fare(month).plan]]}
        />
      </Section>

      <SettingsCard
        fields={[
          { key: "feedDay", label: "Daily feeding" },
          { key: "feedAfter", label: "Daily feeding after moving" },
          { key: "feedDays", label: "Feeding days (0 = every day)" },
          ...cats.slice(2).map((c) => ({ key: "m:" + c, label: c + " (monthly)" })),
        ]}
      />

      <Section title={"Automatic allocation for " + month}>
        <DataTable
          head={["Allocation", month === s.start ? "Carried cash" : "Last 28th", "15th", "Month"]}
          rows={e.allocationRows()}
        />
      </Section>

      <Section title="Predicted loans">
        <DataTable
          head={["Account", "Start of month", "Repayment", "After"]}
          rows={e.proj.map((r: any, i: number) => {
            const h = r.find((y: any) => y.month === month);
            return ["Account " + (i + 1), h?.opening ?? 0, h?.repayment ?? 0, h?.closing ?? 0];
          })}
        />
      </Section>

      <Section title={"Can you borrow in " + s.loanStart + "? (3 times savings)"}>
        <DataTable
          head={["Account", "Savings by then", "Borrowing limit", "Repayment rule", "Covers your loan?"]}
          rows={e.borrowCheck()}
        />
      </Section>

      <SettingsCard fields={[{ key: "until", label: "Forecast up to", type: "month" }]} />
      <Section title={"Total savings by " + fc.until + " (" + fc.count + " months)"}>
        <DataTable head={["Savings", "Without loan", "With loan"]} rows={fc.totals} />
      </Section>
      <Section title={"Your allocation with the new loan: " + month}>
        <DataTable head={["Allocation", "Without loan", "With loan", "Change"]} rows={fc.allocCompare} />
      </Section>
      <Section title="Savings forecast">
        <DataTable
          head={["Month", "Left without loan", "Left with loan", "Emergency saved without", "Emergency saved with", "Cooperative savings"]}
          rows={fc.rows}
        />
      </Section>

      <Section title="Proposed loan (estimate)">
        <DataTable head={["Month", "Opening", "Interest", "Repayment", "Closing"]} rows={e.neu.map((y: any) => [y.month, y.opening, y.interest, y.repayment, y.closing])} />
      </Section>
      <Section title="Month by month">
        <DataTable head={["Month", "Current loans", "New loan", "Left over"]} rows={e.plan} />
      </Section>

      <Section title={"Until your next salary (" + gap.days + " days)"}>
        <SettingsCard
          fields={[
            { key: "cash", label: "Cash set aside" },
            { key: "fromDate", label: "Spending from", type: "date" },
            { key: "travel", label: "Travel fare to Lagos" },
            { key: "cashDate", label: "Counted on", type: "date" },
            { key: "nextPay", label: "Next salary date", type: "date" },
          ]}
        />
        <DataTable
          head={["Cash", "Feeding", "Transport", "Travel", gap.short ? "Short by" : "Left over"]}
          rows={[gap.row]}
        />
      </Section>
    </div>
  );
}
