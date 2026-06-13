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
import { Settings as SettingsIcon, Sun, Moon, Monitor, Download, Upload } from "lucide-react";
import { getStoredTheme, setTheme, type Theme } from "@/lib/theme";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Family Dairy Farm" }] }),
  component: SettingsPage,
});

const FARM_KEY = "fd-farm-info";
const NOTIF_KEY = "fd-notifications";
const REPORT_KEY = "fd-report-prefs";

function SettingsPage() {
  const { isAdmin, user } = useAuth();
  const [price, setPrice] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [theme, setThemeState] = useState<Theme>(getStoredTheme());

  // Profile
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");

  // Farm info (local)
  const [farm, setFarm] = useState<{ name: string; location: string; owner: string }>(() => {
    try { return JSON.parse(localStorage.getItem(FARM_KEY) ?? "") || { name: "", location: "", owner: "" }; }
    catch { return { name: "", location: "", owner: "" }; }
  });

  // Notifications (local)
  const [notif, setNotif] = useState<{ daily: boolean; lowStock: boolean }>(() => {
    try { return JSON.parse(localStorage.getItem(NOTIF_KEY) ?? "") || { daily: true, lowStock: true }; }
    catch { return { daily: true, lowStock: true }; }
  });

  // Report prefs (local)
  const [reports, setReports] = useState<{ defaultRange: string; format: string }>(() => {
    try { return JSON.parse(localStorage.getItem(REPORT_KEY) ?? "") || { defaultRange: "30", format: "pdf" }; }
    catch { return { defaultRange: "30", format: "pdf" }; }
  });

  useEffect(() => {
    (async () => {
      const [{ data: settings }, { data: profile }] = await Promise.all([
        supabase.from("app_settings").select("milk_price_per_litre").eq("id", true).maybeSingle(),
        user ? supabase.from("profiles").select("full_name,phone_number").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      setPrice(String(settings?.milk_price_per_litre ?? 0));
      setFullName(profile?.full_name ?? "");
      setPhone(profile?.phone_number ?? "");
      setLoading(false);
    })();
  }, [user]);

  async function savePrice(e: React.FormEvent) {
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
    toast.success("Saved");
  }

  function pickTheme(t: Theme) {
    setTheme(t);
    setThemeState(t);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({
      full_name: fullName.trim(), phone_number: phone.trim(),
    }).eq("id", user.id);
    if (error) return toast.error(error.message);
    toast.success("Profile updated");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd.length < 8) return toast.error("Password must be at least 8 characters");
    if (newPwd !== confirmPwd) return toast.error("Passwords don't match");
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    if (error) return toast.error(error.message);
    setNewPwd(""); setConfirmPwd("");
    toast.success("Password changed");
  }

  function saveFarm(e: React.FormEvent) {
    e.preventDefault();
    localStorage.setItem(FARM_KEY, JSON.stringify(farm));
    toast.success("Farm info saved");
  }
  function saveNotif() {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notif));
    toast.success("Saved");
  }
  function saveReports() {
    localStorage.setItem(REPORT_KEY, JSON.stringify(reports));
    toast.success("Saved");
  }

  async function backup() {
    const tables = ["cows", "milk_records", "customers", "sales", "family_consumption", "app_settings"] as const;
    const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
    for (const t of tables) {
      const { data, error } = await supabase.from(t).select("*");
      if (error) { toast.error(`${t}: ${error.message}`); return; }
      out[t] = data;
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dairy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup downloaded");
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><SettingsIcon className="h-7 w-7 text-primary" /> Settings</h1>
        <p className="text-muted-foreground">Theme, profile, farm info, and more.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Appearance</CardTitle><CardDescription>Choose light, dark, or follow your system.</CardDescription></CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Button variant={theme === "light" ? "default" : "outline"} onClick={() => pickTheme("light")}><Sun className="h-4 w-4 mr-2" />Light</Button>
          <Button variant={theme === "dark" ? "default" : "outline"} onClick={() => pickTheme("dark")}><Moon className="h-4 w-4 mr-2" />Dark</Button>
          <Button variant={theme === "system" ? "default" : "outline"} onClick={() => pickTheme("system")}><Monitor className="h-4 w-4 mr-2" />System</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Profile</CardTitle><CardDescription>{user?.email}</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2"><Label>Full name</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} /></div>
            <div className="space-y-2"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></div>
            <div className="md:col-span-2"><Button type="submit">Save profile</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2"><Label>New password</Label><Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} minLength={8} required /></div>
            <div className="space-y-2"><Label>Confirm</Label><Input type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} minLength={8} required /></div>
            <div className="md:col-span-2"><Button type="submit">Update password</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Currency</CardTitle><CardDescription>All monetary values display in this currency.</CardDescription></CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-xs">
            <Label>Currency</Label>
            <Select value="KES" disabled>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="KES">Kenyan Shilling (KSh)</SelectItem></SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Default: KES. Format example — KSh 1,250.00</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Milk price</CardTitle><CardDescription>Default price per litre for new sales.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={savePrice} className="flex items-end gap-3 flex-wrap">
            <div className="space-y-2">
              <Label htmlFor="price">Price per litre (KSh)</Label>
              <Input id="price" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!isAdmin || loading} required />
            </div>
            {isAdmin
              ? <Button type="submit" disabled={saving || loading}>{saving ? "Saving…" : "Save"}</Button>
              : <p className="text-sm text-muted-foreground">Admins only.</p>}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Farm information</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveFarm} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2"><Label>Farm name</Label><Input value={farm.name} onChange={(e) => setFarm({ ...farm, name: e.target.value })} maxLength={100} /></div>
            <div className="space-y-2"><Label>Location</Label><Input value={farm.location} onChange={(e) => setFarm({ ...farm, location: e.target.value })} maxLength={150} /></div>
            <div className="space-y-2 md:col-span-2"><Label>Owner</Label><Input value={farm.owner} onChange={(e) => setFarm({ ...farm, owner: e.target.value })} maxLength={100} /></div>
            <div className="md:col-span-2"><Button type="submit">Save farm info</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-3"><input type="checkbox" checked={notif.daily} onChange={(e) => setNotif({ ...notif, daily: e.target.checked })} />Daily production reminder</label>
          <label className="flex items-center gap-3"><input type="checkbox" checked={notif.lowStock} onChange={(e) => setNotif({ ...notif, lowStock: e.target.checked })} />Low remaining-milk alert</label>
          <Button onClick={saveNotif}>Save notifications</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Report preferences</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Default range (days)</Label>
            <Select value={reports.defaultRange} onValueChange={(v) => setReports({ ...reports, defaultRange: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Export format</Label>
            <Select value={reports.format} onValueChange={(v) => setReports({ ...reports, format: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="pdf">PDF</SelectItem><SelectItem value="excel">Excel</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2"><Button onClick={saveReports}>Save preferences</Button></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Backup & restore</CardTitle><CardDescription>Download all farm data as JSON. Restore is manual (contact admin).</CardDescription></CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Button onClick={backup}><Download className="h-4 w-4 mr-2" />Download backup</Button>
          <Button variant="outline" disabled><Upload className="h-4 w-4 mr-2" />Restore (coming soon)</Button>
        </CardContent>
      </Card>

      {isAdmin && (
        <Card>
          <CardHeader><CardTitle>User management</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Manage users and roles in the Admin → Users page.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
