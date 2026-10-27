// Delivery providers — server-only. Email via Resend, WhatsApp via WhatsApp Business gateway.
const GATEWAY = "https://connector-gateway.lovable.dev";

export async function sendEmailReport(opts: { to: string; subject: string; html: string; pdfBase64: string; filename: string }): Promise<string> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) throw new Error("Email delivery is not configured yet (Resend connection missing).");
  const res = await fetch(`${GATEWAY}/resend/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": resendKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      // Note: onboarding@resend.dev only delivers to the Resend account owner.
      // For reports to other recipients, verify a sending domain in Resend and change the from address.
      from: "DairyFlow <onboarding@resend.dev>",
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      attachments: [{ filename: opts.filename, content: opts.pdfBase64 }],
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Email provider rejected the send (${res.status}): ${body.slice(0, 400)}`);
  let id = "";
  try { id = JSON.parse(body)?.id ?? ""; } catch { /* keep empty */ }
  return id;
}

export async function sendWhatsappReport(opts: { to: string; caption: string; link: string; filename: string }): Promise<string> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const waKey = process.env["WHATSAPP_API_KEY"];
  if (!lovableKey || !waKey) throw new Error("WhatsApp delivery is not configured yet (WhatsApp Business connection missing).");
  const res = await fetch(`${GATEWAY}/whatsapp/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": waKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: opts.to,
      type: "document",
      document: { link: opts.link, filename: opts.filename, caption: opts.caption },
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`WhatsApp provider rejected the send (${res.status}): ${body.slice(0, 400)}`);
  let id = "";
  try {
    const j = JSON.parse(body);
    if (j?.ok === false) throw new Error(`WhatsApp error: ${j.error ?? JSON.stringify(j).slice(0, 300)}`);
    id = j?.messages?.[0]?.id ?? "";
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("WhatsApp error:")) throw e;
  }
  return id;
}
