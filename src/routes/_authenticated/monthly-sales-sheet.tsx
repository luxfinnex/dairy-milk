import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileSpreadsheet, FileText, CalendarRange } from "lucide-react";
import { format, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { formatKES } from "@/lib/currency";
import { exportToExcel, exportToPDF } from "@/lib/export";

export const Route = createFileRoute("/_authenticated/monthly-sales-sheet")({
  head: () => ({ meta: [{ title: "Monthly Sales Sheet — Family Dairy Farm" }] }),
  component: MonthlySalesSheet,
});

type Customer = { id: string; name: string };
type Sale = {
  id: string; customer_id: string; sale_date: string; litres: number;
  price_per_litre: number; total_amount: number; notes: string | null;
};
type Row = Sale & { customer_name: string; runningLitres: number; runningRevenue: number };

function MonthlySalesSheet() {
  const todayStr = format(new Date(), "yyyy-MM");
  const [month, setMonth] = useState(todayStr);
  const [customerId, setCustomerId] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    // Determine date range: explicit from/to overrides month
    let f: string, t: string;
    if (from && to) { f = from; t = to; }
    else {
      const d = parseISO(`${month}-01`);
      f = format(startOfMonth(d), "yyyy-MM-dd");
      t = format(endOfMonth(d), "yyyy-MM-dd");
    }
    let q = supabase.from("sales").select("*")
      .gte("sale_date", f).lte("sale_date", t)
      .order("sale_date", { ascending: true })
      .order("created_at", { ascending: true });
    if (customerId !== "all") q = q.eq("customer_id", customerId);

    const [{ data: cs }, { data: ss }] = await Promise.all([
      supabase.from("customers").select("id,name").order("name"),
      q,
    ]);
    setCustomers((cs ?? []) as Customer[]);
    setSales((ss ?? []) as Sale[]);
    setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [month, customerId, from, to]);

  const rows: Row[] = useMemo(() => {
    const cMap = new Map(customers.map((c) => [c.id, c.name]));
    let rL = 0, rR = 0;
    return sales.map((s) => {
      rL += Number(s.litres);
      rR += Number(s.total_amount);
      return { ...s, customer_name: cMap.get(s.customer_id) ?? "—", runningLitres: rL, runningRevenue: rR };
    });
  }, [sales, customers]);

  const totalL = rows.length ? rows[rows.length - 1].runningLitres : 0;
  const totalR = rows.length ? rows[rows.length - 1].runningRevenue : 0;

  function exportExcel() {
    exportToExcel(
      rows.map((r) => ({
        Date: r.sale_date,
        Customer: r.customer_name,
        Litres: Number(r.litres).toFixed(2),
        "Price/L (KSh)": Number(r.price_per_litre).toFixed(2),
        "Amount Paid (KSh)": Number(r.total_amount).toFixed(2),
        "Running Litres": r.runningLitres.toFixed(2),
        "Running Revenue (KSh)": r.runningRevenue.toFixed(2),
        Notes: r.notes ?? "",
      })),
      `monthly-sales-${month}`,
    );
  }

  function exportPdf() {
    exportToPDF(
      `Monthly Sales Sheet — ${month}`,
      ["Date", "Customer", "Litres", "Price/L", "Amount", "Run. Litres", "Run. Revenue"],
      rows.map((r) => [
        r.sale_date, r.customer_name, Number(r.litres).toFixed(1),
        Number(r.price_per_litre).toFixed(2), Number(r.total_amount).toFixed(2),
        r.runningLitres.toFixed(1), r.runningRevenue.toFixed(2),
      ]),
      `monthly-sales-${month}`,
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><CalendarRange className="h-7 w-7 text-primary" /> Monthly Sales Sheet</h1>
        <p className="text-muted-foreground">Filter, review and export sales records.</p>
      </div>

      <Card>
        <CardContent className="pt-6 grid gap-3 md:grid-cols-5">
          <div className="space-y-2">
            <Label>Month</Label>
            <Input type="month" value={month} onChange={(e) => { setMonth(e.target.value); setFrom(""); setTo(""); }} />
          </div>
          <div className="space-y-2">
            <Label>Customer</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All customers</SelectItem>
                {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>From (override)</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-2"><Label>To (override)</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="flex items-end gap-2">
            <Button variant="outline" onClick={exportExcel}><FileSpreadsheet className="h-4 w-4 mr-2" />Excel</Button>
            <Button variant="outline" onClick={exportPdf}><FileText className="h-4 w-4 mr-2" />PDF</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3">
        <Stat label="Entries" value={String(rows.length)} />
        <Stat label="Total litres" value={`${totalL.toFixed(1)} L`} />
        <Stat label="Total revenue" value={formatKES(totalR)} />
      </div>

      <Card>
        <CardHeader><CardTitle>Sales</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3 text-right">Litres</th>
                  <th className="py-3 px-3 text-right">Price/L</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3 text-right">Run. Litres</th>
                  <th className="py-3 px-3 text-right">Run. Revenue</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 px-3">{r.sale_date}</td>
                    <td className="py-2 px-3 font-medium">{r.customer_name}</td>
                    <td className="py-2 px-3 text-right">{Number(r.litres).toFixed(1)}</td>
                    <td className="py-2 px-3 text-right">{formatKES(r.price_per_litre)}</td>
                    <td className="py-2 px-3 text-right font-semibold text-primary">{formatKES(r.total_amount)}</td>
                    <td className="py-2 px-3 text-right text-muted-foreground">{r.runningLitres.toFixed(1)} L</td>
                    <td className="py-2 px-3 text-right text-muted-foreground">{formatKES(r.runningRevenue)}</td>
                  </tr>
                ))}
                {!loading && rows.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">No sales in this range.</td></tr>
                )}
              </tbody>
              {rows.length > 0 && (
                <tfoot className="bg-muted/40 font-semibold">
                  <tr>
                    <td className="py-3 px-3" colSpan={2}>Total</td>
                    <td className="py-3 px-3 text-right">{totalL.toFixed(1)} L</td>
                    <td></td>
                    <td className="py-3 px-3 text-right text-primary">{formatKES(totalR)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              )}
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
