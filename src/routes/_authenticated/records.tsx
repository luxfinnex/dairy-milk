import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchCows, fetchRecords, joinRecords, type Cow, type MilkRecordRow } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Trash2, FileSpreadsheet, FileText } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/export";

export const Route = createFileRoute("/_authenticated/records")({
  head: () => ({ meta: [{ title: "All Records — Family Dairy Farm" }] }),
  component: RecordsPage,
});

function RecordsPage() {
  const { isAdmin } = useAuth();
  const [records, setRecords] = useState<MilkRecordRow[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [search, setSearch] = useState("");
  const [cowFilter, setCowFilter] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [cs, rs] = await Promise.all([
      fetchCows(),
      fetchRecords({ from: from || undefined, to: to || undefined, cowId: cowFilter === "all" ? undefined : cowFilter }),
    ]);
    setCows(cs);
    setRecords(await joinRecords(rs));
    setLoading(false);
  }
  useEffect(() => { load(); }, [cowFilter, from, to]);

  const filtered = useMemo(
    () => records.filter((r) => !search || r.cow_name.toLowerCase().includes(search.toLowerCase()) || r.entered_by_name.toLowerCase().includes(search.toLowerCase())),
    [records, search],
  );

  async function remove(id: string) {
    if (!confirm("Delete this record?")) return;
    const { error } = await supabase.from("milk_records").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  }

  function exportXlsx() {
    exportToExcel(
      filtered.map((r) => ({ Date: r.record_date, Cow: r.cow_name, Morning_L: r.morning_milk, Midday_L: r.midday_milk ?? 0, Evening_L: r.evening_milk, Total_L: r.total_milk, Entered_By: r.entered_by_name })),
      "milk-records",
    );
  }
  function exportPdf() {
    exportToPDF(
      "Milk Records",
      ["Date", "Cow", "Morning (L)", "Midday (L)", "Evening (L)", "Total (L)", "By"],
      filtered.map((r) => [r.record_date, r.cow_name, Number(r.morning_milk).toFixed(1), Number(r.midday_milk ?? 0).toFixed(1), Number(r.evening_milk).toFixed(1), Number(r.total_milk).toFixed(1), r.entered_by_name]),
      "milk-records",
    );
  }


  const grandTotal = filtered.reduce((s, r) => s + Number(r.total_milk), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Milk Records</h1>
          <p className="text-muted-foreground">{filtered.length} records · {grandTotal.toFixed(1)} L total</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportXlsx}><FileSpreadsheet className="h-4 w-4 mr-2" />Excel</Button>
          <Button variant="outline" onClick={exportPdf}><FileText className="h-4 w-4 mr-2" />PDF</Button>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Filters</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input placeholder="Search cow or user…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={cowFilter} onValueChange={setCowFilter}>
              <SelectTrigger><SelectValue placeholder="All cows" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cows</SelectItem>
                {cows.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} placeholder="To" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Cow</th>
                  <th className="py-3 px-4">Morning</th>
                  <th className="py-3 px-4">Midday</th>
                  <th className="py-3 px-4">Evening</th>

                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Entered by</th>
                  {isAdmin && <th className="py-3 px-4 w-12" />}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-2 px-4">{r.record_date}</td>
                    <td className="py-2 px-4 font-medium">{r.cow_name}</td>
                    <td className="py-2 px-4">{Number(r.morning_milk).toFixed(1)} L</td>
                    <td className="py-2 px-4">{Number(r.midday_milk ?? 0).toFixed(1)} L</td>
                    <td className="py-2 px-4">{Number(r.evening_milk).toFixed(1)} L</td>

                    <td className="py-2 px-4 font-semibold text-primary">{Number(r.total_milk).toFixed(1)} L</td>
                    <td className="py-2 px-4">{r.entered_by_name}</td>
                    {isAdmin && (
                      <td className="py-2 px-4"><Button size="icon" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>
                    )}
                  </tr>
                ))}
                {!loading && filtered.length === 0 && <tr><td colSpan={isAdmin ? 8 : 7} className="py-12 text-center text-muted-foreground">No records found.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
