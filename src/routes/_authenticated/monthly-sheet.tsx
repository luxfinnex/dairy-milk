import { createFileRoute } from "@tanstack/react-router";
import { Fragment } from "react";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchCows, fetchRecords, type Cow, type MilkRecord } from "@/lib/dairy";
import { format } from "date-fns";
import { FileText, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const Route = createFileRoute("/_authenticated/monthly-sheet")({
  head: () => ({ meta: [{ title: "Monthly Sheet — Family Dairy Farm" }] }),
  component: MonthlySheet,
});

const FARM_NAME = "Family Dairy Farm";

function MonthlySheet() {
  const [month, setMonth] = useState(format(new Date(), "yyyy-MM"));
  const [cows, setCows] = useState<Cow[]>([]);
  const [records, setRecords] = useState<MilkRecord[]>([]);

  const [year, mon] = month.split("-").map(Number);
  const daysInMonth = new Date(year, mon, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const monthLabel = format(new Date(year, mon - 1, 1), "MMMM yyyy");

  useEffect(() => {
    (async () => {
      const from = `${month}-01`;
      const to = `${month}-${String(daysInMonth).padStart(2, "0")}`;
      const [cs, rs] = await Promise.all([fetchCows(), fetchRecords({ from, to })]);
      setCows(cs);
      setRecords(rs);
    })();
  }, [month, daysInMonth]);

  // grid[cowId][day] = { m, e }
  const grid = useMemo(() => {
    const g: Record<string, Record<number, { m: number; e: number }>> = {};
    for (const c of cows) {
      g[c.id] = {};
      for (const d of days) g[c.id][d] = { m: 0, e: 0 };
    }
    for (const r of records) {
      const d = Number(r.record_date.slice(-2));
      if (!g[r.cow_id]) continue;
      g[r.cow_id][d].m += Number(r.morning_milk);
      g[r.cow_id][d].e += Number(r.evening_milk);
    }
    return g;
  }, [cows, records, days]);

  const fmt = (n: number) => (n > 0 ? n.toFixed(1) : "");

  const cowTotals = (cowId: string) => {
    let m = 0, e = 0;
    for (const d of days) { m += grid[cowId]?.[d]?.m ?? 0; e += grid[cowId]?.[d]?.e ?? 0; }
    return { m, e, total: m + e };
  };
  const dayTotals = (d: number) => {
    let m = 0, e = 0;
    for (const c of cows) { m += grid[c.id]?.[d]?.m ?? 0; e += grid[c.id]?.[d]?.e ?? 0; }
    return { m, e };
  };
  const totalMorning = cows.reduce((s, c) => s + cowTotals(c.id).m, 0);
  const totalEvening = cows.reduce((s, c) => s + cowTotals(c.id).e, 0);
  const grandTotal = totalMorning + totalEvening;

  function downloadPDF() {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(FARM_NAME, pageW / 2, 10, { align: "center" });
    doc.setFontSize(12);
    doc.text("Monthly Milk Production Report", pageW / 2, 16, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Month: ${monthLabel}`, 10, 22);
    doc.text(`Generated: ${format(new Date(), "yyyy-MM-dd HH:mm")}`, pageW - 10, 22, { align: "right" });

    const head1: any[] = [{ content: "Cow", rowSpan: 2, styles: { valign: "middle" } }];
    days.forEach((d) => head1.push({ content: String(d), colSpan: 2, styles: { halign: "center" } }));
    head1.push({ content: "Total M", rowSpan: 2, styles: { valign: "middle" } });
    head1.push({ content: "Total E", rowSpan: 2, styles: { valign: "middle" } });
    head1.push({ content: "Grand", rowSpan: 2, styles: { valign: "middle" } });
    const head2: any[] = [];
    days.forEach(() => { head2.push("M"); head2.push("E"); });

    const body: any[] = cows.map((c) => {
      const row: any[] = [c.name];
      for (const d of days) {
        row.push(fmt(grid[c.id]?.[d]?.m ?? 0));
        row.push(fmt(grid[c.id]?.[d]?.e ?? 0));
      }
      const t = cowTotals(c.id);
      row.push(t.m.toFixed(1), t.e.toFixed(1), t.total.toFixed(1));
      return row;
    });

    const totalRow: any[] = [{ content: "TOTAL", styles: { fontStyle: "bold" } }];
    for (const d of days) {
      const t = dayTotals(d);
      totalRow.push({ content: fmt(t.m), styles: { fontStyle: "bold" } });
      totalRow.push({ content: fmt(t.e), styles: { fontStyle: "bold" } });
    }
    totalRow.push(
      { content: totalMorning.toFixed(1), styles: { fontStyle: "bold" } },
      { content: totalEvening.toFixed(1), styles: { fontStyle: "bold" } },
      { content: grandTotal.toFixed(1), styles: { fontStyle: "bold" } },
    );
    body.push(totalRow);

    autoTable(doc, {
      head: [head1, head2],
      body,
      startY: 26,
      theme: "grid",
      styles: { fontSize: 6, cellPadding: 0.6, lineColor: [0, 0, 0], lineWidth: 0.1, halign: "center" },
      headStyles: { fillColor: [25, 135, 84], textColor: 255, fontSize: 6, halign: "center" },
      columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 18 } },
      margin: { left: 5, right: 5 },
    });

    doc.save(`milk-sheet-${month}.pdf`);
  }

  return (
    <div className="space-y-6 max-w-full mx-auto">
      <style>{`@media print {
        body * { visibility: hidden; }
        #print-sheet, #print-sheet * { visibility: visible; }
        #print-sheet { position: absolute; left: 0; top: 0; width: 100%; }
        @page { size: A4 landscape; margin: 8mm; }
      }`}</style>

      <div className="flex items-center justify-between flex-wrap gap-3 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monthly Sheet</h1>
          <p className="text-muted-foreground">Traditional dairy record book layout — printable A4 landscape.</p>
        </div>
        <div className="flex gap-2 items-center">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" />Print</Button>
          <Button onClick={downloadPDF}><FileText className="h-4 w-4 mr-2" />Download PDF</Button>
        </div>
      </div>

      <Card className="print:shadow-none print:border-0">
        <CardHeader className="print:hidden">
          <CardTitle>Preview — {monthLabel}</CardTitle>
        </CardHeader>
        <CardContent className="p-2 md:p-4">
          <div id="print-sheet" className="bg-white text-black">
            <div className="text-center mb-2">
              <div className="font-bold text-lg">{FARM_NAME}</div>
              <div className="font-semibold">Monthly Milk Production Report</div>
            </div>
            <div className="flex justify-between text-xs mb-2 px-1">
              <div><strong>Month:</strong> {monthLabel}</div>
              <div><strong>Generated:</strong> {format(new Date(), "yyyy-MM-dd HH:mm")}</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[10px] [&_th]:border [&_td]:border [&_th]:border-black [&_td]:border-black [&_th]:px-1 [&_td]:px-1 [&_th]:py-0.5 [&_td]:py-0.5 [&_th]:text-center [&_td]:text-center">
                <thead>
                  <tr className="bg-primary/10">
                    <th rowSpan={2} className="text-left! sticky left-0 bg-primary/10">Cow</th>
                    {days.map((d) => (<th key={d} colSpan={2}>{d}</th>))}
                    <th rowSpan={2}>Tot M</th>
                    <th rowSpan={2}>Tot E</th>
                    <th rowSpan={2}>Grand</th>
                  </tr>
                  <tr className="bg-primary/5">
                    {days.map((d) => (
                      <Fragment key={d}>
                        <th>M</th>
                        <th>E</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cows.map((c) => {
                    const t = cowTotals(c.id);
                    return (
                      <tr key={c.id}>
                        <td className="text-left font-semibold">{c.name}</td>
                        {days.map((d) => (
                          <Fragment key={d}>
                            <td>{fmt(grid[c.id]?.[d]?.m ?? 0)}</td>
                            <td>{fmt(grid[c.id]?.[d]?.e ?? 0)}</td>
                          </Fragment>
                        ))}
                        <td className="font-semibold">{t.m.toFixed(1)}</td>
                        <td className="font-semibold">{t.e.toFixed(1)}</td>
                        <td className="font-bold">{t.total.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-primary/10 font-bold">
                    <td className="text-left">TOTAL</td>
                    {days.map((d) => {
                      const t = dayTotals(d);
                      return (
                        <Fragment key={d}>
                          <td>{fmt(t.m)}</td>
                          <td>{fmt(t.e)}</td>
                        </Fragment>
                      );
                    })}
                    <td>{totalMorning.toFixed(1)}</td>
                    <td>{totalEvening.toFixed(1)}</td>
                    <td>{grandTotal.toFixed(1)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="text-xs mt-3 px-1">
              <strong>Total Morning:</strong> {totalMorning.toFixed(1)} L &nbsp;·&nbsp;
              <strong>Total Evening:</strong> {totalEvening.toFixed(1)} L &nbsp;·&nbsp;
              <strong>Grand Total:</strong> {grandTotal.toFixed(1)} L
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
