import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { fetchActiveCows, fetchRecords, joinRecords, type MilkRecordRow } from "@/lib/dairy";
import { format, startOfWeek, startOfMonth } from "date-fns";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { FileSpreadsheet, FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — Family Dairy Farm" }] }),
  component: Reports,
});

function Reports() {
  const [records, setRecords] = useState<MilkRecordRow[]>([]);
  useEffect(() => {
    (async () => {
      // Reports cover active cows only; archived cows keep their history in the archive section.
      const [cows, rows] = await Promise.all([fetchActiveCows(), fetchRecords()]);
      const activeIds = new Set(cows.map((c) => c.id));
      setRecords(await joinRecords(rows.filter((r) => activeIds.has(r.cow_id))));
    })();
  }, []);

  const today = format(new Date(), "yyyy-MM-dd");
  const wkStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const moStart = format(startOfMonth(new Date()), "yyyy-MM-dd");

  const daily = useMemo(() => records.filter((r) => r.record_date === today), [records, today]);
  const weekly = useMemo(() => records.filter((r) => r.record_date >= wkStart), [records, wkStart]);
  const monthly = useMemo(() => records.filter((r) => r.record_date >= moStart), [records, moStart]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">Production summaries by period, cow, and user.</p>
      </div>

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
          <TabsTrigger value="bycow">By cow</TabsTrigger>
          <TabsTrigger value="byuser">By user</TabsTrigger>
        </TabsList>

        <TabsContent value="daily"><PeriodReport title={`Today (${today})`} rows={daily} /></TabsContent>
        <TabsContent value="weekly"><PeriodReport title={`This week (from ${wkStart})`} rows={weekly} /></TabsContent>
        <TabsContent value="monthly"><PeriodReport title={`This month (from ${moStart})`} rows={monthly} /></TabsContent>
        <TabsContent value="bycow"><GroupReport title="Production by cow (all-time)" rows={records} groupKey="cow_name" /></TabsContent>
        <TabsContent value="byuser"><GroupReport title="Production by user (all-time)" rows={records} groupKey="entered_by_name" /></TabsContent>
      </Tabs>
    </div>
  );
}

function PeriodReport({ title, rows }: { title: string; rows: MilkRecordRow[] }) {
  const total = rows.reduce((s, r) => s + Number(r.total_milk), 0);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
        <div><CardTitle>{title}</CardTitle><p className="text-sm text-muted-foreground mt-1">{rows.length} records · {total.toFixed(1)} L</p></div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcel(rows.map((r) => ({ Date: r.record_date, Cow: r.cow_name, Morning_L: r.morning_milk, Midday_L: r.midday_milk ?? 0, Evening_L: r.evening_milk, Total_L: r.total_milk, By: r.entered_by_name })), title.replace(/\W+/g, "-"))}><FileSpreadsheet className="h-4 w-4 mr-2" />Excel</Button>
          <Button variant="outline" size="sm" onClick={() => exportToPDF(title, ["Date","Cow","Morning","Midday","Evening","Total","By"], rows.map((r) => [r.record_date, r.cow_name, Number(r.morning_milk).toFixed(1), Number(r.midday_milk ?? 0).toFixed(1), Number(r.evening_milk).toFixed(1), Number(r.total_milk).toFixed(1), r.entered_by_name]), title.replace(/\W+/g, "-"))}><FileText className="h-4 w-4 mr-2" />PDF</Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground border-b"><tr><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Cow</th><th className="py-2 pr-4">Morning</th><th className="py-2 pr-4">Midday</th><th className="py-2 pr-4">Evening</th><th className="py-2 pr-4">Total</th><th className="py-2 pr-4">By</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b last:border-0"><td className="py-2 pr-4">{r.record_date}</td><td className="py-2 pr-4">{r.cow_name}</td><td className="py-2 pr-4">{Number(r.morning_milk).toFixed(1)}</td><td className="py-2 pr-4">{Number(r.midday_milk ?? 0).toFixed(1)}</td><td className="py-2 pr-4">{Number(r.evening_milk).toFixed(1)}</td><td className="py-2 pr-4 font-semibold text-primary">{Number(r.total_milk).toFixed(1)}</td><td className="py-2 pr-4">{r.entered_by_name}</td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No records.</td></tr>}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function GroupReport({ title, rows, groupKey }: { title: string; rows: MilkRecordRow[]; groupKey: "cow_name" | "entered_by_name" }) {
  const groups = new Map<string, { total: number; count: number }>();
  rows.forEach((r) => {
    const k = r[groupKey];
    const cur = groups.get(k) ?? { total: 0, count: 0 };
    cur.total += Number(r.total_milk);
    cur.count += 1;
    groups.set(k, cur);
  });
  const data = [...groups.entries()].map(([name, v]) => ({ name, records: v.count, total: Number(v.total.toFixed(2)) })).sort((a, b) => b.total - a.total);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
        <CardTitle>{title}</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcel(data, title.replace(/\W+/g, "-"))}><FileSpreadsheet className="h-4 w-4 mr-2" />Excel</Button>
          <Button variant="outline" size="sm" onClick={() => exportToPDF(title, ["Name","Records","Total (L)"], data.map((d) => [d.name, d.records, d.total]), title.replace(/\W+/g, "-"))}><FileText className="h-4 w-4 mr-2" />PDF</Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground border-b"><tr><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Records</th><th className="py-2 pr-4">Total (L)</th></tr></thead>
          <tbody>
            {data.map((d) => (<tr key={d.name} className="border-b last:border-0"><td className="py-2 pr-4 font-medium">{d.name}</td><td className="py-2 pr-4">{d.records}</td><td className="py-2 pr-4 font-semibold text-primary">{d.total.toFixed(1)}</td></tr>))}
            {data.length === 0 && <tr><td colSpan={3} className="py-8 text-center text-muted-foreground">No records.</td></tr>}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
