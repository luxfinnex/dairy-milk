import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatLastSeen, isOnlineByActivity, OFFLINE_THRESHOLD_MS } from "@/lib/presence";
import { Users, Wifi, WifiOff, Search, Monitor, Smartphone } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/activity")({
  head: () => ({ meta: [{ title: "User Activity — Family Dairy" }] }),
  component: UserActivity,
});

type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  status: string;
  is_online: boolean | null;
  last_seen_at: string | null;
  last_activity_at: string | null;
  last_login_at: string | null;
  device: string | null;
  browser: string | null;
};

type Row = ProfileRow & { is_admin: boolean; online: boolean };

type Filter = "all" | "online" | "offline";
type Sort = "last_seen" | "login";

function initials(name: string | null, email: string | null) {
  const src = (name || email || "?").trim();
  const parts = src.split(/\s+/);
  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

function UserActivity() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "member">("all");
  const [sort, setSort] = useState<Sort>("last_seen");

  async function load() {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name", { ascending: true }),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    const adminSet = new Set((roles ?? []).filter((r: any) => r.role === "admin").map((r: any) => r.user_id));
    const mapped: Row[] = (profiles ?? []).map((p: any) => ({
      ...p,
      is_admin: adminSet.has(p.id),
      online: isOnlineByActivity(p.is_online, p.last_activity_at),
    }));
    setRows(mapped);
  }

  useEffect(() => {
    if (!isAdmin) return;
    void load();
    const channel = supabase
      .channel("presence-profiles")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        (payload) => {
          const p: any = payload.new;
          setRows((prev) =>
            prev.map((r) =>
              r.id === p.id
                ? {
                    ...r,
                    is_online: p.is_online,
                    last_seen_at: p.last_seen_at,
                    last_activity_at: p.last_activity_at,
                    last_login_at: p.last_login_at,
                    device: p.device,
                    browser: p.browser,
                    status: p.status,
                    online: isOnlineByActivity(p.is_online, p.last_activity_at),
                  }
                : r,
            ),
          );
        },
      )
      .subscribe();

    // Recompute "online" against the 5-minute threshold every 30s.
    const t = window.setInterval(() => {
      setTick((n) => n + 1);
      setRows((prev) => prev.map((r) => ({ ...r, online: isOnlineByActivity(r.is_online, r.last_activity_at) })));
    }, 30_000);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(t);
    };
  }, [isAdmin]);

  const filtered = useMemo(() => {
    let out = rows;
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter((r) => (r.full_name || "").toLowerCase().includes(s) || (r.email || "").toLowerCase().includes(s));
    }
    if (filter === "online") out = out.filter((r) => r.online);
    if (filter === "offline") out = out.filter((r) => !r.online);
    if (roleFilter !== "all") out = out.filter((r) => (roleFilter === "admin" ? r.is_admin : !r.is_admin));
    out = [...out].sort((a, b) => {
      const key = sort === "last_seen" ? "last_seen_at" : "last_login_at";
      const av = a[key] ? new Date(a[key] as string).getTime() : 0;
      const bv = b[key] ? new Date(b[key] as string).getTime() : 0;
      return bv - av;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, filter, roleFilter, sort, tick]);

  const onlineCount = rows.filter((r) => r.online).length;
  const offlineCount = rows.length - onlineCount;

  if (authLoading) return null;
  if (!isAdmin) return <p className="text-muted-foreground">Admins only.</p>;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">User Activity</h1>
        <p className="text-muted-foreground">Real-time presence and last-seen for all users.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Online now" value={onlineCount} icon={<Wifi className="h-5 w-5" />} tone="online" />
        <StatCard label="Offline" value={offlineCount} icon={<WifiOff className="h-5 w-5" />} tone="offline" />
        <StatCard label="Total users" value={rows.length} icon={<Users className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="flex flex-wrap gap-2">
              <SegBtn active={filter === "all"} onClick={() => setFilter("all")}>All</SegBtn>
              <SegBtn active={filter === "online"} onClick={() => setFilter("online")}>🟢 Online</SegBtn>
              <SegBtn active={filter === "offline"} onClick={() => setFilter("offline")}>🔴 Offline</SegBtn>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as any)}
                className="rounded-md border bg-background text-sm px-2 py-1"
              >
                <option value="all">All roles</option>
                <option value="admin">Admins</option>
                <option value="member">Members</option>
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="rounded-md border bg-background text-sm px-2 py-1"
              >
                <option value="last_seen">Sort: Last Seen</option>
                <option value="login">Sort: Login Time</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b bg-muted/40">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Seen</th>
                <th className="py-3 px-4">Login Time</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4">Device</th>
                <th className="py-3 px-4">Browser</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                          {initials(r.full_name, r.email)}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-background ${r.online ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
                          aria-label={r.online ? "Online" : "Offline"}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{r.full_name || "—"}</div>
                        <div className="text-xs text-muted-foreground truncate">{r.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${r.is_admin ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {r.is_admin ? "Admin" : "Member"}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${r.online ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                      <span className={`h-2 w-2 rounded-full ${r.online ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/50"}`} />
                      {r.online ? "Online" : "Offline"}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {r.online ? <span className="text-emerald-600 dark:text-emerald-400">Online Now</span> : formatLastSeen(r.last_seen_at)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">{formatLastSeen(r.last_login_at)}</td>
                  <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">{formatLastSeen(r.last_activity_at)}</td>
                  <td className="py-3 px-4 text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      {r.device === "Mobile" || r.device === "Tablet" ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                      {r.device || "—"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">{r.browser || "—"}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-10 text-center text-muted-foreground">No users match.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Users are marked offline after {Math.round(OFFLINE_THRESHOLD_MS / 60000)} minutes of inactivity.
      </p>
    </div>
  );
}

function StatCard({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone?: "online" | "offline" }) {
  const toneClass =
    tone === "online" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    : tone === "offline" ? "bg-muted text-muted-foreground"
    : "bg-primary/10 text-primary";
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-4">
        <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${toneClass}`}>{icon}</div>
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
          <div className="text-2xl font-bold">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function SegBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="sm" variant={active ? "default" : "outline"} onClick={onClick} className="h-8">
      {children}
    </Button>
  );
}
