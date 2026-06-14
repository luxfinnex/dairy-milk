import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchRecords, fetchCows, joinRecords, type Cow, type MilkRecordRow } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, parseISO, startOfMonth } from "date-fns";
import { Milk, DollarSign, Droplet, ShoppingCart, ClipboardEdit, Users as UsersIcon, History, Home as HomeIcon, TrendingUp, TrendingDown, Minus, AlertTriangle, Trophy } from "lucide-react";
import { formatKES } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Family Dairy Farm" }] }),
  component: Dashboard,
});

type Range = 7 | 30 | 90;

function Dashboard() {
  const [records, setRecords] = useState<MilkRecordRow[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [salesAll, setSalesAll] = useState<any[]>([]);
  const [familyAll, setFamilyAll] = useState<any[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [price, setPrice] = useState(0);
  const [range, setRange] = useState<Range>(7);
  const [loading, setLoading] = useState(true);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    (async () => {
      const since = format(subDays(new Date(), 90), "yyyy-MM-dd");
      const [cs, rs, salesRes, famRes, custRes, setRes] = await Promise.all([
        fetchCows(),
        fetchRecords({ from: since }),
        supabase.from("sales").select("*").gte("sale_date", since),
        supabase.from("family_consumption").select("*").gte("consumption_date", since),
        supabase.from("customers").select("id,name"),
        supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
      ]);
      setCows(cs);
      setRecords(await joinRecords(rs));
      setSalesAll(salesRes.data ?? []);
      setFamilyAll(famRes.data ?? []);
      setCustomers(custRes.data ?? []);
      setPrice(Number(setRes.data?.milk_price_per_litre ?? 0));
      setLoading(false);
    })();
  }, []);

  // ===== Today figures =====
  const todayRecords = records.filter((r) => r.record_date === today);
  const salesToday = salesAll.filter((s) => s.sale_date === today);
  const familyToday = familyAll.filter((f) => f.consumption_date === today);
  const producedToday = todayRecords.reduce((s, r) => s + Number(r.total_milk), 0);
  const litresSoldToday = salesToday.reduce((s, x) => s + Number(x.litres), 0);
  const revenueToday = salesToday.reduce((s, x) => s + Number(x.total_amount ?? 0), 0);
  const familyTodayL = familyToday.reduce((s, x) => s + Number(x.litres), 0);
  const remaining = producedToday - litresSoldToday - familyTodayL;

  // Yesterday vs today delta
  const yest = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const producedYest = records.filter((r) => r.record_date === yest).reduce((s, r) => s + Number(r.total_milk), 0);
  const deltaPct = producedYest > 0 ? ((producedToday - producedYest) / producedYest) * 100 : 0;
  const deltaDir: "up" | "down" | "flat" = !producedYest && !producedToday ? "flat"
    : producedToday > producedYest ? "up" : producedToday < producedYest ? "down" : "flat";

  // ===== Daily production trend =====
  const dailyProduction = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = range - 1; i >= 0; i--) m.set(format(subDays(new Date(), i), "yyyy-MM-dd"), 0);
    records.forEach((r) => {
      if (m.has(r.record_date)) m.set(r.record_date, (m.get(r.record_date) ?? 0) + Number(r.total_milk));
    });
    return [...m.entries()].map(([date, litres]) => ({ date: date.slice(5), litres: Number(litres.toFixed(2)) }));
  }, [records, range]);

  // ===== Monthly sales revenue (last 6 months) =====
  const monthlySales = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      m.set(format(startOfMonth(d), "yyyy-MM"), 0);
    }
    salesAll.forEach((s) => {
      const k = s.sale_date.slice(0, 7);
      if (m.has(k)) m.set(k, (m.get(k) ?? 0) + Number(s.total_amount ?? 0));
    });
    return [...m.entries()].map(([month, revenue]) => ({ month, revenue: Number(revenue.toFixed(2)) }));
  }, [salesAll]);

  // ===== Top customers (last 30 days) =====
  const custMap = new Map(customers.map((c) => [c.id, c.name]));
  const topCustomers = useMemo(() => {
    const since = format(subDays(new Date(), 30), "yyyy-MM-dd");
    const m = new Map<string, { litres: number; revenue: number }>();
    salesAll.filter((s) => s.sale_date >= since).forEach((s) => {
      const name = custMap.get(s.customer_id) ?? "—";
      const cur = m.get(name) ?? { litres: 0, revenue: 0 };
      cur.litres += Number(s.litres); cur.revenue += Number(s.total_amount ?? 0);
      m.set(name, cur);
    });
    return [...m.entries()].map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [salesAll, customers]);

  const bestCustomerToday = useMemo(() => {
    const m = new Map<string, number>();
    salesToday.forEach((s) => {
      const name = custMap.get(s.customer_id) ?? "—";
      m.set(name, (m.get(name) ?? 0) + Number(s.total_amount ?? 0));
    });
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1]);
    return arr[0] ?? null;
  }, [salesToday, customers]);

  // ===== Milk distribution pie (today) =====
  const distribution = [
    { name: "Sold", value: Math.max(0, litresSoldToday) },
    { name: "Family", value: Math.max(0, familyTodayL) },
    { name: "Remaining", value: Math.max(0, remaining) },
  ].filter((d) => d.value > 0);
  const PIE_COLORS = ["hsl(var(--primary))", "hsl(var(--accent-foreground))", "hsl(var(--muted-foreground))"];

  // ===== Alerts =====
  const alerts: string[] = [];
  if (producedYest > 0 && deltaPct <= -10) {
    alerts.push(`Production dropped ${Math.abs(deltaPct).toFixed(1)}% vs yesterday (${producedYest.toFixed(1)} L → ${producedToday.toFixed(1)} L).`);
  }
  // Per-cow vs 7-day average
  const sevenAgo = format(subDays(new Date(), 7), "yyyy-MM-dd");
  const cowAverages = new Map<string, { sum: number; days: Set<string> }>();
  records.filter((r) => r.record_date >= sevenAgo && r.record_date < today).forEach((r) => {
    const cur = cowAverages.get(r.cow_name) ?? { sum: 0, days: new Set() };
    cur.sum += Number(r.total_milk); cur.days.add(r.record_date);
    cowAverages.set(r.cow_name, cur);
  });
  const cowTodayTotals = new Map<string, number>();
  todayRecords.forEach((r) => cowTodayTotals.set(r.cow_name, (cowTodayTotals.get(r.cow_name) ?? 0) + Number(r.total_milk)));
  cowTodayTotals.forEach((tot, name) => {
    const avg = cowAverages.get(name);
    if (avg && avg.days.size >= 3) {
      const a = avg.sum / avg.days.size;
      if (a > 0 && tot < a * 0.85) alerts.push(`${name} is below recent average (${tot.toFixed(1)} L vs ${a.toFixed(1)} L avg).`);
    }
  });
  // Weekly farm avg
  const wkRecords = records.filter((r) => r.record_date >= sevenAgo && r.record_date < today);
  const wkDays = new Set(wkRecords.map((r) => r.record_date));
  const wkAvg = wkDays.size ? wkRecords.reduce((s, r) => s + Number(r.total_milk), 0) / wkDays.size : 0;
  if (wkAvg > 0 && producedToday < wkAvg * 0.9) {
    alerts.push(`Today's production (${producedToday.toFixed(1)} L) is below the 7-day farm average (${wkAvg.toFixed(1)} L).`);
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">{today} · Price: {formatKES(price)} / L</p>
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
        <StatCard icon={Milk} label="Today's production" value={`${producedToday.toFixed(1)} L`} accent />
        <StatCard icon={DollarSign} label="Today's revenue" value={formatKES(revenueToday)} />
        <StatCard icon={ShoppingCart} label="Litres sold today" value={`${litresSoldToday.toFixed(1)} L`} />
        <StatCard icon={Droplet} label="Remaining milk" value={`${remaining.toFixed(1)} L`} sub="Produced − Sold − Family" />
        <StatCard icon={HomeIcon} label="Family consumption" value={`${familyTodayL.toFixed(1)} L`} />
        <StatCard icon={Trophy} label="Best customer today" value={bestCustomerToday ? bestCustomerToday[0] : "—"} sub={bestCustomerToday ? formatKES(bestCustomerToday[1]) : ""} />
        <TrendCard dir={deltaDir} pct={deltaPct} />
        <StatCard icon={UsersIcon} label="Active customers (30d)" value={String(topCustomers.length)} />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle>Milk production trend</CardTitle>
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
                <Line type="monotone" dataKey="litres" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Monthly sales revenue</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySales}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => formatKES(Number(v))} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Top customers (30 days)</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCustomers} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip formatter={(v: any) => formatKES(Number(v))} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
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
          <CardHeader><CardTitle>Quick access</CardTitle></CardHeader>
          <CardContent className="grid gap-3 grid-cols-2">
            <QuickLink to="/record" icon={ClipboardEdit} label="Record Milk" />
            <QuickLink to="/sales" icon={ShoppingCart} label="Daily Sales" />
            <QuickLink to="/customers" icon={UsersIcon} label="Customers" />
            <QuickLink to="/family" icon={HomeIcon} label="Family Use" />
            <QuickLink to="/sales-history" icon={History} label="Sales History" />
            <QuickLink to="/monthly-sales-sheet" icon={TrendingUp} label="Monthly Sales" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Today's production records</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b">
                <tr><th className="py-2 pr-4">Cow</th><th className="py-2 pr-4">Morning</th><th className="py-2 pr-4">Evening</th><th className="py-2 pr-4">Total</th><th className="py-2 pr-4">By</th></tr>
              </thead>
              <tbody>
                {todayRecords.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-medium">{r.cow_name}</td>
                    <td className="py-2 pr-4">{Number(r.morning_milk).toFixed(1)} L</td>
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
    <Card className={accent ? "bg-[image:var(--gradient-primary)] text-primary-foreground border-0 shadow-[var(--shadow-elegant)]" : ""}>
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
  const Icon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const arrow = dir === "up" ? "↑" : dir === "down" ? "↓" : "—";
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Production vs yesterday</div>
            <div className={`text-2xl font-bold mt-1 ${color}`}>{arrow} {Math.abs(pct).toFixed(1)}%</div>
            <div className="text-xs mt-1 text-muted-foreground">{dir === "flat" ? "Unchanged" : dir === "up" ? "Increase" : "Decrease"}</div>
          </div>
          <Icon className={`h-8 w-8 ${color}`} />
        </div>
      </CardContent>
    </Card>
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
