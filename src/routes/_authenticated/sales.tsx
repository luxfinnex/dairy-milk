import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ShoppingCart, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_authenticated/sales")({
  head: () => ({ meta: [{ title: "Sales — Family Dairy Farm" }] }),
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
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // form
  const [customerId, setCustomerId] = useState<string>("");
  const [date, setDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [litres, setLitres] = useState<string>("");
  const [pricePerLitre, setPricePerLitre] = useState<string>("");
  const [notes, setNotes] = useState("");

  async function load() {
    setLoading(true);
    const [{ data: cs }, { data: ss }, { data: settings }] = await Promise.all([
      supabase.from("customers").select("id,name").order("name"),
      supabase.from("sales").select("*").order("sale_date", { ascending: false }).limit(500),
      supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
    ]);
    setCustomers((cs ?? []) as Customer[]);
    const cMap = new Map((cs ?? []).map((c: any) => [c.id, c.name]));
    setSales((ss ?? []).map((s: any) => ({ ...s, customer_name: cMap.get(s.customer_id) ?? "—" })));
    const p = Number(settings?.milk_price_per_litre ?? 0);
    setPrice(p);
    if (!pricePerLitre) setPricePerLitre(String(p));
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

  const totalLitres = sales.reduce((a, s) => a + Number(s.litres), 0);
  const totalRevenue = sales.reduce((a, s) => a + Number(s.total_amount), 0);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><ShoppingCart className="h-7 w-7 text-primary" /> Sales</h1>
        <p className="text-muted-foreground">Record customer sales. Current price: {price.toFixed(2)} / L</p>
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
            <div className="space-y-2"><Label>Price / L</Label><Input type="number" step="0.01" min="0" value={pricePerLitre} onChange={(e) => setPricePerLitre(e.target.value)} required /></div>
            <div className="space-y-2 md:col-span-4"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} /></div>
            <div className="md:col-span-5"><Button type="submit"><Plus className="h-4 w-4 mr-2" />Record Sale</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3">
        <StatCard label="Total Litres Sold" value={`${totalLitres.toFixed(1)} L`} />
        <StatCard label="Total Revenue" value={totalRevenue.toFixed(2)} />
        <StatCard label="Sales Count" value={String(sales.length)} />
      </div>

      <Card>
        <CardHeader><CardTitle>Sales history</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr>
                  <th className="py-3 px-4">Date</th><th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Litres</th><th className="py-3 px-4">Price/L</th>
                  <th className="py-3 px-4">Total</th><th className="py-3 px-4">Notes</th>
                  {isAdmin && <th className="py-3 px-4 w-16"></th>}
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2 px-4">{s.sale_date}</td>
                    <td className="py-2 px-4 font-medium">{s.customer_name}</td>
                    <td className="py-2 px-4">{Number(s.litres).toFixed(1)} L</td>
                    <td className="py-2 px-4">{Number(s.price_per_litre).toFixed(2)}</td>
                    <td className="py-2 px-4 font-semibold text-primary">{Number(s.total_amount).toFixed(2)}</td>
                    <td className="py-2 px-4 text-muted-foreground">{s.notes || "—"}</td>
                    {isAdmin && <td className="py-2 px-4"><Button size="icon" variant="ghost" onClick={() => remove(s)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
                  </tr>
                ))}
                {!loading && sales.length === 0 && <tr><td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-muted-foreground">No sales yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card><CardContent className="pt-6">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </CardContent></Card>
  );
}
