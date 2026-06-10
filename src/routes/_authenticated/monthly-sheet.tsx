import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchCows, fetchRecords, type Cow, type MilkRecord } from "@/lib/dairy";
import { format } from "date-fns";
import { FileText, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const Route = createFileRoute("/_authenticated/monthly-sheet")({
  head: () => ({ meta: [{ title: "Monthly Sheet — Family Dairy" }] }),
  component: MonthlySheet,
});

const FARM_NAME = "FAMILY DAIRY";
const GREEN: [number, number, number] = [21, 128, 61]; // #15803d
const DARK_GREEN: [number, number, number] = [20, 83, 45];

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
  const monthlyMorningTotal = days.reduce((s, d) => s + dayTotals(d).m, 0);
  const monthlyEveningTotal = days.reduce((s, d) => s + dayTotals(d).e, 0);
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

    // header rows
    const head1: any[] = [{ content: "Cow", rowSpan: 2, styles: { valign: "middle", halign: "left" } }];
    days.forEach((d) =>
      head1.push({ content: `Day ${d}`, colSpan: 2, styles: { halign: "center" } }),
    );
    head1.push({ content: "Monthly\nGrand Total", rowSpan: 2, styles: { valign: "middle", fillColor: DARK_GREEN, textColor: 255 } });

    const head2: any[] = [];
    days.forEach(() => {
      head2.push({ content: "M", styles: { textColor: GREEN, fontStyle: "bold" } });
      head2.push({ content: "E", styles: { textColor: [0, 0, 0], fontStyle: "bold" } });
    });

    // body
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

    // Daily total row (M and E only)
    const totalRow: any[] = [{ content: "DAILY TOTAL", styles: { fontStyle: "bold", halign: "left", fillColor: [220, 252, 231] } }];
    for (const d of days) {
      const t = dayTotals(d);
      totalRow.push({ content: fmt(t.m), styles: { textColor: GREEN, fontStyle: "bold", fillColor: [220, 252, 231] } });
      totalRow.push({ content: fmt(t.e), styles: { textColor: [0, 0, 0], fontStyle: "bold", fillColor: [220, 252, 231] } });
    }
    totalRow.push({
      content: monthlyGrandTotal.toFixed(1),
      styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" },
    });
    body.push(totalRow);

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

    // Daily production summary table
    const summaryHead: any[] = [
      { content: "Day", styles: { halign: "center" } },
      { content: "Morning Total", styles: { halign: "center", textColor: GREEN } },
      { content: "Evening Total", styles: { halign: "center" } },
      { content: "Daily Total", styles: { halign: "center", fontStyle: "bold" } },
    ];
    const summaryBody: any[] = days.map((d) => {
      const t = dayTotals(d);
      return [
        { content: `Day ${d}`, styles: { halign: "center" } },
        { content: fmt(t.m), styles: { halign: "center", textColor: GREEN } },
        { content: fmt(t.e), styles: { halign: "center" } },
        { content: t.total > 0 ? t.total.toFixed(1) : "", styles: { halign: "center", fontStyle: "bold" } },
      ];
    });
    summaryBody.push([
      { content: "MONTHLY TOTAL", styles: { halign: "center", fontStyle: "bold", fillColor: [220, 252, 231] } },
      { content: fmt(monthlyMorningTotal), styles: { halign: "center", textColor: GREEN, fontStyle: "bold", fillColor: [220, 252, 231] } },
      { content: fmt(monthlyEveningTotal), styles: { halign: "center", fontStyle: "bold", fillColor: [220, 252, 231] } },
      { content: monthlyGrandTotal.toFixed(1), styles: { halign: "center", fontStyle: "bold", fillColor: [220, 252, 231] } },
    ]);

    autoTable(doc, {
      head: [summaryHead],
      body: summaryBody,
      startY: finalY + 14,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 1, lineColor: [0, 0, 0], lineWidth: 0.1, halign: "center", valign: "middle" },
      headStyles: { fillColor: [240, 253, 244], textColor: [20, 83, 45], fontSize: 8, halign: "center", lineColor: [0, 0, 0], lineWidth: 0.1 },
      margin: { left: 4, right: 4 },
      tableWidth: "auto",
    });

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
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[9px] [&_th]:border [&_td]:border [&_th]:border-black [&_td]:border-black [&_th]:px-1 [&_td]:px-1 [&_th]:py-0.5 [&_td]:py-0.5 [&_th]:text-center [&_td]:text-center">
                <thead>
                  <tr style={{ backgroundColor: "#f0fdf4" }}>
                    <th rowSpan={2} className="text-left!">Cow</th>
                    {days.map((d) => (<th key={d} colSpan={2}>Day {d}</th>))}
                    <th rowSpan={2} style={{ backgroundColor: "#14532d", color: "white" }}>Monthly<br />Grand Total</th>
                  </tr>
                  <tr style={{ backgroundColor: "#f0fdf4" }}>
                    {days.map((d) => (
                      <Fragment key={d}>
                        <th style={{ color: "#15803d" }}>M</th>
                        <th style={{ color: "#000" }}>E</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cows.map((c, idx) => {
                    const monthly = cowMonthlyTotal(c.id);
                    return (
                      <tr key={c.id} style={idx % 2 ? { backgroundColor: "#f9fafb" } : undefined}>
                        <td className="text-left font-semibold">{c.name}</td>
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
                  <tr style={{ backgroundColor: "#dcfce7" }} className="font-bold">
                    <td className="text-left">DAILY TOTAL</td>
                    {days.map((d) => {
                      const t = dayTotals(d);
                      return (
                        <Fragment key={d}>
                          <td style={{ color: "#15803d" }}>{fmt(t.m)}</td>
                          <td style={{ color: "#000" }}>{fmt(t.e)}</td>
                        </Fragment>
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
              </div>
            </div>

            <div className="mt-4 px-1">
              <div className="font-bold text-sm mb-1" style={{ color: "#14532d" }}>Daily Production Summary</div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[9px] [&_th]:border [&_td]:border [&_th]:border-black [&_td]:border-black [&_th]:px-1 [&_td]:px-1 [&_th]:py-0.5 [&_td]:py-0.5 [&_th]:text-center [&_td]:text-center">
                  <thead>
                    <tr style={{ backgroundColor: "#f0fdf4" }}>
                      <th>Day</th>
                      <th style={{ color: "#15803d" }}>Morning Total</th>
                      <th>Evening Total</th>
                      <th>Daily Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {days.map((d) => {
                      const t = dayTotals(d);
                      return (
                        <tr key={d} style={d % 2 === 0 ? { backgroundColor: "#f9fafb" } : undefined}>
                          <td>Day {d}</td>
                          <td style={{ color: "#15803d" }}>{fmt(t.m)}</td>
                          <td>{fmt(t.e)}</td>
                          <td className="font-bold">{t.total > 0 ? t.total.toFixed(1) : ""}</td>
                        </tr>
                      );
                    })}
                    <tr style={{ backgroundColor: "#dcfce7" }} className="font-bold">
                      <td>MONTHLY TOTAL</td>
                      <td style={{ color: "#15803d" }}>{fmt(monthlyMorningTotal)}</td>
                      <td>{fmt(monthlyEveningTotal)}</td>
                      <td>{monthlyGrandTotal.toFixed(1)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
