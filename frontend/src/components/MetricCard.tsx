import { money } from "../lib/format.ts";

interface Props {
  label: string;
  value: number;
  subtext?: string;
  breakdown?: { label: string; value: number }[];
  change?: number;
  trend?: "up" | "down" | "neutral";
}

export function MetricCard({ label, value, subtext, breakdown, change, trend }: Props) {
  const trendIcon = trend === "up" ? "↑" : trend === "down" ? "↓" : "";
  const trendColor = trend === "up" ? "text-emerald-600" : trend === "down" ? "text-red-600" : "text-slate-500";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-2 text-sm font-medium text-slate-500">{label}</div>
      <div className="mb-1 text-2xl font-bold text-slate-900">{money(value)}</div>
      {subtext && <div className="text-xs text-slate-500 mb-2">{subtext}</div>}
      {breakdown && breakdown.length > 0 && (
        <div className="space-y-1 mb-2 pt-2 border-t border-slate-100">
          {breakdown.map((item, i) => (
            <div key={i} className="flex justify-between text-xs">
              <span className="text-slate-500">{item.label}</span>
              <span className="text-slate-700 font-medium">{money(item.value)}</span>
            </div>
          ))}
        </div>
      )}
      {change !== undefined && (
        <div className={`mt-2 text-xs font-medium ${trendColor}`}>
          {trendIcon} {change > 0 ? "+" : ""}{change.toLocaleString()} {trend === "up" ? "increase" : trend === "down" ? "decrease" : ""}
        </div>
      )}
    </div>
  );
}
