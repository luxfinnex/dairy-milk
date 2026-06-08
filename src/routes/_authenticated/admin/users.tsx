import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => ({ meta: [{ title: "Manage Users — Family Dairy Farm" }] }),
  component: AdminUsers,
});

type Profile = { id: string; full_name: string | null; email: string | null; phone_number: string | null; status: string };
type Row = Profile & { is_admin: boolean };

function AdminUsers() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);

  async function load() {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    const adminSet = new Set((roles ?? []).filter((r: any) => r.role === "admin").map((r: any) => r.user_id));
    setRows((profiles ?? []).map((p: any) => ({ ...p, is_admin: adminSet.has(p.id) })));
  }
  useEffect(() => { load(); }, []);

  if (authLoading) return null;
  if (!isAdmin) return <p className="text-muted-foreground">Admins only.</p>;

  async function toggleAdmin(r: Row) {
    if (r.is_admin) {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", r.id).eq("role", "admin");
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("user_roles").insert({ user_id: r.id, role: "admin" });
      if (error) return toast.error(error.message);
    }
    toast.success("Updated");
    load();
  }
  async function toggleStatus(r: Row) {
    const next = r.status === "active" ? "inactive" : "active";
    const { error } = await supabase.from("profiles").update({ status: next }).eq("id", r.id);
    if (error) return toast.error(error.message);
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div><h1 className="text-3xl font-bold tracking-tight">Users</h1><p className="text-muted-foreground">Manage roles and account status. New users sign up themselves.</p></div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b bg-muted/40"><tr><th className="py-3 px-4">Name</th><th className="py-3 px-4">Email</th><th className="py-3 px-4">Phone</th><th className="py-3 px-4">Role</th><th className="py-3 px-4">Status</th><th className="py-3 px-4">Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-3 px-4 font-medium">{r.full_name || "—"}</td>
                  <td className="py-3 px-4">{r.email}</td>
                  <td className="py-3 px-4">{r.phone_number || "—"}</td>
                  <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs ${r.is_admin ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{r.is_admin ? "Admin" : "Member"}</span></td>
                  <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs ${r.status === "active" ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>{r.status}</span></td>
                  <td className="py-3 px-4 flex gap-2 flex-wrap">
                    <Button size="sm" variant="outline" onClick={() => toggleAdmin(r)}>{r.is_admin ? "Revoke admin" : "Make admin"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleStatus(r)}>{r.status === "active" ? "Deactivate" : "Activate"}</Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No users yet.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
