import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Home, Plus, Trash2, Droplet } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/_authenticated/family")({
  head: () => ({ meta: [{ title: "Family Consumption — Family Dairy Farm" }] }),
  component: FamilyPage,
});

type Row = { id: string; consumption_date: string; litres: number; notes: string | null; entered_by: string };

function FamilyPage() {
  const { user, isAdmin } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [litres, setLitres] = useState("");
  const [notes, setNotes] = useState("");
  const [producedToday, setProducedToday] = useState(0);
  const [soldToday, setSoldToday] = useState(0);
  const [loading, setLoading] = useState(true);

  const today = format(new Date(), "yyyy-MM-dd");

  async function load() {
    setLoading(true);
    const [{ data, error }, { data: prod }, { data: sold }] = await Promise.all([
      supabase.from("family_consumption").select("*").order("consumption_date", { ascending: false }).limit(500),
      supabase.from("milk_records").select("morning_milk,midday_milk,evening_milk").eq("record_date", today),
      supabase.from("sales").select("litres").eq("sale_date", today),
    ]);
    if (error) toast.error(error.message);
    setRows((data ?? []) as Row[]);
    setProducedToday((prod ?? []).reduce((a: number, r: any) => a + Number(r.morning_milk ?? 0) + Number(r.midday_milk ?? 0) + Number(r.evening_milk ?? 0), 0));
    setSoldToday((sold ?? []).reduce((a: number, r: any) => a + Number(r.litres ?? 0), 0));
    setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const L = Number(litres);
    if (!(L > 0)) return toast.error("Litres must be > 0");
    const { error } = await supabase.from("family_consumption").insert({
      consumption_date: date, litres: L, notes: notes.trim() || null, entered_by: user.id,
    });
    if (error) return toast.error(error.message);
    setLitres(""); setNotes("");
    toast.success("Recorded");
    load();
  }

  async function remove(r: Row) {
    if (!confirm("Delete this entry?")) return;
    const { error } = await supabase.from("family_consumption").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    load();
  }

  const familyToday = rows.filter((r) => r.consumption_date === today).reduce((a, r) => a + Number(r.litres), 0);
  const remaining = producedToday - soldToday - familyToday;
  const total = rows.reduce((a, r) => a + Number(r.litres), 0);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Home className="h-7 w-7 text-primary" /> Family Consumption</h1>
        <p className="text-muted-foreground">Track milk used by the family.</p>
      </div>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Stat label="Produced today" value={`${producedToday.toFixed(1)} L`} />
        <Stat label="Sold today" value={`${soldToday.toFixed(1)} L`} />
        <Stat label="Family today" value={`${familyToday.toFixed(1)} L`} />
        <Stat label="Remaining for family" value={`${remaining.toFixed(1)} L`} icon={<Droplet className="h-5 w-5 text-primary" />} accent />
      </div>

      <Card>
        <CardHeader><CardTitle>Add entry</CardTitle><CardDescription>Remaining = Production − Sales − Family.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={add} className="grid gap-3 md:grid-cols-4">
            <div className="space-y-2"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div className="space-y-2"><Label>Litres</Label><Input type="number" step="0.1" min="0" value={litres} onChange={(e) => setLitres(e.target.value)} required /></div>
            <div className="space-y-2 md:col-span-2"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} /></div>
            <div className="md:col-span-4"><Button type="submit"><Plus className="h-4 w-4 mr-2" />Add</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>History · Total {total.toFixed(1)} L</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b bg-muted/40">
              <tr><th className="py-3 px-4">Date</th><th className="py-3 px-4">Litres</th><th className="py-3 px-4">Notes</th><th className="py-3 px-4 w-16"></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-2 px-4">{r.consumption_date}</td>
                  <td className="py-2 px-4 font-semibold">{Number(r.litres).toFixed(1)} L</td>
                  <td className="py-2 px-4 text-muted-foreground">{r.notes || "—"}</td>
                  <td className="py-2 px-4">{(isAdmin || r.entered_by === user?.id) && <Button size="icon" variant="ghost" onClick={() => remove(r)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}</td>
                </tr>
              ))}
              {!loading && rows.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">No entries yet.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, accent, icon }: { label: string; value: string; accent?: boolean; icon?: React.ReactNode }) {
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
