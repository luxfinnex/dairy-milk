// Report job orchestrator — server-only. Generates the PDF once per period and
// delivers it to every active farm user, with per-recipient dedupe and retry.
import { resolvePeriod, fetchFarmData, normalizePhone } from "./report-data.server";
import { buildFarmPdf } from "./report-pdf.server";
import { sendEmailReport, sendWhatsappReport } from "./send-report.server";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_ATTEMPTS = 3;
const LINK_TTL = 60 * 60 * 24 * 6; // signed link lifetime for WhatsApp delivery

function base64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function emailHtml(data: Awaited<ReturnType<typeof fetchFarmData>>, kind: "monthly" | "weekly"): string {
  const p = data.period;
  const title = kind === "monthly" ? "Monthly" : "Weekly";
  const cmp = (cur: number, prev: number) => (prev > 0 ? `${(((cur - prev) / prev) * 100).toFixed(1)}% vs previous ${kind === "monthly" ? "month" : "week"}` : "no previous-period data");
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
    <div style="background:#14532d;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0">
      <h2 style="margin:0">DairyFlow ${title} Farm Report</h2>
      <p style="margin:4px 0 0;font-size:13px">${data.farmName}${data.farmLocation ? " — " + data.farmLocation : ""} · ${p.start} to ${p.end}</p>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:16px 20px;border-radius:0 0 8px 8px">
      <ul style="font-size:14px;line-height:1.7;padding-left:18px;margin:0">
        <li>Milk produced: <b>${data.totalMilk.toFixed(1)} L</b> over ${data.recordedDays} recorded day(s)</li>
        <li>Average per recorded day: <b>${data.avg.toFixed(1)} L</b></li>
        <li>Milk sold: <b>${data.soldLitres.toFixed(1)} L</b> · Revenue: <b>KSh ${data.revenue.toFixed(2)}</b></li>
        <li>Family consumption: <b>${data.familyLitres.toFixed(1)} L</b></li>
        <li>Production trend: ${cmp(data.totalMilk, data.prevMilkTotal)}</li>
        ${data.missing.length ? `<li style="color:#b91c1c">Missing milk records on ${data.missing.length} day(s)</li>` : ""}
      </ul>
      <p style="font-size:13px;color:#6b7280;margin:14px 0 0">The full PDF report (daily breakdown, per-cow production, sales and observations) is attached.</p>
    </div>
  </div>`;
}

async function upsertRow(
  supabase: SupabaseClient,
  v: { report_type: string; period_start: string; period_end: string; channel: string; recipient: string },
) {
  await supabase.from("report_deliveries").upsert(
    { ...v, status: "pending" },
    { onConflict: "report_type,period_start,channel,recipient", ignoreDuplicates: true },
  );
  const { data, error } = await supabase.from("report_deliveries").select("*").match({
    report_type: v.report_type, period_start: v.period_start, channel: v.channel, recipient: v.recipient,
  }).maybeSingle();
  if (error || !data) throw new Error(error?.message || "failed to read delivery row");
  return data as { id: string; status: string; attempt: number };
}

export async function runReportJob(kind: "monthly" | "weekly"): Promise<{ skipped?: string; period?: string; results?: unknown[] }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const period = resolvePeriod(kind);
  if (!period) return { skipped: `no report due today for ${kind}` };

  const channel = kind === "monthly" ? "email" : "whatsapp";
  const { data: profiles, error: perr } = await supabaseAdmin
    .from("profiles").select("id, full_name, email, phone_number").eq("status", "active");
  if (perr) throw new Error(perr.message);
  const recipients = (profiles ?? [])
    .map((p: any) => ({ id: p.id as string, email: (p.email ?? "") as string, phone: normalizePhone(p.phone_number ?? "") }))
    .filter((p) => (channel === "email" ? !!p.email : !!p.phone));
  if (!recipients.length) return { skipped: `no recipients with a ${channel === "email" ? "registered email" : "registered phone number"}` };

  const data = await fetchFarmData(supabaseAdmin, period);
  const pdf = buildFarmPdf(data, kind);
  const filename = `DairyFlow-${kind === "monthly" ? "Monthly" : "Weekly"}-${period.start}_to_${period.end}.pdf`;
  const path = `${kind}/${filename}`;
  const { error: upErr } = await supabaseAdmin.storage.from("reports").upload(path, pdf, {
    contentType: "application/pdf", upsert: true,
  });
  if (upErr) throw new Error(`PDF upload failed: ${upErr.message}`);
  const { data: signed, error: sErr } = await supabaseAdmin.storage.from("reports").createSignedUrl(path, LINK_TTL);
  if (sErr || !signed) throw new Error(`PDF link failed: ${sErr?.message ?? "no url"}`);
  const pdfB64 = base64(pdf);
  const subject = `DairyFlow ${kind === "monthly" ? "Monthly" : "Weekly"} Farm Report — ${data.farmName} — ${period.label}`;
  const caption = `📄 ${data.farmName} — ${kind === "monthly" ? "Monthly" : "Weekly"} Farm Report (${period.start} to ${period.end}). Full PDF attached.`;

  const results: unknown[] = [];
  for (const r of recipients) {
    const recipient = channel === "email" ? r.email : r.phone;
    const row = await upsertRow(supabaseAdmin, {
      report_type: kind, period_start: period.start, period_end: period.end, channel, recipient,
    });
    if (row.status === "sent") { results.push({ recipient, status: "already sent" }); continue; }
    if (row.attempt >= MAX_ATTEMPTS) { results.push({ recipient, status: "gave up after max attempts" }); continue; }

    await supabaseAdmin.from("report_deliveries").update({
      status: "processing", attempt: row.attempt + 1, pdf_path: path, generated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(), last_error: null,
    }).eq("id", row.id);

    try {
      const providerMessageId = channel === "email"
        ? await sendEmailReport({ to: r.email, subject, html: emailHtml(data, kind), pdfBase64: pdfB64, filename })
        : await sendWhatsappReport({ to: r.phone, caption, link: signed.signedUrl, filename });
      await supabaseAdmin.from("report_deliveries").update({
        status: "sent", sent_at: new Date().toISOString(), provider_message_id: providerMessageId,
        updated_at: new Date().toISOString(),
      }).eq("id", row.id);
      results.push({ recipient, status: "sent" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabaseAdmin.from("report_deliveries").update({
        status: "failed", last_error: msg, updated_at: new Date().toISOString(),
      }).eq("id", row.id);
      results.push({ recipient, status: "failed", error: msg });
    }
  }
  return { period: `${period.start} → ${period.end}`, results };
}
