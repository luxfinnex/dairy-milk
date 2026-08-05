import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchActiveCows, fetchRecords, type Cow, type MilkRecord } from "@/lib/dairy";
import { format } from "date-fns";
import { FileText, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const Route = createFileRoute("/_authenticated/monthly-sheet")({
  head: () => ({ meta: [{ title: "Monthly Sheet — Family Dairy" }] }),
  component: MonthlySheet,
});

const FARM_NAME = "FAMILY DAIRY";
const GREEN: [number, number, number] = [21, 128, 61];
const DARK_GREEN: [number, number, number] = [20, 83, 45];
const LIGHT_GREEN: [number, number, number] = [220, 252, 231];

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
      const [cs, rs] = await Promise.all([fetchActiveCows(), fetchRecords({ from, to })]);
      setCows(cs);
      setRecords(rs);
    })();
  }, [month, daysInMonth]);

  // Monthly sheets show only Morning and Evening; midday litres are merged into Evening.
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
      g[r.cow_id][d].e += Number(r.evening_milk) + Number(r.midday_milk ?? 0);
    }
    return g;
  }, [cows, records, days]);

  const fmt = (n: number) => (n > 0 ? n.toFixed(1) : "");

  const cowMonthlyTotal = (cowId: string) => {
    let t = 0;
    for (const d of days) {
      const v = grid[cowId]?.[d];
      if (v) t += v.m + v.e;
    }
    return t;
  };
  const dayTotals = (d: number) => {
    let m = 0, e = 0;
    for (const c of cows) {
      m += grid[c.id]?.[d]?.m ?? 0;
      e += grid[c.id]?.[d]?.e ?? 0;
    }
    return { m, e, total: m + e };
  };
  const monthlyGrandTotal = cows.reduce((s, c) => s + cowMonthlyTotal(c.id), 0);
  const generated = format(new Date(), "yyyy-MM-dd HH:mm");

  function downloadPDF() {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...DARK_GREEN);
    doc.text(FARM_NAME, pageW / 2, 9, { align: "center" });
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text("Monthly Milk Production Sheet", pageW / 2, 14, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Month: ${monthLabel}`, 8, 20);
    doc.text(`Generated: ${generated}`, pageW - 8, 20, { align: "right" });

    const head1: any[] = [{ content: "Cow", rowSpan: 2, styles: { valign: "middle", halign: "left" } }];
    days.forEach((d) =>
      head1.push({ content: `Day ${d}`, colSpan: 2, styles: { halign: "center" } }),
    );
    head1.push({ content: "Monthly\nTotal", rowSpan: 2, styles: { valign: "middle", fillColor: DARK_GREEN, textColor: 255 } });

    const head2: any[] = [];
    days.forEach(() => {
      head2.push({ content: "M", styles: { textColor: GREEN, fontStyle: "bold" } });
      head2.push({ content: "E", styles: { textColor: [0, 0, 0], fontStyle: "bold" } });
    });

    const body: any[] = cows.map((c) => {
      const row: any[] = [{ content: c.name, styles: { fontStyle: "bold", halign: "left" } }];
      for (const d of days) {
        const v = grid[c.id]?.[d] ?? { m: 0, e: 0 };
        row.push({ content: fmt(v.m), styles: { textColor: GREEN } });
        row.push({ content: fmt(v.e), styles: { textColor: [0, 0, 0] } });
      }
      row.push({
        content: cowMonthlyTotal(c.id).toFixed(1),
        styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" },
      });
      return row;
    });

    // SESSION TOTALS row (M & E per day)
    const totalRow: any[] = [{ content: "SESSION TOTALS", styles: { fontStyle: "bold", halign: "left", fillColor: LIGHT_GREEN } }];
    for (const d of days) {
      const t = dayTotals(d);
      totalRow.push({ content: fmt(t.m), styles: { textColor: GREEN, fontStyle: "bold", fillColor: LIGHT_GREEN } });
      totalRow.push({ content: fmt(t.e), styles: { textColor: [0, 0, 0], fontStyle: "bold", fillColor: LIGHT_GREEN } });
    }
    totalRow.push({
      content: monthlyGrandTotal.toFixed(1),
      styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" },
    });
    body.push(totalRow);

    // DAILY GRAND TOTALS row (single value spanning both M & E columns per day)
    const grandRow: any[] = [{ content: "DAILY GRAND TOTAL", styles: { fontStyle: "bold", halign: "left", fillColor: LIGHT_GREEN } }];
    for (const d of days) {
      const t = dayTotals(d);
      grandRow.push({
        content: t.total > 0 ? t.total.toFixed(1) : "",
        colSpan: 2,
        styles: { fontStyle: "bold", fillColor: LIGHT_GREEN, halign: "center" },
      });
    }
    grandRow.push({
      content: monthlyGrandTotal.toFixed(1),
      styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" },
    });
    body.push(grandRow);

    autoTable(doc, {
      head: [head1, head2],
      body,
      startY: 23,
      theme: "grid",
      styles: { fontSize: 5, cellPadding: 0.4, lineColor: [0, 0, 0], lineWidth: 0.1, halign: "center", valign: "middle" },
      headStyles: { fillColor: [240, 253, 244], textColor: [20, 83, 45], fontSize: 5, halign: "center", lineColor: [0, 0, 0], lineWidth: 0.1 },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      margin: { left: 4, right: 4 },
      tableWidth: "auto",
    });

    const finalY = (doc as any).lastAutoTable.finalY + 4;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK_GREEN);
    doc.text("Summary", 8, finalY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.text(`Total Cows: ${cows.length}`, 8, finalY + 5);
    doc.text(`Monthly Grand Total: ${monthlyGrandTotal.toFixed(1)} L`, 8, finalY + 10);
    doc.text("Evening column includes any midday milk recorded. Active cows only.", 8, finalY + 15);

    doc.save(`milk-sheet-${month}.pdf`);
  }

  return (
    <div className="space-y-6 max-w-full mx-auto">
      <style>{`@media print {
        body * { visibility: hidden; }
        #print-sheet, #print-sheet * { visibility: visible; }
        #print-sheet { position: absolute; left: 0; top: 0; width: 100%; }
        @page { size: A4 landscape; margin: 6mm; }
      }`}</style>

      <div className="flex items-center justify-between flex-wrap gap-3 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monthly Sheet</h1>
          <p className="text-muted-foreground">Professional dairy record book — printable A4 landscape.</p>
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
              <div className="font-bold text-lg" style={{ color: "#14532d" }}>{FARM_NAME}</div>
              <div className="font-semibold">Monthly Milk Production Sheet</div>
            </div>
            <div className="flex justify-between text-xs mb-2 px-1">
              <div><strong>Month:</strong> {monthLabel}</div>
              <div><strong>Generated:</strong> {generated}</div>
            </div>
            <div className="overflow-auto max-h-[70vh] border rounded print:overflow-visible print:max-h-none print:border-0">
              <table className="w-full border-collapse text-[9px] [&_th]:border [&_td]:border [&_th]:border-black [&_td]:border-black [&_th]:px-1 [&_td]:px-1 [&_th]:py-0.5 [&_td]:py-0.5 [&_th]:text-center [&_td]:text-center">
                <thead>
                  <tr>
                    <th rowSpan={2} className="text-left!" style={{ position: "sticky", left: 0, top: 0, zIndex: 40, backgroundColor: "#f0fdf4", boxShadow: "2px 0 4px -2px rgba(0,0,0,0.3)" }}>Cow</th>
                    {days.map((d) => (<th key={d} colSpan={2} style={{ position: "sticky", top: 0, zIndex: 20, backgroundColor: "#f0fdf4" }}>Day {d}</th>))}
                    <th rowSpan={2} style={{ position: "sticky", top: 0, zIndex: 20, backgroundColor: "#14532d", color: "white" }}>Monthly<br />Total</th>
                  </tr>
                  <tr>
                    {days.map((d) => (
                      <Fragment key={d}>
                        <th style={{ position: "sticky", top: 22, zIndex: 20, backgroundColor: "#f0fdf4", color: "#15803d" }}>M</th>
                        <th style={{ position: "sticky", top: 22, zIndex: 20, backgroundColor: "#f0fdf4", color: "#000" }}>E</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cows.map((c, idx) => {
                    const monthly = cowMonthlyTotal(c.id);
                    const rowBg = idx % 2 ? "#f9fafb" : "#ffffff";
                    return (
                      <tr key={c.id} style={{ backgroundColor: rowBg }}>
                        <td className="text-left font-semibold" style={{ position: "sticky", left: 0, zIndex: 10, backgroundColor: rowBg, boxShadow: "2px 0 4px -2px rgba(0,0,0,0.3)" }}>{c.name}</td>
                        {days.map((d) => {
                          const v = grid[c.id]?.[d] ?? { m: 0, e: 0 };
                          return (
                            <Fragment key={d}>
                              <td style={{ color: "#15803d" }}>{fmt(v.m)}</td>
                              <td style={{ color: "#000" }}>{fmt(v.e)}</td>
                            </Fragment>
                          );
                        })}
                        <td className="font-bold" style={{ backgroundColor: "#14532d", color: "white" }}>{monthly.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                  <tr className="font-bold">
                    <td className="text-left" style={{ position: "sticky", left: 0, zIndex: 10, backgroundColor: "#dcfce7", boxShadow: "2px 0 4px -2px rgba(0,0,0,0.3)" }}>SESSION TOTALS</td>
                    {days.map((d) => {
                      const t = dayTotals(d);
                      return (
                        <Fragment key={d}>
                          <td style={{ color: "#15803d", backgroundColor: "#dcfce7" }}>{fmt(t.m)}</td>
                          <td style={{ color: "#000", backgroundColor: "#dcfce7" }}>{fmt(t.e)}</td>
                        </Fragment>
                      );
                    })}
                    <td style={{ backgroundColor: "#14532d", color: "white" }}>{monthlyGrandTotal.toFixed(1)}</td>
                  </tr>
                  <tr className="font-bold">
                    <td className="text-left" style={{ position: "sticky", left: 0, zIndex: 10, backgroundColor: "#dcfce7", boxShadow: "2px 0 4px -2px rgba(0,0,0,0.3)" }}>DAILY GRAND TOTAL</td>
                    {days.map((d) => {
                      const t = dayTotals(d);
                      return (
                        <td key={d} colSpan={2} style={{ backgroundColor: "#dcfce7" }}>{t.total > 0 ? t.total.toFixed(1) : ""}</td>
                      );
                    })}
                    <td style={{ backgroundColor: "#14532d", color: "white" }}>{monthlyGrandTotal.toFixed(1)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 px-1">
              <div className="font-bold text-sm mb-1" style={{ color: "#14532d" }}>Summary</div>
              <div className="text-xs grid grid-cols-2 gap-2 max-w-md">
                <div><strong>Total Cows:</strong> {cows.length}</div>
                <div><strong>Monthly Grand Total:</strong> {monthlyGrandTotal.toFixed(1)} L</div>
                <div className="col-span-2 text-[10px] text-neutral-600">Evening column includes any midday milk recorded. Active cows only.</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
