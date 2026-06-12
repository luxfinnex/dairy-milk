import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Trash2, Plus, Users as UsersIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/customers")({
  head: () => ({ meta: [{ title: "Customers — Family Dairy Farm" }] }),
  component: CustomersPage,
});

type Customer = { id: string; name: string; phone: string | null; notes: string | null; status: string; created_at: string };

function CustomersPage() {
  const { isAdmin } = useAuth();
  const [list, setList] = useState<Customer[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("customers").select("*").order("name");
    if (error) toast.error(error.message);
    setList((data ?? []) as Customer[]);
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

  async function remove(c: Customer) {
    if (!confirm(`Remove ${c.name}?`)) return;
    const { error } = await supabase.from("customers").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    load();
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><UsersIcon className="h-7 w-7 text-primary" /> Customers</h1>
        <p className="text-muted-foreground">Manage milk buyers for sales tracking.</p>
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
                <tr><th className="py-3 px-4">Name</th><th className="py-3 px-4">Phone</th><th className="py-3 px-4">Notes</th>{isAdmin && <th className="py-3 px-4 w-24">Actions</th>}</tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-3 px-4 font-medium">{c.name}</td>
                    <td className="py-3 px-4">{c.phone || "—"}</td>
                    <td className="py-3 px-4 text-muted-foreground">{c.notes || "—"}</td>
                    {isAdmin && <td className="py-3 px-4"><Button size="icon" variant="ghost" onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
                  </tr>
                ))}
                {!loading && list.length === 0 && <tr><td colSpan={isAdmin ? 4 : 3} className="py-8 text-center text-muted-foreground">No customers yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
