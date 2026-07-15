import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { isOnlineByActivity } from "@/lib/presence";
import { Users, Wifi, WifiOff, ArrowRight } from "lucide-react";

type P = { id: string; full_name: string | null; email: string | null; is_online: boolean | null; last_activity_at: string | null };

/**
 * Admin-only card summarising presence. Subscribes to profile changes
 * so the counts update in real time.
 */
export function ActiveUsersCard() {
  const [rows, setRows] = useState<P[]>([]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data } = await supabase.from("profiles").select("id,full_name,email,is_online,last_activity_at");
      if (mounted) setRows((data as any) ?? []);
    }
    void load();
    const channel = supabase
      .channel("active-users-card")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (payload) => {
        const p: any = payload.new;
        setRows((prev) => prev.map((r) => (r.id === p.id ? { ...r, is_online: p.is_online, last_activity_at: p.last_activity_at } : r)));
      })
      .subscribe();
    const t = window.setInterval(() => setRows((prev) => [...prev]), 30_000);
    return () => { mounted = false; supabase.removeChannel(channel); window.clearInterval(t); };
  }, []);

  const online = rows.filter((r) => isOnlineByActivity(r.is_online, r.last_activity_at));
  const offline = rows.length - online.length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">Active Users</CardTitle>
          <Link to="/admin/activity" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Online" value={online.length} tone="online" icon={<Wifi className="h-4 w-4" />} />
          <Stat label="Offline" value={offline} tone="offline" icon={<WifiOff className="h-4 w-4" />} />
          <Stat label="Total" value={rows.length} icon={<Users className="h-4 w-4" />} />
        </div>
        {online.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Online now</div>
            <ul className="space-y-1.5">
              {online.slice(0, 5).map((u) => (
                <li key={u.id} className="flex items-center gap-2 text-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="truncate">{u.full_name || u.email}</span>
                </li>
              ))}
              {online.length > 5 && (
                <li className="text-xs text-muted-foreground">+ {online.length - 5} more</li>
              )}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone?: "online" | "offline" }) {
  const toneClass =
    tone === "online" ? "text-emerald-600 dark:text-emerald-400"
    : tone === "offline" ? "text-muted-foreground"
    : "text-primary";
  return (
    <div className="rounded-lg border p-2">
      <div className={`flex items-center justify-center gap-1 ${toneClass}`}>{icon}<span className="text-lg font-bold">{value}</span></div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}
