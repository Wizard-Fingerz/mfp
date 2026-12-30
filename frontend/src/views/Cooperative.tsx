import { useState } from "react";
import { usePlanner } from "../store.tsx";
import { inMonth } from "../lib/finance.ts";
import { CrudCard } from "../components/Crud.tsx";
import { Button, DataTable, Field, Section, SettingsCard, StatGrid, TextInput } from "../components/ui.tsx";

export default function Cooperative() {
  const { engine: e, d, ui, setUi, say, setAccText, setAccNum } = usePlanner();
  const { s, month, period, acc } = e;
  const a: any = d.accounts?.[acc] ?? {};
  const send = e.sendInfo();
  const [copied, setCopied] = useState(false);

  const payments = inMonth(e.mineOf(d.payments, acc), period);
  const coopRows = inMonth(e.mineOf(d.coop, acc), period);

  const recon = e.book.map((b: any) => {
    const p = e.amt(inMonth(e.mineOf(d.payments, acc), b.month));
    const x = p - b.repayment - b.credit;
    return [
      b.month,
      p,
      b.repayment,
      b.credit,
      x,
      !p && !b.repayment && !b.credit ? "No entries" : x > 0 ? "Missing ledger credit" : x < 0 ? "Missing payment record" : "Matched",
    ];
  });

  const copyNo = () => {
    const v = a.acno;
    if (!v) return say("Enter the account number first.");
    const fallback = () => say("Press and hold the number to copy it.");
    if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => { setCopied(true); say("Copied"); setTimeout(() => setCopied(false), 2000); }, fallback);
    else fallback();
  };

  const accField = (key: string, label: string, numeric = false) => (
    <Field key={key} label={label} className="min-w-36">
      <TextInput
        key={`${key}:${a[key] ?? ""}`}
        type={numeric ? "number" : "text"}
        min={numeric ? 0 : undefined}
        step={numeric ? "any" : undefined}
        defaultValue={a[key] ?? ""}
        onBlur={(ev) => (numeric ? setAccNum(key, ev.target.value) : setAccText(key, ev.target.value))}
      />
    </Field>
  );

  return (
    <div className="space-y-4">
      <Section title="Cooperative account">
        <div className="mb-4 flex gap-2">
          {[0, 1, 2].map((i) => (
            <Button
              key={i}
              variant={i === acc ? "primary" : "ghost"}
              onClick={() => setUi({ acc: i })}
            >
              Account {i + 1}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          {accField("loan", "Loan balance at start", true)}
          {accField("savings", "Savings at start", true)}
          {accField("rate", "Monthly interest %", true)}
          {accField("months", "Repayment months left", true)}
          {accField("save", "Monthly savings", true)}
        </div>
      </Section>

      <Section title={"Where to send: account " + send.account}>
        <div className="mb-4 flex flex-wrap gap-3">
          {accField("bank", "Bank")}
          {accField("acname", "Account name")}
          {accField("acno", "Account number")}
          {accField("weekly", "Fixed weekly amount (optional)", true)}
          <Button variant="ghost" onClick={copyNo}>
            {copied ? "Copied" : "Copy account number"}
          </Button>
        </div>
        <StatGrid
          stats={[
            { label: "To send in " + month, value: send.need },
            { label: "Sent so far", value: send.paid },
            { label: "Still to send", value: send.rest },
            { label: send.fridayLabel, value: send.fridayAmount },
          ]}
        />
      </Section>

      <SettingsCard
        fields={[
          { key: "start", label: "Passbook start", type: "month" },
          { key: "tax", label: "Tax per deposit" },
          { key: "rounding", label: "Rounding", type: "select", options: ["kobo", "naira", "floor"] },
        ]}
      />

      <CrudCard
        collection="payments"
        title="My payment records"
        fields={[
          { key: "date", label: "Date", type: "date" },
          { key: "amount", label: "Paid", type: "number" },
          { key: "note", label: "Note", optional: true },
        ]}
        rows={payments}
      />

      <CrudCard
        collection="coop"
        title="Cooperative's actual allocation"
        fields={[
          { key: "date", label: "Date", type: "date" },
          { key: "loan", label: "Loan credit", type: "number" },
          { key: "savings", label: "Savings credit", type: "number" },
          { key: "posted", label: "Posted interest", type: "number", optional: true },
          { key: "note", label: "Allocation notes", optional: true },
        ]}
        rows={coopRows}
      />

      <Section title="Passbook: loans">
        <DataTable
          head={["Month", "Opening", "Estimate", "Interest used", "Source", "Repayment", "Closing"]}
          rows={e.book.map((b: any) => [
            b.month, b.opening, b.estimate, b.interest, b.actual ? "Posted" : "Estimated", b.repayment, b.closing,
          ])}
        />
      </Section>

      <Section title="Passbook: shares and savings">
        <DataTable
          head={["Month", "Opening", "Credits", "Tax", "Closing"]}
          rows={e.book.map((b: any) => [b.month, b.savingsOpening, b.credit, b.tax, b.savingsClosing])}
        />
      </Section>

      <Section title="Reconciliation">
        <DataTable
          head={["Month", "My payments", "Loan credit", "Savings credit", "Difference", "Status"]}
          rows={recon}
        />
      </Section>
    </div>
  );
}
