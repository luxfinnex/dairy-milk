import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ShoppingCart, Plus, Trash2, Droplet } from "lucide-react";
import { format } from "date-fns";
import { formatKES } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/sales")({
  head: () => ({ meta: [{ title: "Daily Sales — Family Dairy Farm" }] }),
  component: SalesPage,
});

type Customer = { id: string; name: string };
type Sale = {
  id: string; customer_id: string; sale_date: string; litres: number;
  price_per_litre: number; total_amount: number; notes: string | null; entered_by: string;
};
type SaleRow = Sale & { customer_name: string };

function SalesPage() {
  const { user, isAdmin } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [todaySales, setTodaySales] = useState<SaleRow[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [producedToday, setProducedToday] = useState<number>(0);
  const [familyToday, setFamilyToday] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const today = format(new Date(), "yyyy-MM-dd");

  // form
  const [customerId, setCustomerId] = useState<string>("");
  const [date, setDate] = useState<string>(today);
  const [litres, setLitres] = useState<string>("");
  const [pricePerLitre, setPricePerLitre] = useState<string>("");
  const [notes, setNotes] = useState("");

  async function load() {
    setLoading(true);
    const [{ data: cs }, { data: ss }, { data: settings }, { data: prod }, { data: fam }] = await Promise.all([
      supabase.from("customers").select("id,name").order("name"),
      supabase.from("sales").select("*").eq("sale_date", today).order("created_at", { ascending: false }),
      supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
      supabase.from("milk_records").select("morning_milk,evening_milk").eq("record_date", today),
      supabase.from("family_consumption").select("litres").eq("consumption_date", today),
    ]);
    setCustomers((cs ?? []) as Customer[]);
    const cMap = new Map((cs ?? []).map((c: any) => [c.id, c.name]));
    setTodaySales((ss ?? []).map((s: any) => ({ ...s, customer_name: cMap.get(s.customer_id) ?? "—" })));
    const p = Number(settings?.milk_price_per_litre ?? 0);
    setPrice(p);
    if (!pricePerLitre) setPricePerLitre(String(p));
    setProducedToday((prod ?? []).reduce((a: number, r: any) => a + Number(r.morning_milk ?? 0) + Number(r.evening_milk ?? 0), 0));
    setFamilyToday((fam ?? []).reduce((a: number, r: any) => a + Number(r.litres ?? 0), 0));
    setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!customerId) return toast.error("Pick a customer");
    const L = Number(litres);
    const P = Number(pricePerLitre);
    if (!(L > 0)) return toast.error("Litres must be > 0");
    if (!(P >= 0)) return toast.error("Price invalid");
    const { error } = await supabase.from("sales").insert({
      customer_id: customerId, sale_date: date, litres: L, price_per_litre: P,
      notes: notes.trim() || null, entered_by: user.id,
    });
    if (error) return toast.error(error.message);
    setLitres(""); setNotes("");
    toast.success("Sale recorded");
    load();
  }

  async function remove(s: Sale) {
    if (!confirm("Delete this sale?")) return;
    const { error } = await supabase.from("sales").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  }

  const litresToday = todaySales.reduce((a, s) => a + Number(s.litres), 0);
  const revenueToday = todaySales.reduce((a, s) => a + Number(s.total_amount), 0);
  const remaining = producedToday - litresToday - familyToday;

  const byCustomer = useMemo(() => {
    const m = new Map<string, { litres: number; revenue: number }>();
    todaySales.forEach((s) => {
      const cur = m.get(s.customer_name) ?? { litres: 0, revenue: 0 };
      cur.litres += Number(s.litres);
      cur.revenue += Number(s.total_amount);
      m.set(s.customer_name, cur);
    });
    return [...m.entries()].sort((a, b) => b[1].litres - a[1].litres);
  }, [todaySales]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><ShoppingCart className="h-7 w-7 text-primary" /> Daily Sales</h1>
        <p className="text-muted-foreground">Today · {today} · Default price: {formatKES(price)} / L</p>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard label="Litres sold today" value={`${litresToday.toFixed(1)} L`} />
        <StatCard label="Revenue today" value={formatKES(revenueToday)} accent />
        <StatCard label="Customers today" value={String(byCustomer.length)} />
        <StatCard label="Remaining milk" value={`${remaining.toFixed(1)} L`} icon={<Droplet className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader><CardTitle>Record a sale</CardTitle><CardDescription>Default price comes from Settings.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={add} className="grid gap-3 md:grid-cols-5">
            <div className="space-y-2 md:col-span-2">
              <Label>Customer</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div className="space-y-2"><Label>Litres</Label><Input type="number" step="0.1" min="0" value={litres} onChange={(e) => setLitres(e.target.value)} required /></div>
            <div className="space-y-2"><Label>Price / L (KSh)</Label><Input type="number" step="0.01" min="0" value={pricePerLitre} onChange={(e) => setPricePerLitre(e.target.value)} required /></div>
            <div className="space-y-2 md:col-span-4"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} /></div>
            <div className="md:col-span-5"><Button type="submit"><Plus className="h-4 w-4 mr-2" />Record Sale</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Customer purchases today</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr><th className="py-3 px-4">Customer</th><th className="py-3 px-4">Litres</th><th className="py-3 px-4">Revenue</th></tr>
              </thead>
              <tbody>
                {byCustomer.map(([name, v]) => (
                  <tr key={name} className="border-b last:border-0">
                    <td className="py-2 px-4 font-medium">{name}</td>
                    <td className="py-2 px-4">{v.litres.toFixed(1)} L</td>
                    <td className="py-2 px-4 font-semibold text-primary">{formatKES(v.revenue)}</td>
                  </tr>
                ))}
                {!loading && byCustomer.length === 0 && <tr><td colSpan={3} className="py-8 text-center text-muted-foreground">No sales yet today.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Today's sales entries</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Litres</th><th className="py-3 px-4">Price/L</th>
                  <th className="py-3 px-4">Total</th><th className="py-3 px-4">Notes</th>
                  {isAdmin && <th className="py-3 px-4 w-16"></th>}
                </tr>
              </thead>
              <tbody>
                {todaySales.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2 px-4 font-medium">{s.customer_name}</td>
                    <td className="py-2 px-4">{Number(s.litres).toFixed(1)} L</td>
                    <td className="py-2 px-4">{formatKES(s.price_per_litre)}</td>
                    <td className="py-2 px-4 font-semibold text-primary">{formatKES(s.total_amount)}</td>
                    <td className="py-2 px-4 text-muted-foreground">{s.notes || "—"}</td>
                    {isAdmin && <td className="py-2 px-4"><Button size="icon" variant="ghost" onClick={() => remove(s)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
                  </tr>
                ))}
                {!loading && todaySales.length === 0 && <tr><td colSpan={isAdmin ? 6 : 5} className="py-8 text-center text-muted-foreground">No sales recorded today.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, accent, icon }: { label: string; value: string; accent?: boolean; icon?: React.ReactNode }) {
  return (
    <Card className={accent ? "bg-[image:var(--gradient-primary)] text-primary-foreground border-0 shadow-[var(--shadow-elegant)]" : ""}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <div className={`text-xs uppercase tracking-wide ${accent ? "opacity-90" : "text-muted-foreground"}`}>{label}</div>
            <div className="text-2xl font-bold mt-1">{value}</div>
          </div>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
