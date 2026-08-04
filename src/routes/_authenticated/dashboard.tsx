import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchRecords, fetchActiveCows, joinRecords, type Cow, type MilkRecordRow } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfMonth, subMonths } from "date-fns";
import {
  Milk, DollarSign, Droplet, ShoppingCart, ClipboardEdit, Users as UsersIcon,
  History, Home as HomeIcon, TrendingUp, TrendingDown, Minus, AlertTriangle,
  Trophy, ArrowDown, Lightbulb,
} from "lucide-react";
import { formatKES } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import { PWAStatusCard } from "@/components/pwa-status-card";
import { ActiveUsersCard } from "@/components/active-users-card";
import { useAuth } from "@/hooks/use-auth";
import { motion } from "framer-motion";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Family Dairy Farm" }] }),
  component: Dashboard,
});

type Range = 7 | 30 | 90;

function Dashboard() {
  const { isAdmin } = useAuth();
  const [allRecords, setAllRecords] = useState<MilkRecordRow[]>([]);
  const [activeIds, setActiveIds] = useState<Set<string>>(new Set());
  const [cows, setCows] = useState<Cow[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [salesAll, setSalesAll] = useState<any[]>([]);
  const [familyAll, setFamilyAll] = useState<any[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [price, setPrice] = useState(0);
  const [range, setRange] = useState<Range>(7);
  const [loading, setLoading] = useState(true);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    (async () => {
      const since = format(subDays(new Date(), 180), "yyyy-MM-dd");
      const [cs, rs, salesRes, famRes, custRes, setRes] = await Promise.all([
        fetchActiveCows(),
        fetchRecords({ from: since }),
        supabase.from("sales").select("*").gte("sale_date", since),
        supabase.from("family_consumption").select("*").gte("consumption_date", since),
        supabase.from("customers").select("id,name"),
        supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
      ]);
      setCows(cs);
      setActiveIds(new Set(cs.map((c) => c.id)));
      setAllRecords(await joinRecords(rs));
      setSalesAll(salesRes.data ?? []);
      setFamilyAll(famRes.data ?? []);
      setCustomers(custRes.data ?? []);
      setPrice(Number(setRes.data?.milk_price_per_litre ?? 0));
      setLoading(false);
    })();
  }, []);

  // Archived cows are excluded from all charts, stats and averages unless the
  // historical filter below is switched on.
  const records = useMemo(
    () => (includeArchived ? allRecords : allRecords.filter((r) => activeIds.has(r.cow_id))),
    [allRecords, activeIds, includeArchived],
  );


  // ===== Today figures =====
  const todayRecords = records.filter((r) => r.record_date === today);
  const salesToday = salesAll.filter((s) => s.sale_date === today);
  const familyToday = familyAll.filter((f) => f.consumption_date === today);
  const producedToday = todayRecords.reduce((s, r) => s + Number(r.total_milk), 0);
  const litresSoldToday = salesToday.reduce((s, x) => s + Number(x.litres), 0);
  const revenueToday = salesToday.reduce((s, x) => s + Number(x.total_amount ?? 0), 0);
  const familyTodayL = familyToday.reduce((s, x) => s + Number(x.litres), 0);
  const remaining = producedToday - litresSoldToday - familyTodayL;

  // Yesterday delta
  const yest = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const producedYest = records.filter((r) => r.record_date === yest).reduce((s, r) => s + Number(r.total_milk), 0);
  const deltaPct = producedYest > 0 ? ((producedToday - producedYest) / producedYest) * 100 : 0;
  const deltaDir: "up" | "down" | "flat" = !producedYest && !producedToday ? "flat"
    : producedToday > producedYest ? "up" : producedToday < producedYest ? "down" : "flat";

  // Best / Lowest cow today
  const cowTodayTotals = new Map<string, number>();
  todayRecords.forEach((r) => cowTodayTotals.set(r.cow_name, (cowTodayTotals.get(r.cow_name) ?? 0) + Number(r.total_milk)));
  const cowTodayArr = [...cowTodayTotals.entries()].sort((a, b) => b[1] - a[1]);
  const bestCow = cowTodayArr[0] ?? null;
  const lowestCow = cowTodayArr.length > 0 ? cowTodayArr[cowTodayArr.length - 1] : null;

  // Active customers (30d)
  const activeCustomers = useMemo(() => {
    const since = format(subDays(new Date(), 30), "yyyy-MM-dd");
    return new Set(salesAll.filter((s) => s.sale_date >= since).map((s) => s.customer_id)).size;
  }, [salesAll]);

  // ===== Daily production trend =====
  const dailyProduction = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = range - 1; i >= 0; i--) m.set(format(subDays(new Date(), i), "yyyy-MM-dd"), 0);
    records.forEach((r) => {
      if (m.has(r.record_date)) m.set(r.record_date, (m.get(r.record_date) ?? 0) + Number(r.total_milk));
    });
    return [...m.entries()].map(([date, litres]) => ({ date: date.slice(5), litres: Number(litres.toFixed(2)) }));
  }, [records, range]);

  // ===== Production by cow (last N days) =====
  const productionByCow = useMemo(() => {
    const since = format(subDays(new Date(), range), "yyyy-MM-dd");
    const m = new Map<string, number>();
    records.filter((r) => r.record_date >= since).forEach((r) => {
      m.set(r.cow_name, (m.get(r.cow_name) ?? 0) + Number(r.total_milk));
    });
    return [...m.entries()].map(([name, litres]) => ({ name, litres: Number(litres.toFixed(2)) }))
      .sort((a, b) => b.litres - a.litres);
  }, [records, range]);

  // ===== Weekly comparison (this week vs last week) =====
  const weekly = useMemo(() => {
    const days = 7;
    const buckets = [
      { label: "Last week", from: subDays(new Date(), 2 * days - 1), to: subDays(new Date(), days) },
      { label: "This week", from: subDays(new Date(), days - 1), to: new Date() },
    ];
    return buckets.map((b) => {
      const from = format(b.from, "yyyy-MM-dd");
      const to = format(b.to, "yyyy-MM-dd");
      const litres = records.filter((r) => r.record_date >= from && r.record_date <= to)
        .reduce((s, r) => s + Number(r.total_milk), 0);
      return { period: b.label, litres: Number(litres.toFixed(2)) };
    });
  }, [records]);

  // ===== Monthly comparison (last 6 months) =====
  const monthly = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = 5; i >= 0; i--) m.set(format(startOfMonth(subMonths(new Date(), i)), "yyyy-MM"), 0);
    records.forEach((r) => {
      const k = r.record_date.slice(0, 7);
      if (m.has(k)) m.set(k, (m.get(k) ?? 0) + Number(r.total_milk));
    });
    return [...m.entries()].map(([month, litres]) => ({ month, litres: Number(litres.toFixed(2)) }));
  }, [records]);

  // ===== Average production per cow (last 7 days) =====
  const avgPerCow = useMemo(() => {
    const since = format(subDays(new Date(), 7), "yyyy-MM-dd");
    const totals = new Map<string, { litres: number; days: Set<string> }>();
    records.filter((r) => r.record_date >= since).forEach((r) => {
      const cur = totals.get(r.cow_name) ?? { litres: 0, days: new Set() };
      cur.litres += Number(r.total_milk); cur.days.add(r.record_date);
      totals.set(r.cow_name, cur);
    });
    return [...totals.entries()].map(([name, v]) => ({
      name, avg: v.days.size ? Number((v.litres / v.days.size).toFixed(2)) : 0,
    })).sort((a, b) => b.avg - a.avg);
  }, [records]);

  // ===== Milk distribution pie (today) =====
  const distribution = [
    { name: "Sold", value: Math.max(0, litresSoldToday) },
    { name: "Family", value: Math.max(0, familyTodayL) },
    { name: "Remaining", value: Math.max(0, remaining) },
  ].filter((d) => d.value > 0);
  const PIE_COLORS = ["var(--chart-1)", "var(--chart-3)", "var(--chart-4)"];

  // ===== Smart insights (this week) =====
  const insights = useMemo(() => {
    const sevenAgo = format(subDays(new Date(), 6), "yyyy-MM-dd");
    const weekRecs = records.filter((r) => r.record_date >= sevenAgo);
    const cowSums = new Map<string, number>();
    weekRecs.forEach((r) => cowSums.set(r.cow_name, (cowSums.get(r.cow_name) ?? 0) + Number(r.total_milk)));
    const arr = [...cowSums.entries()].sort((a, b) => b[1] - a[1]);
    const highest = arr[0] ?? null;
    const lowest = arr.length ? arr[arr.length - 1] : null;

    const days = new Set(weekRecs.map((r) => r.record_date));
    const farmAvg = days.size ? weekRecs.reduce((s, r) => s + Number(r.total_milk), 0) / days.size : 0;

    // Growth: this-week total vs previous-week total
    const prevFrom = format(subDays(new Date(), 13), "yyyy-MM-dd");
    const prevTo = format(subDays(new Date(), 7), "yyyy-MM-dd");
    const prevTotal = records.filter((r) => r.record_date >= prevFrom && r.record_date <= prevTo)
      .reduce((s, r) => s + Number(r.total_milk), 0);
    const thisTotal = weekRecs.reduce((s, r) => s + Number(r.total_milk), 0);
    const growth = prevTotal > 0 ? ((thisTotal - prevTotal) / prevTotal) * 100 : 0;

    return { highest, lowest, farmAvg, growth, prevTotal, thisTotal };
  }, [records]);

  // ===== Alerts =====
  const alerts: string[] = [];
  if (producedYest > 0 && deltaPct <= -10) {
    alerts.push(`Production dropped ${Math.abs(deltaPct).toFixed(1)}% vs yesterday (${producedYest.toFixed(1)} L → ${producedToday.toFixed(1)} L).`);
  }
  if (insights.prevTotal > 0 && insights.growth <= -10) {
    alerts.push(`Weekly production down ${Math.abs(insights.growth).toFixed(1)}% vs previous week.`);
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="rounded-2xl bg-[image:var(--gradient-primary)] p-6 text-primary-foreground shadow-[var(--shadow-elegant)]"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-widest opacity-90">Produced today</div>
            <div className="mt-1 text-4xl font-black leading-none">{producedToday.toFixed(1)} <span className="text-2xl font-bold">L</span></div>
            <div className="mt-2 text-sm opacity-90">{today} · {formatKES(price)} / L · {cows.length} active cows</div>
          </div>
          <div className="shrink-0 text-right">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-sm font-semibold">
              {deltaDir === "up" ? <TrendingUp className="h-4 w-4" /> : deltaDir === "down" ? <TrendingDown className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
              {deltaDir === "flat" ? "No change" : `${Math.abs(deltaPct).toFixed(1)}% vs yesterday`}
            </div>
            <div className="mt-2 text-sm opacity-90">Revenue {formatKES(revenueToday)}</div>
          </div>
        </div>
      </motion.div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <div className="text-sm">
          <div className="font-medium">{includeArchived ? "Showing active + archived cows" : "Showing active cows only"}</div>
          <div className="text-xs text-muted-foreground">Include archived cows to review full historical production.</div>
        </div>
        <Button variant={includeArchived ? "default" : "outline"} size="sm" onClick={() => setIncludeArchived((v) => !v)}>
          {includeArchived ? "Active cows only" : "Include archived cows"}
        </Button>
      </div>



      <div className="grid gap-4 md:grid-cols-2">
        <PWAStatusCard />
        {isAdmin && <ActiveUsersCard />}
      </div>




      {alerts.length > 0 && (
        <Card className="border-destructive/60 bg-destructive/5">
          <CardContent className="pt-6 space-y-2">
            {alerts.map((a, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> <span>{a}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Milk} label="Produced today" value={`${producedToday.toFixed(1)} L`} accent />
        <StatCard icon={ShoppingCart} label="Sold today" value={`${litresSoldToday.toFixed(1)} L`} />
        <StatCard icon={Droplet} label="Remaining milk" value={`${remaining.toFixed(1)} L`} sub="Produced − Sold − Family" />
        <StatCard icon={HomeIcon} label="Family consumption" value={`${familyTodayL.toFixed(1)} L`} />
        <StatCard icon={Trophy} label="Best cow today" value={bestCow ? bestCow[0] : "—"} sub={bestCow ? `${bestCow[1].toFixed(1)} L` : ""} />
        <StatCard icon={ArrowDown} label="Lowest cow today" value={lowestCow && cowTodayArr.length > 1 ? lowestCow[0] : "—"} sub={lowestCow && cowTodayArr.length > 1 ? `${lowestCow[1].toFixed(1)} L` : ""} />
        <StatCard icon={UsersIcon} label="Active customers (30d)" value={String(activeCustomers)} />
        <StatCard icon={DollarSign} label="Today's revenue" value={formatKES(revenueToday)} />
      </div>

      <TrendCard dir={deltaDir} pct={deltaPct} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle>Daily production trend</CardTitle>
          <div className="flex gap-1">
            {[7, 30, 90].map((n) => (
              <Button key={n} variant={range === n ? "default" : "outline"} size="sm" onClick={() => setRange(n as Range)}>
                Last {n} days
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyProduction}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" L" />
                <Tooltip />
                <Line type="monotone" dataKey="litres" stroke="var(--primary)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Production by cow (last {range} days)</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={productionByCow} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" tick={{ fontSize: 11 }} unit=" L" />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)} L`} />
                  <Bar dataKey="litres" fill="var(--primary)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Weekly production comparison</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" L" />
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)} L`} />
                  <Bar dataKey="litres" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Monthly production comparison</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" L" />
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)} L`} />
                  <Bar dataKey="litres" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Average production per cow (7d)</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={avgPerCow} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" tick={{ fontSize: 11 }} unit=" L" />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)} L/day`} />
                  <Bar dataKey="avg" fill="var(--primary)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Today's milk distribution</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              {distribution.length === 0
                ? <p className="text-sm text-muted-foreground py-12 text-center">No production data yet today.</p>
                : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(d: any) => `${d.name}: ${Number(d.value).toFixed(1)} L`}>
                        {distribution.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Legend />
                      <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)} L`} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Lightbulb className="h-5 w-5 text-primary" />
            <CardTitle>Smart farm insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Insight label="Highest producer this week" value={insights.highest ? `${insights.highest[0]} — ${insights.highest[1].toFixed(1)} L` : "—"} />
            <Insight label="Lowest producer this week" value={insights.lowest && insights.highest && insights.lowest[0] !== insights.highest[0] ? `${insights.lowest[0]} — ${insights.lowest[1].toFixed(1)} L` : "—"} />
            <Insight label="Average farm production (7d)" value={`${insights.farmAvg.toFixed(1)} L/day`} />
            <Insight
              label="Weekly growth"
              value={insights.prevTotal > 0
                ? `${insights.growth >= 0 ? "+" : ""}${insights.growth.toFixed(1)}%`
                : "—"}
              tone={insights.prevTotal > 0 ? (insights.growth >= 0 ? "up" : "down") : "flat"}
            />
            {insights.prevTotal > 0 && insights.growth <= -10 && (
              <div className="flex items-start gap-2 text-destructive pt-1">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Production decline warning — investigate feed, health, and milking routine.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Quick access</CardTitle></CardHeader>
          <CardContent className="grid gap-3 grid-cols-2">
            <QuickLink to="/record" icon={ClipboardEdit} label="Record Milk" />
            <QuickLink to="/sales" icon={ShoppingCart} label="Daily Sales" />
            <QuickLink to="/customers" icon={UsersIcon} label="Customers" />
            <QuickLink to="/family" icon={HomeIcon} label="Family Use" />
            <QuickLink to="/sales-history" icon={History} label="Sales History" />
            <QuickLink to="/monthly-sheet" icon={TrendingUp} label="Monthly Sheet" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Today's production records</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b">
                <tr><th className="py-2 pr-4">Cow</th><th className="py-2 pr-4">Morning</th><th className="py-2 pr-4">Midday</th><th className="py-2 pr-4">Evening</th><th className="py-2 pr-4">Total</th><th className="py-2 pr-4">By</th></tr>
              </thead>
              <tbody>
                {todayRecords.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-medium">{r.cow_name}</td>
                    <td className="py-2 pr-4">{Number(r.morning_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4">{Number(r.midday_milk ?? 0).toFixed(1)} L</td>
                    <td className="py-2 pr-4">{Number(r.evening_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4 font-semibold text-primary">{Number(r.total_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4">{r.entered_by_name}</td>
                  </tr>
                ))}
                {todayRecords.length === 0 && !loading && <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No records today yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, accent }: { icon: any; label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <Card className={accent ? "bg-[image:var(--gradient-primary)] text-primary-foreground border-0 shadow-[var(--shadow-elegant)]" : "card-premium"}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <div className={`text-xs uppercase tracking-wide ${accent ? "opacity-90" : "text-muted-foreground"}`}>{label}</div>
            <div className="text-2xl font-bold mt-1 truncate">{value}</div>
            {sub && <div className={`text-xs mt-1 ${accent ? "opacity-90" : "text-muted-foreground"}`}>{sub}</div>}
          </div>
          <Icon className={`h-8 w-8 shrink-0 ${accent ? "opacity-90" : "text-primary"}`} />
        </div>
      </CardContent>
    </Card>
  );
}

function TrendCard({ dir, pct }: { dir: "up" | "down" | "flat"; pct: number }) {
  const color = dir === "up" ? "text-green-600" : dir === "down" ? "text-red-600" : "text-muted-foreground";
  const bg = dir === "up" ? "bg-green-500/10 border-green-500/40" : dir === "down" ? "bg-red-500/10 border-red-500/40" : "";
  const Icon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const arrow = dir === "up" ? "↑" : dir === "down" ? "↓" : "—";
  return (
    <Card className={bg}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Production trend vs yesterday</div>
            <div className={`text-3xl font-bold mt-1 ${color}`}>{arrow} {Math.abs(pct).toFixed(1)}%</div>
            <div className="text-xs mt-1 text-muted-foreground">{dir === "flat" ? "Unchanged" : dir === "up" ? "Higher than yesterday" : "Lower than yesterday"}</div>
          </div>
          <Icon className={`h-10 w-10 ${color}`} />
        </div>
      </CardContent>
    </Card>
  );
}

function Insight({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" | "flat" }) {
  const color = tone === "up" ? "text-green-600" : tone === "down" ? "text-red-600" : "";
  return (
    <div className="flex items-center justify-between border-b last:border-0 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}

function QuickLink({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="flex flex-col items-center justify-center gap-2 rounded-lg border bg-card p-4 hover:bg-accent transition-colors">
      <Icon className="h-6 w-6 text-primary" />
      <span className="text-sm font-medium text-center">{label}</span>
    </Link>
  );
}
