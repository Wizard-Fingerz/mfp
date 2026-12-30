import { useState, type ReactNode } from "react";
import { money } from "../lib/format.ts";
import { usePlanner } from "../store.tsx";
import type { StatVM } from "../lib/engine.ts";

export function Section({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>}
      {children}
    </section>
  );
}

export function StatGrid({ stats }: { stats: StatVM[] }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {stats.map((s, i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">{s.label}</div>
          <div className="mt-1 truncate text-lg font-semibold text-slate-900" title={typeof s.value === "number" ? money(s.value) : String(s.value)}>
            {typeof s.value === "number" ? money(s.value) : s.value}
          </div>
        </div>
      ))}
    </div>
  );
}

export function cell(c: any): ReactNode {
  if (typeof c === "number") return money(c);
  return c as ReactNode;
}

export function DataTable({ head, rows }: { head: string[]; rows: any[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-3 py-2 font-medium text-slate-500">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={head.length} className="px-3 py-4 text-slate-400">
                No records for this period.
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                {r.map((c, j) => (
                  <td key={j} className="whitespace-nowrap px-3 py-2">
                    {cell(c)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Bars({ title, data }: { title: string; data: [string, number][] }) {
  const max = Math.max(1, ...data.map((x) => Math.abs(x[1])));
  return (
    <Section title={title}>
      {data.length === 0 ? (
        <p className="text-sm text-slate-400">Nothing to chart yet.</p>
      ) : (
        data.map(([label, value], i) => (
          <div key={i} className="mb-2 grid grid-cols-[7rem_1fr_auto] items-center gap-2 text-sm">
            <span className="truncate text-slate-600" title={label}>{label}</span>
            <span className="h-2.5 overflow-hidden rounded bg-slate-100">
              <span
                className="block h-full rounded bg-emerald-600"
                style={{ width: `${(Math.abs(value) / max) * 100}%` }}
              />
            </span>
            <span className="whitespace-nowrap text-slate-700">{money(value)}</span>
          </div>
        ))
      )}
    </Section>
  );
}

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 transition-shadow";

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-36 flex-1 flex-col gap-1.5 text-xs font-medium text-slate-600 ${className}`}>
      {label}
      {children}
    </label>
  );
}

export const inputClass = inputCls;

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function Button({
  children,
  onClick,
  variant = "primary",
  type = "button",
  className = "",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger";
  type?: "button" | "submit";
  className?: string;
  disabled?: boolean;
}) {
  const styles =
    variant === "primary"
      ? "bg-emerald-700 text-white hover:bg-emerald-800"
      : variant === "danger"
        ? "border-red-300 text-red-700 hover:bg-red-50"
        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`cursor-pointer rounded-lg border border-transparent px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** Two-tap confirm button — first click arms, second executes. */
export function ConfirmButton({
  label,
  confirmLabel = "Tap again to confirm",
  onConfirm,
  variant = "ghost",
}: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  variant?: "primary" | "ghost" | "danger";
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      variant={armed ? "danger" : variant}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? confirmLabel : label}
    </Button>
  );
}

export interface SettingField {
  key: string;
  label: string;
  type?: "number" | "text" | "select" | "month" | "date";
  options?: string[];
}

/** Settings card: uncontrolled inputs committed on blur/change, like the original. */
export function SettingsCard({ title = "Settings", fields }: { title?: string; fields: SettingField[] }) {
  const { d, setSetting } = usePlanner();
  return (
    <Section title={title}>
      <div className="flex flex-wrap gap-3">
        {fields.map((f) => {
          const val = d.settings[f.key];
          const numeric = f.type === "number" || f.type === undefined;
          const common = {
            key: `${f.key}:${JSON.stringify(val)}`,
            defaultValue: val ?? "",
            onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
              setSetting(f.key, e.target.value, numeric),
          };
          return (
            <Field key={f.key} label={f.label} className="min-w-32">
              {f.type === "select" ? (
                <SelectInput {...common} onChange={(e) => setSetting(f.key, e.target.value, false)}>
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </SelectInput>
              ) : (
                <TextInput
                  {...common}
                  type={f.type === "month" ? "month" : f.type === "date" ? "date" : numeric ? "number" : "text"}
                  min={numeric ? 0 : undefined}
                  step={numeric ? "any" : undefined}
                  onChange={
                    f.type === "month" || f.type === "date"
                      ? (e) => setSetting(f.key, e.target.value, false)
                      : undefined
                  }
                />
              )}
            </Field>
          );
        })}
      </div>
    </Section>
  );
}
