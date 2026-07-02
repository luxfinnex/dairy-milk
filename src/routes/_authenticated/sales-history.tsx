import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { History, Search } from "lucide-react";
import { format, subDays } from "date-fns";
import { formatKES } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/sales-history")({
  head: () => ({ meta: [{ title: "Sales History — Family Dairy Farm" }] }),
  component: SalesHistoryPage,
});

type Customer = { id: string; name: string };
type Sale = {
  id: string; customer_id: string; sale_date: string; litres: number;
  price_per_litre: number; total_amount: number; notes: string | null;
};
type SaleRow = Sale & { customer_name: string };

function SalesHistoryPage() {
  const [from, setFrom] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [{ data: cs }, { data: ss }] = await Promise.all([
      supabase.from("customers").select("id,name"),
      supabase.from("sales").select("*").gte("sale_date", from).lte("sale_date", to).order("sale_date", { ascending: false }).limit(2000),
    ]);
    const cMap = new Map((cs ?? []).map((c: any) => [c.id, c.name]));
    setRows((ss ?? []).map((s: any) => ({ ...s, customer_name: cMap.get(s.customer_id) ?? "—" })));
    setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [from, to]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.customer_name.toLowerCase().includes(q) || (r.notes ?? "").toLowerCase().includes(q));
  }, [rows, search]);

  // Daily summary
  const daily = useMemo(() => {
    const m = new Map<string, { litres: number; revenue: number; count: number }>();
    filtered.forEach((s) => {
      const cur = m.get(s.sale_date) ?? { litres: 0, revenue: 0, count: 0 };
      cur.litres += Number(s.litres);
      cur.revenue += Number(s.total_amount);
      cur.count += 1;
      m.set(s.sale_date, cur);
    });
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const totalL = filtered.reduce((a, r) => a + Number(r.litres), 0);
  const totalR = filtered.reduce((a, r) => a + Number(r.total_amount), 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><History className="h-7 w-7 text-primary" /> Sales History</h1>
        <p className="text-muted-foreground">Search past sales by date or customer.</p>
      </div>

      <Card>
        <CardContent className="pt-6 grid gap-3 md:grid-cols-4">
          <div className="space-y-2"><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-2"><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="space-y-2 md:col-span-2">
            <Label>Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Customer or note…" className="pl-9" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3">
        <Stat label="Days in range" value={String(daily.length)} />
        <Stat label="Total litres" value={`${totalL.toFixed(1)} L`} />
        <Stat label="Total revenue" value={formatKES(totalR)} />
      </div>

      <Card>
        <CardHeader><CardTitle>Daily Revenue Summary</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr><th className="py-3 px-4">Date</th><th className="py-3 px-4">Customer Frequency</th><th className="py-3 px-4">Litres</th><th className="py-3 px-4">Revenue</th></tr>
              </thead>
              <tbody>
                {daily.map(([d, v]) => (
                  <tr key={d} className="border-b last:border-0">
                    <td className="py-2 px-4 font-medium">{d}</td>
                    <td className="py-2 px-4">{v.count}</td>
                    <td className="py-2 px-4">{v.litres.toFixed(1)} L</td>
                    <td className="py-2 px-4 font-semibold text-primary">{formatKES(v.revenue)}</td>
                  </tr>
                ))}
                {!loading && daily.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">No sales in range.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>All entries</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr><th className="py-3 px-4">Date</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4">Litres</th><th className="py-3 px-4">Price/L</th><th className="py-3 px-4">Total</th><th className="py-3 px-4">Notes</th></tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2 px-4">{s.sale_date}</td>
                    <td className="py-2 px-4 font-medium">{s.customer_name}</td>
                    <td className="py-2 px-4">{Number(s.litres).toFixed(1)} L</td>
                    <td className="py-2 px-4">{formatKES(s.price_per_litre)}</td>
                    <td className="py-2 px-4 font-semibold text-primary">{formatKES(s.total_amount)}</td>
                    <td className="py-2 px-4 text-muted-foreground">{s.notes || "—"}</td>
                  </tr>
                ))}
                {!loading && filtered.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No results.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card><CardContent className="pt-6">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </CardContent></Card>
  );
}
