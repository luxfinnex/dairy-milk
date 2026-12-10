import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchActiveCows, fetchRecords, type Cow, type MilkRecord } from "@/lib/dairy";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { FileSpreadsheet, FileText, Printer, TrendingUp, TrendingDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { ProductionTrendChart, movingAverage } from "@/components/production-trend-chart";
import {
  buildMonthlyMilkGrid,
  dailySessionTotals,
  monthlyProductionForCow,
  monthlyProductionForCows,
  sumMilkSessions,
} from "@/lib/monthly-milk";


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
  const [prevMonthTotal, setPrevMonthTotal] = useState(0);

  const [year, mon] = month.split("-").map(Number);
  const daysInMonth = new Date(year, mon, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const monthLabel = format(new Date(year, mon - 1, 1), "MMMM yyyy");

  const load = useCallback(async () => {
    const from = `${month}-01`;
    const to = `${month}-${String(daysInMonth).padStart(2, "0")}`;
    const prev = new Date(year, mon - 2, 1);
    const prevKey = format(prev, "yyyy-MM");
    const prevDays = new Date(prev.getFullYear(), prev.getMonth() + 1, 0).getDate();
    const [cs, rs, prs] = await Promise.all([
      fetchActiveCows(),
      fetchRecords({ from, to }),
      fetchRecords({ from: `${prevKey}-01`, to: `${prevKey}-${String(prevDays).padStart(2, "0")}` }),
    ]);
    setCows(cs);
    setRecords(rs);
    setPrevMonthTotal(
      prs.reduce(
        (s, r) => s + Number(r.morning_milk) + Number(r.evening_milk) + Number(r.midday_milk ?? 0),
        0,
      ),
    );
  }, [month, daysInMonth, year, mon]);

  useEffect(() => {
    void load();
  }, [load]);

  // Live refresh whenever milk records are added, edited, or deleted.
  useEffect(() => {
    const channel = supabase
      .channel("monthly-sheet-milk")
      .on("postgres_changes", { event: "*", schema: "public", table: "milk_records" }, () => {
        void load();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const grid = useMemo(() => {
    return buildMonthlyMilkGrid(cows.map((cow) => cow.id), days, records);
  }, [cows, records, days]);

  const fmt = (n: number) => (n > 0 ? n.toFixed(1) : "");

  const cowIds = cows.map((cow) => cow.id);
  const cowMonthlyTotal = (cowId: string) => monthlyProductionForCow(grid.get(cowId), days);
  const dayTotals = (day: number) => {
    const sessions = dailySessionTotals(grid, cowIds, day);
    return { ...sessions, total: sumMilkSessions(sessions) };
  };
  const monthlyGrandTotal = monthlyProductionForCows(grid, cowIds, days);
  const generated = format(new Date(), "yyyy-MM-dd HH:mm");

  // ---- Trend chart data (Daily Grand Totals) ----
  const trendPoints = useMemo(
    () => days.map((d) => ({ day: d, total: dayTotals(d).total })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, grid, cows],
  );
  const stats = useMemo(() => {
    const recorded = trendPoints.filter((p) => p.total > 0);
    const high = recorded.reduce<{ day: number; total: number } | null>((a, p) => (!a || p.total > a.total ? p : a), null);
    const low = recorded.reduce<{ day: number; total: number } | null>((a, p) => (!a || p.total < a.total ? p : a), null);
    const avg = recorded.length ? recorded.reduce((s, p) => s + p.total, 0) / recorded.length : 0;
    const trendPct = prevMonthTotal > 0 ? ((monthlyGrandTotal - prevMonthTotal) / prevMonthTotal) * 100 : null;
    return { high, low, avg, trendPct };
  }, [trendPoints, prevMonthTotal, monthlyGrandTotal]);



  function downloadExcel() {
    const lastColumn = 1 + days.length * 3;
    const rows: (string | number)[][] = [
      [FARM_NAME],
      [`Monthly Milk Production Sheet — ${monthLabel}`],
      ["Cow", ...days.flatMap((day) => [`Day ${day}`, "", ""]), "Monthly Total"],
      ["", ...days.flatMap(() => ["M", "MD", "E"]), ""],
      ...cows.map((cow) => [
        cow.name,
        ...days.flatMap((day) => {
          const sessions = grid.get(cow.id)?.get(day);
          return [sessions?.morning ? Number(sessions.morning.toFixed(1)) : "", sessions?.midday ? Number(sessions.midday.toFixed(1)) : "", sessions?.evening ? Number(sessions.evening.toFixed(1)) : ""];
        }),
        Number(cowMonthlyTotal(cow.id).toFixed(1)),
      ]),
      ["SESSION TOTALS", ...days.flatMap((day) => {
        const totals = dayTotals(day);
        return [fmt(totals.morning), fmt(totals.midday), fmt(totals.evening)];
      }), Number(monthlyGrandTotal.toFixed(1))],
      ["DAILY GRAND TOTAL", ...days.flatMap((day) => [dayTotals(day).total ? Number(dayTotals(day).total.toFixed(1)) : "", "", ""]), Number(monthlyGrandTotal.toFixed(1))],
    ];
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastColumn } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastColumn } },
      { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
      { s: { r: 2, c: lastColumn }, e: { r: 3, c: lastColumn } },
      ...days.map((_, index) => ({
        s: { r: 2, c: 1 + index * 3 },
        e: { r: 2, c: 3 + index * 3 },
      })),
      ...days.map((_, index) => ({
        s: { r: rows.length - 1, c: 1 + index * 3 },
        e: { r: rows.length - 1, c: 3 + index * 3 },
      })),
    ];
    worksheet["!merges"] = merges;
    worksheet["!cols"] = [
      { wch: 22 },
      ...days.flatMap(() => [{ wch: 8 }, { wch: 8 }, { wch: 8 }]),
      { wch: 14 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Monthly Milk Sheet");
    XLSX.writeFile(workbook, `milk-sheet-${month}.xlsx`);
  }

  function downloadPDF() {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const midpoint = Math.ceil(days.length / 2);
    const daySections = [days.slice(0, midpoint), days.slice(midpoint)].filter((section) => section.length > 0);

    const drawSheetPage = (pageDays: number[], continued: boolean) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...DARK_GREEN);
      doc.text(FARM_NAME, pageW / 2, 9, { align: "center" });
      doc.setFontSize(11);
      doc.setTextColor(0, 0, 0);
      doc.text(`Monthly Milk Production Sheet${continued ? " — Continued" : ""}`, pageW / 2, 14, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`Month: ${monthLabel} · Days ${pageDays[0]}–${pageDays[pageDays.length - 1]}`, 8, 20);
      doc.text(`Generated: ${generated}`, pageW - 8, 20, { align: "right" });

      const head1: any[] = [{ content: "Cow", rowSpan: 2, styles: { valign: "middle", halign: "left" } }];
      pageDays.forEach((day) => head1.push({ content: `Day ${day}`, colSpan: 3, styles: { halign: "center" } }));
      head1.push({ content: "Monthly\nTotal", rowSpan: 2, styles: { valign: "middle", fillColor: DARK_GREEN, textColor: 255 } });

      const head2: any[] = [];
      pageDays.forEach(() => {
        head2.push({ content: "M", styles: { textColor: GREEN, fontStyle: "bold" } });
        head2.push({ content: "MD", styles: { textColor: [20, 83, 45], fontStyle: "bold" } });
        head2.push({ content: "E", styles: { textColor: [0, 0, 0], fontStyle: "bold" } });
      });

      const body: any[] = cows.map((cow) => {
        const row: any[] = [{ content: cow.name, styles: { fontStyle: "bold", halign: "left" } }];
        for (const day of pageDays) {
          const sessions = grid.get(cow.id)?.get(day) ?? { morning: 0, midday: 0, evening: 0 };
          row.push({ content: fmt(sessions.morning), styles: { textColor: GREEN } });
          row.push({ content: fmt(sessions.midday), styles: { textColor: DARK_GREEN } });
          row.push({ content: fmt(sessions.evening), styles: { textColor: [0, 0, 0] } });
        }
        row.push({ content: cowMonthlyTotal(cow.id).toFixed(1), styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" } });
        return row;
      });

      const sessionRow: any[] = [{ content: "SESSION TOTALS", styles: { fontStyle: "bold", halign: "left", fillColor: LIGHT_GREEN } }];
      for (const day of pageDays) {
        const totals = dayTotals(day);
        sessionRow.push({ content: fmt(totals.morning), styles: { textColor: GREEN, fontStyle: "bold", fillColor: LIGHT_GREEN } });
        sessionRow.push({ content: fmt(totals.midday), styles: { textColor: DARK_GREEN, fontStyle: "bold", fillColor: LIGHT_GREEN } });
        sessionRow.push({ content: fmt(totals.evening), styles: { textColor: [0, 0, 0], fontStyle: "bold", fillColor: LIGHT_GREEN } });
      }
      sessionRow.push({ content: monthlyGrandTotal.toFixed(1), styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" } });
      body.push(sessionRow);

      const grandRow: any[] = [{ content: "DAILY GRAND TOTAL", styles: { fontStyle: "bold", halign: "left", fillColor: LIGHT_GREEN } }];
      for (const day of pageDays) {
        const totals = dayTotals(day);
        grandRow.push({
          content: totals.total > 0 ? totals.total.toFixed(1) : "",
          colSpan: 3,
          styles: { fontStyle: "bold", fillColor: LIGHT_GREEN, halign: "center" },
        });
      }
      grandRow.push({ content: monthlyGrandTotal.toFixed(1), styles: { fillColor: DARK_GREEN, textColor: 255, fontStyle: "bold" } });
      body.push(grandRow);

      autoTable(doc, {
        head: [head1, head2], body, startY: 23, theme: "grid",
        styles: { fontSize: 6, cellPadding: 0.45, lineColor: [0, 0, 0], lineWidth: 0.1, halign: "center", valign: "middle" },
        headStyles: { fillColor: [240, 253, 244], textColor: [20, 83, 45], fontSize: 6, halign: "center", lineColor: [0, 0, 0], lineWidth: 0.1 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        margin: { left: 6, right: 6 },
        tableWidth: "auto",
      });
    };

    daySections.forEach((section, index) => {
      if (index > 0) doc.addPage("a4", "landscape");
      drawSheetPage(section, index > 0);
    });

    // ---- Trend chart page (vector, prints crisply on A4) ----
    doc.addPage("a4", "landscape");
    const cw = pageW - 20;
    const chartX = 12, chartY = 34, chartW = cw, chartH = 100;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...DARK_GREEN);
    doc.text(`Milk Production Trend — ${monthLabel}`, chartX, 14);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    const trendTxt =
      stats.trendPct === null ? "n/a" : `${stats.trendPct >= 0 ? "+" : ""}${stats.trendPct.toFixed(1)}% vs previous month`;
    doc.text(
      [
        `Highest: ${stats.high ? `${stats.high.total.toFixed(1)} L (Day ${stats.high.day})` : "-"}    ` +
          `Lowest: ${stats.low ? `${stats.low.total.toFixed(1)} L (Day ${stats.low.day})` : "-"}`,
        `Average: ${stats.avg.toFixed(1)} L/day    Monthly Total: ${monthlyGrandTotal.toFixed(1)} L    Trend: ${trendTxt}`,
      ],
      chartX,
      21,
    );

    const vals = trendPoints.map((p) => p.total);
    const ma = movingAverage(vals, 7);
    const yMaxP = Math.ceil(Math.max(1, ...vals) * 1.15);
    const px = (i: number) => chartX + (vals.length <= 1 ? chartW / 2 : (i * chartW) / (vals.length - 1));
    const py = (v: number) => chartY + chartH - (v / yMaxP) * chartH;

    // grid + axes
    doc.setLineWidth(0.15);
    for (let i = 0; i <= 4; i++) {
      const v = (yMaxP / 4) * i;
      doc.setDrawColor(200, 200, 200);
      doc.line(chartX, py(v), chartX + chartW, py(v));
      doc.setTextColor(110, 110, 110);
      doc.setFontSize(6);
      doc.text(v.toFixed(0), chartX - 2, py(v) + 1, { align: "right" });
    }
    trendPoints.forEach((p, i) => {
      if (i % 2 === 0 || i === trendPoints.length - 1) {
        doc.text(String(p.day), px(i), chartY + chartH + 5, { align: "center" });
      }
    });
    doc.setTextColor(60, 60, 60);
    doc.setFontSize(7);
    doc.text("Litres", chartX - 8, chartY + chartH / 2, { align: "center", angle: 90 });
    doc.text("Day of month", chartX + chartW / 2, chartY + chartH + 11, { align: "center" });

    // shaded area under the curve
    doc.setFillColor(...LIGHT_GREEN);
    vals.forEach((v, i) => {
      if (i === vals.length - 1) return;
      const x1 = px(i), x2 = px(i + 1);
      doc.triangle(x1, py(v), x2, py(vals[i + 1]), x1, chartY + chartH, "F");
      doc.triangle(x2, py(vals[i + 1]), x2, chartY + chartH, x1, chartY + chartH, "F");
    });

    // production line, green rising / red falling
    doc.setLineWidth(0.6);
    vals.forEach((v, i) => {
      if (i === vals.length - 1) return;
      if (vals[i + 1] >= v) doc.setDrawColor(21, 128, 61);
      else doc.setDrawColor(220, 38, 38);
      doc.line(px(i), py(v), px(i + 1), py(vals[i + 1]));
    });

    // 7-day moving average (dashed light green)
    doc.setDrawColor(134, 239, 172);
    doc.setLineWidth(0.5);
    (doc as any).setLineDashPattern?.([1.5, 1.2], 0);
    for (let i = 0; i < ma.length - 1; i++) {
      const a = ma[i], b = ma[i + 1];
      if (a === null || b === null) continue;
      doc.line(px(i), py(a), px(i + 1), py(b));
    }
    (doc as any).setLineDashPattern?.([], 0);

    // markers
    doc.setDrawColor(20, 83, 45);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.3);
    vals.forEach((v, i) => doc.circle(px(i), py(v), 0.8, "FD"));

    const finalY = chartY + chartH + 18;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK_GREEN);
    doc.text("Summary", 8, finalY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.text(`Total Cows: ${cows.length}`, 8, finalY + 5);
    doc.text(`Monthly Grand Total: ${monthlyGrandTotal.toFixed(1)} L`, 8, finalY + 10);
    doc.text("Morning, Midday, and Evening are shown separately. Active cows only.", 8, finalY + 15);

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
                    {days.map((d) => (<th key={d} colSpan={3} style={{ position: "sticky", top: 0, zIndex: 20, backgroundColor: "#f0fdf4" }}>Day {d}</th>))}
                    <th rowSpan={2} style={{ position: "sticky", top: 0, zIndex: 20, backgroundColor: "#14532d", color: "white" }}>Monthly<br />Total</th>
                  </tr>
                  <tr>
                    {days.map((d) => (
                      <Fragment key={d}>
                        <th style={{ position: "sticky", top: 22, zIndex: 20, backgroundColor: "#f0fdf4", color: "#15803d" }}>M</th>
                        <th style={{ position: "sticky", top: 22, zIndex: 20, backgroundColor: "#f0fdf4", color: "#14532d" }}>MD</th>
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
                          const v = grid.get(c.id)?.get(d) ?? { morning: 0, midday: 0, evening: 0 };
                          return (
                            <Fragment key={d}>
                              <td style={{ color: "#15803d" }}>{fmt(v.morning)}</td>
                              <td style={{ color: "#14532d" }}>{fmt(v.midday)}</td>
                              <td style={{ color: "#000" }}>{fmt(v.evening)}</td>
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
                          <td style={{ color: "#15803d", backgroundColor: "#dcfce7" }}>{fmt(t.morning)}</td>
                          <td style={{ color: "#14532d", backgroundColor: "#dcfce7" }}>{fmt(t.midday)}</td>
                          <td style={{ color: "#000", backgroundColor: "#dcfce7" }}>{fmt(t.evening)}</td>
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

            {/* Milk Production Trend */}
            <div className="mt-5 px-1 break-inside-avoid">
              <div className="font-bold text-sm mb-2" style={{ color: "#14532d" }}>Milk Production Trend — {monthLabel}</div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">
                {[
                  { label: "Highest", value: stats.high ? `${stats.high.total.toFixed(1)} L` : "—", sub: stats.high ? `Day ${stats.high.day}` : "" },
                  { label: "Lowest", value: stats.low ? `${stats.low.total.toFixed(1)} L` : "—", sub: stats.low ? `Day ${stats.low.day}` : "" },
                  { label: "Average", value: `${stats.avg.toFixed(1)} L`, sub: "per recorded day" },
                  { label: "Monthly Total", value: `${monthlyGrandTotal.toFixed(1)} L`, sub: monthLabel },
                ].map((s) => (
                  <div key={s.label} className="rounded-md border px-2 py-1.5" style={{ borderColor: "#bbf7d0", backgroundColor: "#f0fdf4" }}>
                    <div className="text-[10px] uppercase tracking-wide text-neutral-600">{s.label}</div>
                    <div className="font-bold text-sm" style={{ color: "#14532d" }}>{s.value}</div>
                    <div className="text-[9px] text-neutral-500">{s.sub}</div>
                  </div>
                ))}
                <div className="rounded-md border px-2 py-1.5" style={{ borderColor: "#bbf7d0", backgroundColor: "#f0fdf4" }}>
                  <div className="text-[10px] uppercase tracking-wide text-neutral-600">Trend</div>
                  <div
                    className="font-bold text-sm flex items-center gap-1"
                    style={{ color: stats.trendPct === null ? "#525252" : stats.trendPct >= 0 ? "#15803d" : "#dc2626" }}
                  >
                    {stats.trendPct === null ? "—" : (
                      <>
                        {stats.trendPct >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {`${stats.trendPct >= 0 ? "+" : ""}${stats.trendPct.toFixed(1)}%`}
                      </>
                    )}
                  </div>
                  <div className="text-[9px] text-neutral-500">vs previous month</div>
                </div>
              </div>
              <ProductionTrendChart points={trendPoints} />
            </div>


            <div className="mt-4 px-1">
              <div className="font-bold text-sm mb-1" style={{ color: "#14532d" }}>Summary</div>
              <div className="text-xs grid grid-cols-2 gap-2 max-w-md">
                <div><strong>Total Cows:</strong> {cows.length}</div>
                <div><strong>Monthly Grand Total:</strong> {monthlyGrandTotal.toFixed(1)} L</div>
                <div className="col-span-2 text-[10px] text-neutral-600">Morning, Midday, and Evening are shown separately. Active cows only.</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
