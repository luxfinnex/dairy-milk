import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Trash2, Plus, Users as UsersIcon, Pencil } from "lucide-react";

export const Route = createFileRoute("/_authenticated/customers")({
  head: () => ({ meta: [{ title: "Customers — Family Dairy Farm" }] }),
  component: CustomersPage,
});

type Customer = { id: string; name: string; phone: string | null; notes: string | null; status: string; created_at: string };

function CustomersPage() {
  const { isAdmin } = useAuth();
  const [list, setList] = useState<Customer[]>([]);
  const [todayLitres, setTodayLitres] = useState<Map<string, number>>(new Map());
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<Customer | null>(null);

  async function load() {
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    const [{ data, error }, { data: salesToday }] = await Promise.all([
      supabase.from("customers").select("*").order("name"),
      supabase.from("sales").select("customer_id,litres").eq("sale_date", today),
    ]);
    if (error) toast.error(error.message);
    setList((data ?? []) as Customer[]);
    const m = new Map<string, number>();
    (salesToday ?? []).forEach((s: any) => m.set(s.customer_id, (m.get(s.customer_id) ?? 0) + Number(s.litres ?? 0)));
    setTodayLitres(m);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const { error } = await supabase.from("customers").insert({ name: n, phone: phone.trim() || null, notes: notes.trim() || null });
    if (error) return toast.error(error.message);
    setName(""); setPhone(""); setNotes("");
    toast.success("Customer added");
    load();
  }

  async function saveEdit() {
    if (!edit) return;
    const { error } = await supabase.from("customers").update({
      name: edit.name.trim(), phone: edit.phone?.trim() || null, notes: edit.notes?.trim() || null,
    }).eq("id", edit.id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    setEdit(null);
    load();
  }

  async function remove(c: Customer) {
    if (!confirm(`Remove ${c.name}?`)) return;
    const { error } = await supabase.from("customers").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><UsersIcon className="h-7 w-7 text-primary" /> Customers</h1>
        <p className="text-muted-foreground">Manage milk buyers. Today's litres per customer shown below.</p>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader><CardTitle>Add a customer</CardTitle><CardDescription>Admins only.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={add} className="grid gap-3 md:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="cn">Name</Label><Input id="cn" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} /></div>
              <div className="space-y-2"><Label htmlFor="cp">Phone</Label><Input id="cp" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></div>
              <div className="space-y-2 md:col-span-3"><Label htmlFor="cnotes">Notes</Label><Textarea id="cnotes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} /></div>
              <div className="md:col-span-3"><Button type="submit"><Plus className="h-4 w-4 mr-2" />Add Customer</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40">
                <tr><th className="py-3 px-4">Name</th><th className="py-3 px-4">Phone</th><th className="py-3 px-4">Today (L)</th><th className="py-3 px-4">Notes</th>{isAdmin && <th className="py-3 px-4 w-32">Actions</th>}</tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-3 px-4 font-medium">{c.name}</td>
                    <td className="py-3 px-4">{c.phone || "—"}</td>
                    <td className="py-3 px-4 font-semibold">{(todayLitres.get(c.id) ?? 0).toFixed(1)} L</td>
                    <td className="py-3 px-4 text-muted-foreground">{c.notes || "—"}</td>
                    {isAdmin && (
                      <td className="py-3 px-4 flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </td>
                    )}
                  </tr>
                ))}
                {!loading && list.length === 0 && <tr><td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-muted-foreground">No customers yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit customer</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div className="space-y-2"><Label>Name</Label><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Phone</Label><Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></div>
              <div className="space-y-2"><Label>Notes</Label><Textarea value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} rows={3} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
