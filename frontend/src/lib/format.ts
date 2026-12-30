export const money = (v: any) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(Number(v) || 0);

export const fmtDate = (iso: string) => {
  const d = new Date(iso + (iso.length === 10 ? "T12:00" : ""));
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
};
