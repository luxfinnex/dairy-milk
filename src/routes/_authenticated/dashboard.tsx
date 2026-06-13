import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchRecords, fetchCows, joinRecords, type Cow, type MilkRecordRow } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { Milk, DollarSign, Droplet, ShoppingCart, ClipboardEdit, Users as UsersIcon, History, Home as HomeIcon } from "lucide-react";
import { formatKES } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Family Dairy Farm" }] }),
  component: Dashboard,
});

function Dashboard() {
  const [records, setRecords] = useState<MilkRecordRow[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [salesToday, setSalesToday] = useState<any[]>([]);
  const [familyToday, setFamilyToday] = useState<any[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [price, setPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    (async () => {
      const [cs, rs, salesRes, famRes, custRes, setRes] = await Promise.all([
        fetchCows(),
        fetchRecords(),
        supabase.from("sales").select("*").eq("sale_date", today),
        supabase.from("family_consumption").select("*").eq("consumption_date", today),
        supabase.from("customers").select("id,name"),
        supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
      ]);
      setCows(cs);
      setRecords(await joinRecords(rs));
      setSalesToday(salesRes.data ?? []);
      setFamilyToday(famRes.data ?? []);
      setCustomers(custRes.data ?? []);
      setPrice(Number(setRes.data?.milk_price_per_litre ?? 0));
      setLoading(false);
    })();
  }, [today]);

  const todayRecords = records.filter((r) => r.record_date === today);
  const producedToday = todayRecords.reduce((s, r) => s + Number(r.total_milk), 0);
  const litresSoldToday = salesToday.reduce((s, x) => s + Number(x.litres), 0);
  const revenueToday = salesToday.reduce((s, x) => s + Number(x.total_amount ?? Number(x.litres) * Number(x.price_per_litre)), 0);
  const familyTodayL = familyToday.reduce((s, x) => s + Number(x.litres), 0);
  const remaining = producedToday - litresSoldToday - familyTodayL;

  const custMap = new Map(customers.map((c) => [c.id, c.name]));
  const byCust = new Map<string, { litres: number; revenue: number }>();
  salesToday.forEach((x) => {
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
        <p className="text-muted-foreground">{today} · Price: {formatKES(price)} / L</p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Milk} label="Today's production" value={`${producedToday.toFixed(1)} L`} accent />
        <StatCard icon={DollarSign} label="Today's revenue" value={formatKES(revenueToday)} />
        <StatCard icon={ShoppingCart} label="Litres sold today" value={`${litresSoldToday.toFixed(1)} L`} />
        <StatCard icon={Droplet} label="Remaining milk" value={`${remaining.toFixed(1)} L`} sub="Produced − Sold − Family" />
      </div>

      <Card>
        <CardHeader><CardTitle>Quick access</CardTitle></CardHeader>
        <CardContent className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <QuickLink to="/record" icon={ClipboardEdit} label="Record Milk" />
          <QuickLink to="/sales" icon={ShoppingCart} label="Daily Sales" />
          <QuickLink to="/customers" icon={UsersIcon} label="Customers" />
          <QuickLink to="/family" icon={HomeIcon} label="Family Use" />
          <QuickLink to="/sales-history" icon={History} label="Sales History" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Top customers today</CardTitle></CardHeader>
        <CardContent>
          {topCustomers.length === 0
            ? <p className="text-sm text-muted-foreground">No sales recorded today.</p>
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
                      <td className="py-2 pr-4 font-semibold text-primary">{formatKES(v.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </CardContent>
      </Card>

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

function QuickLink({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="flex flex-col items-center justify-center gap-2 rounded-lg border bg-card p-4 hover:bg-accent transition-colors">
      <Icon className="h-6 w-6 text-primary" />
      <span className="text-sm font-medium">{label}</span>
    </Link>
  );
}
