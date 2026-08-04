import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchArchivedCows, fetchLifetimeTotals, fetchRecords, type Cow, type MilkRecord } from "@/lib/dairy";
import { formatKES } from "@/lib/currency";
import { Archive, HeartCrack, Coins, ChevronDown, ChevronUp } from "lucide-react";

export const Route = createFileRoute("/_authenticated/archived-cows")({
  head: () => ({
    meta: [
      { title: "Archived Cows — Family Dairy Farm" },
      { name: "description", content: "Sold and deceased cows with lifetime milk production, historical records and sale details." },
      { property: "og:title", content: "Archived Cows — Family Dairy Farm" },
      { property: "og:description", content: "Lifetime production and history for archived dairy cows." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArchivedCows,
});

function ArchivedCows() {
  const [cows, setCows] = useState<Cow[]>([]);
  const [lifetime, setLifetime] = useState<Map<string, number>>(new Map());
  const [records, setRecords] = useState<MilkRecord[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [cs, lt, rs] = await Promise.all([fetchArchivedCows(), fetchLifetimeTotals(), fetchRecords()]);
      setCows(cs); setLifetime(lt); setRecords(rs); setLoading(false);
    })();
  }, []);

  const byCow = useMemo(() => {
    const m = new Map<string, MilkRecord[]>();
    for (const r of records) {
      const arr = m.get(r.cow_id) ?? [];
      arr.push(r);
      m.set(r.cow_id, arr);
    }
    return m;
  }, [records]);

  const monthly = (cowId: string) => {
    const m = new Map<string, number>();
    for (const r of byCow.get(cowId) ?? []) {
      const k = r.record_date.slice(0, 7);
      m.set(k, (m.get(k) ?? 0) + Number(r.total_milk ?? 0));
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Archived Cows</h1>
        <p className="text-muted-foreground">
          Cows that were sold or died. They are excluded from milk entry and active herd lists, while every record stays here.
        </p>
      </div>

      {loading && <p className="text-muted-foreground">Loading…</p>}
      {!loading && cows.length === 0 && (
        <Card><CardContent className="py-10 text-center text-muted-foreground">No archived cows yet.</CardContent></Card>
      )}

      <div className="grid gap-4">
        {cows.map((c) => {
          const recs = (byCow.get(c.id) ?? []).slice().sort((a, b) => b.record_date.localeCompare(a.record_date));
          const isOpen = openId === c.id;
          const sold = c.archive_reason === "sold";
          return (
            <Card key={c.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {sold ? <Coins className="h-4 w-4 text-primary" /> : <HeartCrack className="h-4 w-4 text-destructive" />}
                    {c.name}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize text-muted-foreground">
                      {c.archive_reason ?? "archived"}
                    </span>
                  </CardTitle>
                  <CardDescription>Archived {c.archived_at ?? "—"}</CardDescription>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">Lifetime production</div>
                  <div className="text-2xl font-bold text-primary">{(lifetime.get(c.id) ?? 0).toFixed(1)} L</div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  {sold && (
                    <>
                      <div><span className="text-muted-foreground">Sale price:</span> <span className="font-medium">{c.sale_price != null ? formatKES(Number(c.sale_price)) : "—"}</span></div>
                      <div><span className="text-muted-foreground">Buyer:</span> <span className="font-medium">{c.buyer_name || "—"}</span></div>
                    </>
                  )}
                  {!sold && <div><span className="text-muted-foreground">Cause:</span> <span className="font-medium">{c.cause || "—"}</span></div>}
                  <div className="sm:col-span-2"><span className="text-muted-foreground">Notes:</span> <span className="font-medium">{c.archive_notes || "—"}</span></div>
                  <div><span className="text-muted-foreground">Recorded days:</span> <span className="font-medium">{recs.length}</span></div>
                </div>

                <Button variant="outline" size="sm" onClick={() => setOpenId(isOpen ? null : c.id)}>
                  {isOpen ? <ChevronUp className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
                  {isOpen ? "Hide history" : "View history"}
                </Button>

                {isOpen && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1 text-sm font-semibold">Monthly production</div>
                      <div className="grid gap-1 text-sm sm:grid-cols-2">
                        {monthly(c.id).map(([k, v]) => (
                          <div key={k} className="flex justify-between rounded border px-2 py-1">
                            <span>{k}</span><span className="font-semibold">{v.toFixed(1)} L</span>
                          </div>
                        ))}
                        {monthly(c.id).length === 0 && <div className="text-muted-foreground">No records.</div>}
                      </div>
                    </div>
                    <div className="overflow-auto max-h-72 rounded border">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 border-b bg-muted/60 text-left text-muted-foreground">
                          <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Morning</th><th className="px-3 py-2">Midday</th><th className="px-3 py-2">Evening</th><th className="px-3 py-2">Total</th></tr>
                        </thead>
                        <tbody>
                          {recs.map((r) => (
                            <tr key={r.id} className="border-b last:border-0">
                              <td className="px-3 py-1.5">{r.record_date}</td>
                              <td className="px-3 py-1.5">{Number(r.morning_milk).toFixed(1)}</td>
                              <td className="px-3 py-1.5">{Number(r.midday_milk ?? 0).toFixed(1)}</td>
                              <td className="px-3 py-1.5">{Number(r.evening_milk).toFixed(1)}</td>
                              <td className="px-3 py-1.5 font-semibold text-primary">{Number(r.total_milk).toFixed(1)}</td>
                            </tr>
                          ))}
                          {recs.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">No milk records.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Archive className="h-3.5 w-3.5" /> Archived cows are never deleted — their records remain part of farm history.
      </p>
    </div>
  );
}
