// PDF rendering for automated reports — server-only.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportData } from "./report-data.server";

const DARK = [20, 83, 45] as const;
const GREEN = [21, 128, 61] as const;
const LIGHT = [240, 253, 244] as const;
const RED = [220, 38, 38] as const;

function money(n: number) {
  return `KSh ${n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildFarmPdf(data: ReportData, kind: "monthly" | "weekly"): Uint8Array {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  const title = kind === "monthly" ? "Monthly Farm Report" : "Weekly Farm Report";
  const p = data.period;

  // Header band
  doc.setFillColor(...DARK);
  doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("DairyFlow", M, 13);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`${title} — ${data.farmName}${data.farmLocation ? `, ${data.farmLocation}` : ""}`, M, 20);
  doc.text(`Period: ${p.start} to ${p.end} (${p.label})`, M, 26);

  doc.setTextColor(0, 0, 0);
  let y = 38;
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, M, y);
  doc.text(`Covering: ${kind === "monthly" ? "Full calendar month" : "Monday–Sunday week"} (Africa/Nairobi)`, W - M, y, { align: "right" });
  doc.setTextColor(0, 0, 0);

  // Stat boxes
  const stats: { label: string; value: string }[] = [
    { label: "Milk produced", value: `${data.totalMilk.toFixed(1)} L` },
    { label: kind === "monthly" ? "Avg / recorded day" : "Avg / day", value: `${data.avg.toFixed(1)} L` },
    { label: "Milk sold", value: `${data.soldLitres.toFixed(1)} L` },
    { label: "Sales revenue", value: money(data.revenue) },
    { label: "Family use", value: `${data.familyLitres.toFixed(1)} L` },
    { label: "Recorded days", value: `${data.recordedDays}/${data.daily.length}` },
  ];
  const boxW = (W - 2 * M - 10) / 3;
  const boxH = 14;
  stats.forEach((s, i) => {
    const bx = M + (i % 3) * (boxW + 5);
    const by = y + 4 + Math.floor(i / 3) * (boxH + 4);
    doc.setFillColor(...LIGHT);
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(bx, by, boxW, boxH, 2, 2, "FD");
    doc.setFontSize(7);
    doc.setTextColor(90, 90, 90);
    doc.text(s.label.toUpperCase(), bx + 3, by + 5);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(s.value, bx + 3, by + 11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
  });
  y += 4 + 2 * boxH + 8;

  // Comparison
  const cmp = (cur: number, prev: number) => (prev > 0 ? `${(((cur - prev) / prev) * 100).toFixed(1)}% vs ${p.prevLabel}` : `no data for ${p.prevLabel}`);
  doc.setFontSize(9);
  doc.text(`Production trend: ${cmp(data.totalMilk, data.prevMilkTotal)}  ·  Revenue: ${cmp(data.revenue, data.prevRevenue)}`, M, y);
  y += 6;

  // Daily production chart
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text("Daily milk production", M, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  y += 4;
  const chX = M, chW = W - 2 * M, chH = 42;
  const vals = data.daily.map((d) => d.total);
  const yMax = Math.max(1, ...vals) * 1.15;
  const px = (i: number) => chX + (vals.length <= 1 ? chW / 2 : (i * chW) / (vals.length - 1));
  const py = (v: number) => y + chH - (v / yMax) * chH;
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.15);
  for (let i = 0; i <= 4; i++) {
    const v = (yMax / 4) * i;
    doc.line(chX, py(v), chX + chW, py(v));
    doc.setFontSize(6);
    doc.setTextColor(110, 110, 110);
    doc.text(v.toFixed(0), chX - 2, py(v) + 1, { align: "right" });
  }
  doc.setFillColor(...LIGHT);
  vals.forEach((v, i) => {
    if (i === vals.length - 1) return;
    const x1 = px(i), x2 = px(i + 1);
    doc.triangle(x1, py(v), x2, py(vals[i + 1]), x1, y + chH, "F");
    doc.triangle(x2, py(vals[i + 1]), x2, y + chH, x1, y + chH, "F");
  });
  doc.setLineWidth(0.6);
  vals.forEach((v, i) => {
    if (i === vals.length - 1) return;
    const seg: readonly [number, number, number] = vals[i + 1] >= v ? GREEN : RED;
    doc.setDrawColor(seg[0], seg[1], seg[2]);
    doc.line(px(i), py(v), px(i + 1), py(vals[i + 1]));
  });
  doc.setDrawColor(...DARK);
  doc.setFillColor(255, 255, 255);
  doc.setLineWidth(0.3);
  vals.forEach((v, i) => doc.circle(px(i), py(v), 0.7, "FD"));
  doc.setFontSize(6);
  doc.setTextColor(110, 110, 110);
  data.daily.forEach((d, i) => {
    if (i % 2 === 0 || i === data.daily.length - 1) doc.text(d.date.slice(8), px(i), y + chH + 4, { align: "center" });
  });
  doc.setTextColor(0, 0, 0);
  y += chH + 10;

  const table = (head: string[], rows: (string | number)[][], title2: string) => {
    if (!rows.length) return;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...DARK);
    if (y > 240) { doc.addPage(); y = 20; }
    doc.text(title2, M, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    autoTable(doc, {
      startY: y + 3,
      head: [head],
      body: rows.map((r) => r.map((c) => String(c))),
      styles: { fontSize: 7.5, cellPadding: 1.4, lineColor: [200, 200, 200], lineWidth: 0.1 },
      headStyles: { fillColor: [...LIGHT], textColor: [...DARK], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: M, right: M },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  };

  table(["Date", "Morning (L)", "Midday (L)", "Evening (L)", "Total (L)"],
    data.daily.filter((d) => d.recorded).map((d) => [d.date, d.morning.toFixed(1), d.midday.toFixed(1), d.evening.toFixed(1), d.total.toFixed(1)]),
    "Daily breakdown (recorded days)");

  if (data.weeks.length) table(["Week", "Milk (L)"], data.weeks.map((w) => [w.label, w.total.toFixed(1)]), "Weekly breakdown");

  table(["Cow", "Production (L)"], data.cowTotals.map((c) => [c.name, c.total.toFixed(1)]), "Production by cow (active and archived)");

  table(["Customer ID", "Litres", "Revenue"], data.customerRows.map((c) => [c.id.slice(0, 8) + "…", c.litres.toFixed(1), money(c.amount)]), "Sales by customer");
  if (!data.customerRows.length) {
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    if (y > 240) { doc.addPage(); y = 20; }
    doc.text("Sales by customer: no sales recorded for this period.", M, y);
    y += 6;
    doc.setTextColor(0, 0, 0);
  }

  // Observations
  const obs: string[] = [];
  if (data.highest) obs.push(`Highest production: ${data.highest.total.toFixed(1)} L on ${data.highest.date}.`);
  if (data.lowest) obs.push(`Lowest production: ${data.lowest.total.toFixed(1)} L on ${data.lowest.date}.`);
  if (data.missing.length) obs.push(`Missing milk records on ${data.missing.length} day(s): ${data.missing.slice(0, 8).join(", ")}${data.missing.length > 8 ? "…" : ""}.`);
  if (data.archivedEvents.length) obs.push(`Cattle events: ${data.archivedEvents.map((e) => `${e.name} (${e.reason}, ${e.date})`).join("; ")}.`);
  obs.push(`Herd: ${data.activeCows} active cow(s)${data.archivedCows ? `, ${data.archivedCows} archived` : ""}.`);
  obs.push("Expenses, animal health, breeding and feeding records are not tracked by this system yet — labelled unavailable.");
  table(["#", "Observation"], obs.map((o, i) => [i + 1, o]), "Observations & notes");

  // Footer summary on last page
  if (y > 250) { doc.addPage(); y = 20; }
  doc.setFillColor(...LIGHT);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(M, y, W - 2 * M, 22, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.text("Summary", M + 4, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  const netNote = data.revenue > 0 ? ` · approx. value of sold milk at farm price: ${money(data.soldLitres * data.pricePerLitre)}` : "";
  doc.text(doc.splitTextToSize(
    `${data.farmName} produced ${data.totalMilk.toFixed(1)} L of milk in ${p.label}, sold ${data.soldLitres.toFixed(1)} L for ${money(data.revenue)}, and used ${data.familyLitres.toFixed(1)} L for family consumption.${netNote} Reports cover only data recorded in DairyFlow.`,
    W - 2 * M - 8,
  ), M + 4, y + 11);
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7);
  doc.text("Generated automatically by DairyFlow", M, 288);

  return new Uint8Array(doc.output("arraybuffer") as ArrayBuffer);
}
