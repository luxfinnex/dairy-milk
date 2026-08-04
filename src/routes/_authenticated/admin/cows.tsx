import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { fetchCows, archiveCow, restoreCow, type Cow } from "@/lib/dairy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Archive, Undo2 } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/cows")({
  head: () => ({ meta: [{ title: "Manage Cows — Family Dairy Farm" }] }),
  component: AdminCows,
});

function AdminCows() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [cows, setCows] = useState<Cow[]>([]);
  const [name, setName] = useState("");

  async function load() { setCows(await fetchCows()); }
  useEffect(() => { load(); }, []);

  if (authLoading) return null;
  if (!isAdmin) return <p className="text-muted-foreground">Admins only.</p>;

  const active = cows.filter((c) => c.status === "active");
  const archived = cows.filter((c) => c.status !== "active");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const { error } = await supabase.from("cows").insert({ name: n });
    if (error) return toast.error(error.message);
    setName("");
    toast.success("Cow added");
    load();
  }

  async function restore(c: Cow) {
    try { await restoreCow(c.id); toast.success(`${c.name} is active again`); load(); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cows</h1>
        <p className="text-muted-foreground">
          Add cows or archive them when sold or deceased. Archived cows disappear from milk entry, quick actions and default
          dashboard charts — all of their history stays permanently available in{" "}
          <Link to="/archived-cows" className="underline">Archived Cows</Link>.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Add a cow</CardTitle><CardDescription>Pick a unique name.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={add} className="flex items-end gap-2">
            <div className="flex-1 space-y-2"><Label htmlFor="n">Name</Label><Input id="n" value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} /></div>
            <Button type="submit"><Plus className="h-4 w-4 mr-2" />Add</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Active herd ({active.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b bg-muted/40"><tr><th className="py-3 px-4">Name</th><th className="py-3 px-4 w-40">Actions</th></tr></thead>
            <tbody>
              {active.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="py-3 px-4 font-medium">{c.name}</td>
                  <td className="py-3 px-4"><ArchiveDialog cow={c} onDone={load} /></td>
                </tr>
              ))}
              {active.length === 0 && <tr><td colSpan={2} className="py-6 px-4 text-center text-muted-foreground">No active cows yet.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {archived.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Archived ({archived.length})</CardTitle>
            <CardDescription>History is preserved. Restore a cow to bring it back into production.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground border-b bg-muted/40"><tr><th className="py-3 px-4">Name</th><th className="py-3 px-4">Reason</th><th className="py-3 px-4">Date</th><th className="py-3 px-4 w-32">Actions</th></tr></thead>
              <tbody>
                {archived.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-3 px-4 font-medium">{c.name}</td>
                    <td className="py-3 px-4 capitalize">{c.archive_reason ?? c.status}</td>
                    <td className="py-3 px-4">{c.archived_at ?? "—"}</td>
                    <td className="py-3 px-4">
                      <Button size="sm" variant="outline" onClick={() => restore(c)}><Undo2 className="h-4 w-4 mr-1" />Restore</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ArchiveDialog({ cow, onDone }: { cow: Cow; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<"sold" | "died" | null>(null);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [price, setPrice] = useState("");
  const [buyer, setBuyer] = useState("");
  const [cause, setCause] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  function reset() { setReason(null); setPrice(""); setBuyer(""); setCause(""); setNotes(""); setDate(format(new Date(), "yyyy-MM-dd")); }

  async function submit() {
    if (!reason) return;
    setSaving(true);
    try {
      await archiveCow(cow.id, {
        archive_reason: reason,
        archived_at: date,
        sale_price: reason === "sold" && price !== "" ? Number(price) : null,
        buyer_name: reason === "sold" ? buyer.trim() || null : null,
        cause: reason === "died" ? cause.trim() || null : null,
        archive_notes: notes.trim() || null,
      });
      toast.success(`${cow.name} archived (${reason})`);
      setOpen(false); reset(); onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Archive className="h-4 w-4 mr-1" />Archive</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive {cow.name}</DialogTitle>
          <DialogDescription>
            All milk, sales and production history is kept. The cow is removed from milk entry and active herd lists.
          </DialogDescription>
        </DialogHeader>

        {!reason ? (
          <div className="space-y-3">
            <p className="text-sm font-medium">Was the cow sold or did it die?</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setReason("sold")}>Sold</Button>
              <Button variant="outline" onClick={() => setReason("died")}>Died</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="ad">{reason === "sold" ? "Date sold" : "Date of death"}</Label>
              <Input id="ad" type="date" value={date} onChange={(e) => setDate(e.target.value)} max={format(new Date(), "yyyy-MM-dd")} />
            </div>
            {reason === "sold" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="ap">Sale price (optional)</Label>
                  <Input id="ap" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="KSh" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ab">Buyer name (optional)</Label>
                  <Input id="ab" value={buyer} onChange={(e) => setBuyer(e.target.value)} maxLength={80} />
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="ac">Cause (optional)</Label>
                <Input id="ac" value={cause} onChange={(e) => setCause(e.target.value)} maxLength={120} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="an">Notes</Label>
              <Textarea id="an" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </div>
          </div>
        )}

        <DialogFooter>
          {reason && <Button variant="ghost" onClick={reset}>Back</Button>}
          <Button disabled={!reason || saving} onClick={submit}>{saving ? "Archiving…" : "Archive cow"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

