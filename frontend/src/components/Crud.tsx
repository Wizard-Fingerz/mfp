import { useState } from "react";
import type { Row } from "../lib/finance.ts";
import { usePlanner } from "../store.tsx";
import { Button, ConfirmButton, DataTable, Field, Section, SelectInput, TextInput, inputClass } from "./ui.tsx";
import { money } from "../lib/format.ts";

export interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "month";
  options?: string[] | (() => string[]);
  optional?: boolean;
}

interface Props {
  collection: string;
  title: string;
  fields: FieldDef[];
  rows: Row[];
  /** extra content rendered under the form (e.g. helper notes) */
  children?: React.ReactNode;
}

const inputType = (t?: string) => (t === "number" ? "number" : t === "date" ? "date" : t === "month" ? "month" : "text");

export function CrudCard({ collection, title, fields, rows, children }: Props) {
  const { saveRow, deleteRow, say } = usePlanner();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const editing = editingId ? rows.find((r) => r.id === editingId) : undefined;

  const startEdit = (row: Row) => {
    setEditingId(row.id);
    setValues(
      Object.fromEntries(fields.map((f) => [f.key, row[f.key] == null ? "" : String(row[f.key])]))
    );
    setError("");
  };

  const reset = () => {
    setEditingId(null);
    setValues({});
    setError("");
  };

  const submit = () => {
    for (const f of fields) {
      const v = values[f.key] ?? "";
      if (!f.optional && v.trim() === "") {
        setError(`Please fill in: ${f.label}`);
        return;
      }
      if (f.type === "number" && v.trim() !== "" && isNaN(Number(v))) {
        setError(`Please enter a number for: ${f.label}`);
        return;
      }
    }
    const err = saveRow(collection, values, editingId ?? undefined);
    if (err) {
      setError(err);
      say(err);
      return;
    }
    reset();
  };

  const display = (f: FieldDef, row: Row) => {
    const v = row[f.key];
    if (v === "" || v == null) return "";
    if (f.type === "number") return typeof Number(v) === "number" && v !== "" ? money(Number(v)) : v;
    return String(v);
  };

  return (
    <Section title={title}>
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {fields.map((f) => {
          const opts = typeof f.options === "function" ? f.options() : f.options;
          return (
            <Field key={f.key} label={f.label} className="min-w-32">
              {f.type === "select" ? (
                <SelectInput
                  required={!f.optional}
                  value={values[f.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                >
                  <option value="">—</option>
                  {(opts ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </SelectInput>
              ) : (
                <TextInput
                  type={inputType(f.type)}
                  required={!f.optional}
                  min={f.type === "number" ? 0 : undefined}
                  step={f.type === "number" ? "any" : undefined}
                  placeholder={f.key === "simName" ? "" : undefined}
                  value={values[f.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                />
              )}
            </Field>
          );
        })}
        <div className="flex gap-2">
          <Button type="submit">{editingId ? "Save" : "Add"}</Button>
          {editingId && (
            <Button variant="ghost" onClick={reset}>
              Cancel
            </Button>
          )}
        </div>
      </form>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {children}
      <DataTable
        head={[...fields.map((f) => f.label), ""]}
        rows={rows.map((r) => [
          ...fields.map((f) => display(f, r)),
          <span key="act" className="flex gap-2">
            <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => startEdit(r)}>
              Edit
            </Button>
            <ConfirmButton
              label="Delete"
              confirmLabel="Sure?"
              variant="danger"
              onConfirm={() => {
                deleteRow(collection, r.id);
                if (editingId === r.id) reset();
              }}
            />
          </span>,
        ])}
      />
    </Section>
  );
}
