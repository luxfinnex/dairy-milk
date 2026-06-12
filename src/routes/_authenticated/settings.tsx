import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Settings as SettingsIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Family Dairy Farm" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { isAdmin, user } = useAuth();
  const [price, setPrice] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle()
      .then(({ data }) => { setPrice(String(data?.milk_price_per_litre ?? 0)); setLoading(false); });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    const p = Number(price);
    if (!(p >= 0)) { toast.error("Invalid price"); setSaving(false); return; }
    const { error } = await supabase.from("app_settings").update({
      milk_price_per_litre: p, updated_at: new Date().toISOString(), updated_by: user?.id,
    }).eq("id", true);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Settings saved");
  }

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><SettingsIcon className="h-7 w-7 text-primary" /> Settings</h1>
        <p className="text-muted-foreground">Farm-wide configuration.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Milk price</CardTitle><CardDescription>Default price per litre for new sales.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price per litre</Label>
              <Input id="price" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!isAdmin || loading} required />
            </div>
            {isAdmin
              ? <Button type="submit" disabled={saving || loading}>{saving ? "Saving…" : "Save"}</Button>
              : <p className="text-sm text-muted-foreground">Admins only can change this value.</p>}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
