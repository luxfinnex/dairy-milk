import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchRecords, fetchCows, joinRecords, type Cow, type MilkRecordRow } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { format, startOfWeek, startOfMonth, subDays, eachDayOfInterval } from "date-fns";
import { Milk, TrendingUp, Calendar, Award, DollarSign, Droplet, Home as HomeIcon, ShoppingCart } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Legend } from "recharts";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Family Dairy Farm" }] }),
  component: Dashboard,
});

function Dashboard() {
  const [records, setRecords] = useState<MilkRecordRow[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [price, setPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [cs, rs, salesRes, famRes, custRes, setRes] = await Promise.all([
        fetchCows(),
        fetchRecords(),
        supabase.from("sales").select("*").order("sale_date", { ascending: false }).limit(2000),
        supabase.from("family_consumption").select("*").order("consumption_date", { ascending: false }).limit(2000),
        supabase.from("customers").select("id,name"),
        supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
      ]);
      setCows(cs);
      setRecords(await joinRecords(rs));
      setSales(salesRes.data ?? []);
      setFamily(famRes.data ?? []);
      setCustomers(custRes.data ?? []);
      setPrice(Number(setRes.data?.milk_price_per_litre ?? 0));
      setLoading(false);
    })();
  }, []);

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const monthStart = format(startOfMonth(new Date()), "yyyy-MM-dd");

  const totalToday = records.filter((r) => r.record_date === today).reduce((s, r) => s + Number(r.total_milk), 0);
  const totalWeek = records.filter((r) => r.record_date >= weekStart).reduce((s, r) => s + Number(r.total_milk), 0);
  const totalMonth = records.filter((r) => r.record_date >= monthStart).reduce((s, r) => s + Number(r.total_milk), 0);

  const byCow = new Map<string, number>();
  records.filter((r) => r.record_date >= monthStart).forEach((r) => byCow.set(r.cow_name, (byCow.get(r.cow_name) ?? 0) + Number(r.total_milk)));
  const bestCow = [...byCow.entries()].sort((a, b) => b[1] - a[1])[0];

  // Last 14 days trend
  const days = eachDayOfInterval({ start: subDays(new Date(), 13), end: new Date() });
  const trend = days.map((d) => {
    const ds = format(d, "yyyy-MM-dd");
    const total = records.filter((r) => r.record_date === ds).reduce((s, r) => s + Number(r.total_milk), 0);
    return { date: format(d, "MMM d"), litres: Number(total.toFixed(2)) };
  });

  const cowChart = cows.map((c) => ({
    name: c.name,
    litres: Number(records.filter((r) => r.cow_id === c.id && r.record_date >= monthStart).reduce((s, r) => s + Number(r.total_milk), 0).toFixed(2)),
  }));

  // Sales / family / stock
  const totalProduced = records.reduce((s, r) => s + Number(r.total_milk), 0);
  const totalSold = sales.reduce((s, x) => s + Number(x.litres), 0);
  const totalRevenue = sales.reduce((s, x) => s + Number(x.total_amount ?? Number(x.litres) * Number(x.price_per_litre)), 0);
  const totalFamily = family.reduce((s, x) => s + Number(x.litres), 0);
  const remaining = totalProduced - totalSold - totalFamily;
  const soldMonth = sales.filter((x) => x.sale_date >= monthStart).reduce((s, x) => s + Number(x.litres), 0);
  const revenueMonth = sales.filter((x) => x.sale_date >= monthStart).reduce((s, x) => s + Number(x.total_amount ?? Number(x.litres) * Number(x.price_per_litre)), 0);
  const familyMonth = family.filter((x) => x.consumption_date >= monthStart).reduce((s, x) => s + Number(x.litres), 0);

  const custMap = new Map(customers.map((c) => [c.id, c.name]));
  const byCust = new Map<string, { litres: number; revenue: number }>();
  sales.filter((x) => x.sale_date >= monthStart).forEach((x) => {
    const name = custMap.get(x.customer_id) ?? "—";
    const cur = byCust.get(name) ?? { litres: 0, revenue: 0 };
    cur.litres += Number(x.litres);
    cur.revenue += Number(x.total_amount ?? Number(x.litres) * Number(x.price_per_litre));
    byCust.set(name, cur);
  });
  const topCustomers = [...byCust.entries()].sort((a, b) => b[1].litres - a[1].litres).slice(0, 5);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Integrated farm overview · Price: {price.toFixed(2)} / L</p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Milk} label="Today" value={`${totalToday.toFixed(1)} L`} accent />
        <StatCard icon={Calendar} label="This week" value={`${totalWeek.toFixed(1)} L`} />
        <StatCard icon={TrendingUp} label="This month" value={`${totalMonth.toFixed(1)} L`} />
        <StatCard icon={Droplet} label="Remaining stock" value={`${remaining.toFixed(1)} L`} sub="Produced − Sold − Family" />
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ShoppingCart} label="Sold (month)" value={`${soldMonth.toFixed(1)} L`} />
        <StatCard icon={DollarSign} label="Revenue (month)" value={revenueMonth.toFixed(2)} />
        <StatCard icon={HomeIcon} label="Family use (month)" value={`${familyMonth.toFixed(1)} L`} />
        <StatCard icon={Award} label="Top cow (month)" value={bestCow ? `${bestCow[0]}` : "—"} sub={bestCow ? `${bestCow[1].toFixed(1)} L` : ""} />
      </div>


      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Last 14 days</CardTitle></CardHeader>
          <CardContent className="h-72">
            {loading ? <Skeleton /> : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                  <Area type="monotone" dataKey="litres" stroke="var(--color-primary)" fill="url(#g1)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Production by cow (this month)</CardTitle></CardHeader>
          <CardContent className="h-72">
            {loading ? <Skeleton /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cowChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="litres" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Top customers (this month)</CardTitle></CardHeader>
        <CardContent>
          {topCustomers.length === 0
            ? <p className="text-sm text-muted-foreground">No sales recorded this month.</p>
            : (
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground border-b">
                  <tr><th className="py-2 pr-4">#</th><th className="py-2 pr-4">Customer</th><th className="py-2 pr-4">Litres</th><th className="py-2 pr-4">Revenue</th></tr>
                </thead>
                <tbody>
                  {topCustomers.map(([name, v], i) => (
                    <tr key={name} className="border-b last:border-0">
                      <td className="py-2 pr-4 text-muted-foreground">{i + 1}</td>
                      <td className="py-2 pr-4 font-medium">{name}</td>
                      <td className="py-2 pr-4">{v.litres.toFixed(1)} L</td>
                      <td className="py-2 pr-4 font-semibold text-primary">{v.revenue.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader><CardTitle>Recent records</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b">
                <tr><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Cow</th><th className="py-2 pr-4">Morning</th><th className="py-2 pr-4">Evening</th><th className="py-2 pr-4">Total</th><th className="py-2 pr-4">By</th></tr>
              </thead>
              <tbody>
                {records.slice(0, 10).map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-4">{r.record_date}</td>
                    <td className="py-2 pr-4 font-medium">{r.cow_name}</td>
                    <td className="py-2 pr-4">{Number(r.morning_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4">{Number(r.evening_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4 font-semibold text-primary">{Number(r.total_milk).toFixed(1)} L</td>
                    <td className="py-2 pr-4">{r.entered_by_name}</td>
                  </tr>
                ))}
                {records.length === 0 && !loading && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No records yet. Add the first one!</td></tr>}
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
          <div>
            <div className={`text-xs uppercase tracking-wide ${accent ? "opacity-90" : "text-muted-foreground"}`}>{label}</div>
            <div className="text-2xl font-bold mt-1">{value}</div>
            {sub && <div className={`text-xs mt-1 ${accent ? "opacity-90" : "text-muted-foreground"}`}>{sub}</div>}
          </div>
          <Icon className={`h-8 w-8 ${accent ? "opacity-90" : "text-primary"}`} />
        </div>
      </CardContent>
    </Card>
  );
}

function Skeleton() { return <div className="h-full w-full animate-pulse bg-muted rounded-md" />; }
