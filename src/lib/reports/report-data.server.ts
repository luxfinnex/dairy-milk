// Report data aggregation — server-only (used by the cron hook and report jobs).
import type { SupabaseClient } from "@supabase/supabase-js";

export const TZ = "Africa/Nairobi";

export type Period = { start: string; end: string; label: string; prevStart: string; prevEnd: string; prevLabel: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function nairobiParts(d: Date): { y: number; m: number; d: number; weekday: number } {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(d)) o[p.type] = p.value;
  return { y: Number(o.year), m: Number(o.month), d: Number(o.day), weekday: DOW[o.weekday] ?? 0 };
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}

function monthBounds(y: number, m1: number): { start: string; end: string } {
  const last = new Date(Date.UTC(y, m1, 0)).getUTCDate();
  const mm = String(m1).padStart(2, "0");
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

/**
 * Decide which period the report covers for a run on "today" (Africa/Nairobi).
 * - weekly: covers the previous complete Monday–Sunday week (runs Mondays).
 * - monthly: covers the month ending today when today is that month's last day,
 *   or the previous month as catch-up when run on the 1st. Otherwise null.
 */
export function resolvePeriod(kind: "monthly" | "weekly"): Period | null {
  const { y, m, d, weekday } = nairobiParts(new Date());
  if (kind === "weekly") {
    const daysSinceMon = (weekday + 6) % 7;
    const end = addDays(new Date(Date.UTC(y, m - 1, d)), -(daysSinceMon + 1));
    const start = addDays(end, -6);
    const prevStart = addDays(start, -7);
    const prevEnd = addDays(end, -7);
    return {
      start: iso(start), end: iso(end), prevStart: iso(prevStart), prevEnd: iso(prevEnd),
      label: `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()} – ${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}, ${end.getUTCFullYear()}`,
      prevLabel: `${MONTHS[prevStart.getUTCMonth()]} ${prevStart.getUTCDate()} – ${MONTHS[prevEnd.getUTCMonth()]} ${prevEnd.getUTCDate()}, ${prevEnd.getUTCFullYear()}`,
    };
  }
  // monthly
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let yy = y, mm = m;
  if (d !== lastDay && d !== 1) return null;
  if (d === 1) { const p = m === 1 ? (yy = y - 1, 12) : (mm = m - 1, mm); yy = m === 1 ? y - 1 : y; mm = p; }
  const b = monthBounds(yy, mm);
  const pb = mm === 1 ? monthBounds(yy - 1, 12) : monthBounds(yy, mm - 1);
  return {
    start: b.start, end: b.end, prevStart: pb.start, prevEnd: pb.end,
    label: `${MONTHS[mm - 1]} ${yy}`,
    prevLabel: `${MONTHS[(mm === 1 ? 12 : mm - 1) - 1]} ${mm === 1 ? yy - 1 : yy}`,
  };
}

/** Normalize Kenyan/international numbers into WhatsApp E.164 digits (no plus). */
export function normalizePhone(raw: string): string {
  let p = (raw || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (!p) return "";
  if (p.startsWith("0") && p.length === 10) p = "254" + p.slice(1); // 07.. / 01..
  else if (p.startsWith("7") || p.startsWith("1")) { if (p.length === 9) p = "254" + p; }
  else if (!p.startsWith("254") && p.length >= 7) return p; // other international
  return p;
}

export type ReportData = Awaited<ReturnType<typeof fetchFarmData>>;

export async function fetchFarmData(supabase: SupabaseClient, period: Period) {
  const [{ data: settings }, milk, prevMilk, sales, prevSales, family, cowsRes] = await Promise.all([
    supabase.from("app_settings").select("farm_name, farm_location, milk_price_per_litre").eq("id", true).maybeSingle(),
    supabase.from("milk_records").select("cow_id, record_date, morning_milk, midday_milk, evening_milk, total_milk")
      .gte("record_date", period.start).lte("record_date", period.end).limit(20000),
    supabase.from("milk_records").select("total_milk").gte("record_date", period.prevStart).lte("record_date", period.prevEnd).limit(20000),
    supabase.from("sales").select("sale_date, litres, price_per_litre, total_amount, customer_id")
      .gte("sale_date", period.start).lte("sale_date", period.end).limit(20000),
    supabase.from("sales").select("total_amount").gte("sale_date", period.prevStart).lte("sale_date", period.prevEnd).limit(20000),
    supabase.from("family_consumption").select("consumption_date, litres").gte("consumption_date", period.start).lte("consumption_date", period.end).limit(20000),
    supabase.from("cows").select("id, name, status, archive_reason, archived_at").limit(5000),
  ]);
  if (milk.error || sales.error || cowsRes.error) throw new Error(milk.error?.message || sales.error?.message || cowsRes.error?.message);

  const milkRows = milk.data ?? [];
  const salesRows = sales.data ?? [];
  const cows = cowsRes.data ?? [];
  const cowNames = new Map(cows.map((c: any) => [c.id, c.name]));

  // daily totals
  const daily: { date: string; morning: number; midday: number; evening: number; total: number; recorded: boolean }[] = [];
  const cursor = new Date(period.start + "T00:00:00Z");
  const byDate = new Map<string, { morning: number; midday: number; evening: number; total: number }>();
  for (const r of milkRows) {
    const b = byDate.get(r.record_date) ?? { morning: 0, midday: 0, evening: 0, total: 0 };
    b.morning += Number(r.morning_milk); b.midday += Number(r.midday_milk ?? 0); b.evening += Number(r.evening_milk); b.total += Number(r.total_milk ?? (Number(r.morning_milk) + Number(r.midday_milk ?? 0) + Number(r.evening_milk)));
    byDate.set(r.record_date, b);
  }
  const todayIso = iso(new Date());
  while (cursor.getTime() <= new Date(period.end + "T00:00:00Z").getTime()) {
    const ds = iso(cursor);
    const b = byDate.get(ds) ?? { morning: 0, midday: 0, evening: 0, total: 0 };
    daily.push({ date: ds, ...b, recorded: b.total > 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // weekly buckets (monthly reports)
  const weeks: { label: string; total: number }[] = [];
  if (period.start.slice(8) === "01") {
    for (let i = 0; i < daily.length; i += 7) {
      const chunk = daily.slice(i, i + 7);
      weeks.push({ label: `Week ${weeks.length + 1} (${chunk[0].date.slice(8)}–${chunk[chunk.length - 1].date.slice(8)})`, total: chunk.reduce((s, x) => s + x.total, 0) });
    }
  }

  // per-cow totals (named, archived included)
  const perCow = new Map<string, number>();
  for (const r of milkRows) perCow.set(r.cow_id, (perCow.get(r.cow_id) ?? 0) + Number(r.total_milk ?? 0));
  const cowTotals = [...perCow.entries()].map(([id, v]) => ({ name: cowNames.get(id) ?? "Unknown", total: v })).sort((a, b) => b.total - a.total);

  // sales
  const revenue = salesRows.reduce((s, r) => s + Number(r.total_amount ?? (Number(r.litres) * Number(r.price_per_litre))), 0);
  const soldLitres = salesRows.reduce((s, r) => s + Number(r.litres), 0);
  const byCustomer = new Map<string, { litres: number; amount: number }>();
  for (const r of salesRows) {
    const b = byCustomer.get(r.customer_id) ?? { litres: 0, amount: 0 };
    b.litres += Number(r.litres); b.amount += Number(r.total_amount ?? (Number(r.litres) * Number(r.price_per_litre)));
    byCustomer.set(r.customer_id, b);
  }

  const totalMilk = milkRows.reduce((s, r) => s + Number(r.total_milk ?? 0), 0);
  const prevMilkTotal = (prevMilk.data ?? []).reduce((s: number, r: any) => s + Number(r.total_milk ?? 0), 0);
  const prevRevenue = (prevSales.data ?? []).reduce((s: number, r: any) => s + Number(r.total_amount ?? 0), 0);
  const familyLitres = (family.data ?? []).reduce((s: number, r: any) => s + Number(r.litres), 0);

  // recorded days vs missing (only up to today for the current period)
  const recordedDays = daily.filter((x) => x.recorded).length;
  const activeCows = cows.filter((c: any) => c.status === "active");
  const missing: string[] = [];
  for (const d0 of daily) {
    if (!d0.recorded && d0.date <= todayIso) missing.push(d0.date);
  }
  const recorded = daily.filter((x) => x.recorded);
  const highest = recorded.reduce<{ date: string; total: number } | null>((a, x) => (!a || x.total > a.total ? x : a), null);
  const lowest = recorded.reduce<{ date: string; total: number } | null>((a, x) => (!a || x.total < a.total ? x : a), null);
  const avg = recorded.length ? recorded.reduce((s, x) => s + x.total, 0) / recorded.length : 0;

  return {
    farmName: settings?.farm_name || "Family Dairy",
    farmLocation: settings?.farm_location || "",
    pricePerLitre: Number(settings?.milk_price_per_litre ?? 0),
    period, totalMilk, prevMilkTotal, recordedDays, missing,
    highest, lowest, avg,
    daily, weeks, cowTotals,
    activeCows: activeCows.length,
    archivedCows: cows.filter((c: any) => c.status !== "active").length,
    archivedEvents: cows.filter((c: any) => c.archived_at && c.archived_at >= period.start && c.archived_at <= period.end)
      .map((c: any) => ({ name: c.name, reason: c.archive_reason ?? "archived", date: c.archived_at })),
    soldLitres, revenue, prevRevenue,
    customers: [...byCustomer.entries()].length,
    customerRows: [...byCustomer.entries()].slice(0, 15).map(([id, v]) => ({ id, litres: v.litres, amount: v.amount })),
    familyLitres,
  };
}
