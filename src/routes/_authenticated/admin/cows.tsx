import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { fetchCows, type Cow } from "@/lib/dairy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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

  async function toggle(c: Cow) {
    const next = c.status === "active" ? "inactive" : "active";
    const { error } = await supabase.from("cows").update({ status: next }).eq("id", c.id);
    if (error) return toast.error(error.message);
    load();
  }
  async function remove(c: Cow) {
    const { error } = await supabase.from("cows").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    load();
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div><h1 className="text-3xl font-bold tracking-tight">Cows</h1><p className="text-muted-foreground">Add, deactivate, or remove cows. Deactivated cows are hidden from milk entry, charts, averages and active-cow stats — their past records are kept.</p></div>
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
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b bg-muted/40"><tr><th className="py-3 px-4">Name</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 w-40">Actions</th></tr></thead>
            <tbody>
              {cows.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="py-3 px-4 font-medium">{c.name}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${c.status === "active" ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>{c.status}</span>
                  </td>
                  <td className="py-3 px-4 flex gap-2">
                    <Confirm
                      title={c.status === "active" ? `Deactivate ${c.name}?` : `Activate ${c.name}?`}
                      description={c.status === "active"
                        ? "This cow will no longer appear in milk entry, dashboard charts, averages or active-cow stats. Existing records stay intact."
                        : "This cow will appear again in milk entry, charts and active-cow stats."}
                      action={c.status === "active" ? "Deactivate" : "Activate"}
                      onConfirm={() => toggle(c)}
                      trigger={<Button size="sm" variant="outline">{c.status === "active" ? "Deactivate" : "Activate"}</Button>}
                    />
                    <Confirm
                      title={`Remove ${c.name}?`}
                      description="This permanently deletes the cow. Production records linked to it may also be affected."
                      action="Remove"
                      destructive
                      onConfirm={() => remove(c)}
                      trigger={<Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Confirm({ title, description, action, onConfirm, trigger, destructive }: {
  title: string; description: string; action: string; onConfirm: () => void;
  trigger: React.ReactNode; destructive?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}
            onClick={onConfirm}
          >
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
