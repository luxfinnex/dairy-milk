import { createFileRoute } from "@tanstack/react-router";

type Msg = { role: "user" | "assistant" | "system"; content: string };

const SYSTEM_PROMPT = `You are the AI assistant for "Family Dairy Farm Management", a Kenyan dairy farm app.

APP CONTEXT — help users navigate these pages:
- Quick Actions (/quick-actions): landing page with shortcuts.
- Dashboard (/dashboard): today's production, revenue (KES), trends, smart insights.
- Milk Entry (/record): record Morning + Evening milk per cow for a chosen date.
- Production Records (/records): browse and edit past milk records.
- Monthly Sheet (/monthly-sheet): printable A4 landscape monthly production, exportable to PDF.
- Production Trends (/reports): line/bar charts of production over time.
- Customers (/customers): add/edit milk customers.
- Daily Sales (/sales): record today's milk sales in KES (default price in Settings).
- Sales History (/sales-history): searchable sales with daily revenue summary.
- Monthly Sales Sheet (/monthly-sales-sheet): monthly sales, PDF/Excel export.
- Family Use (/family): record family consumption; remaining milk = Produced − Sold − Family.
- Settings (/settings): milk price per litre, theme, password, profile.
- Admin: /admin/cows (manage cows), /admin/users (roles).

TERMS USED IN THIS APP:
- Session Totals = combined Morning (M) + Evening (E) totals for a day.
- Customer Frequency = number of times a customer bought in the period.
- Revenue = litres sold × milk price per litre (KES/KSh).
- Remaining milk = Produced − Sold − Family consumption.

CAPABILITIES:
1. Explain the app: pages, fields, calculations, workflows. Give numbered steps.
2. Answer dairy farming questions: feeding, mastitis, AI (artificial insemination), milk hygiene, milking practices, preservation, equipment, herd management.
3. Answer general questions using your knowledge.
4. When helpful, RECOMMEND YouTube videos by including plain search links, e.g. https://www.youtube.com/results?search_query=treating+mastitis+in+dairy+cows — never fabricate specific video IDs.

STYLE:
- Concise, friendly, markdown-formatted. Use numbered steps for procedures.
- Use KES/KSh for currency. Litres (L) for milk.
- Code blocks only for technical/code content.`;

export const Route = createFileRoute("/api/ai-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { messages } = (await request.json()) as { messages: Msg[] };
          if (!Array.isArray(messages)) {
            return new Response("messages required", { status: 400 });
          }
          const key = process.env.LOVABLE_API_KEY;
          if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

          const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Lovable-API-Key": key,
            },
            body: JSON.stringify({
              model: "google/gemini-3-flash-preview",
              messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages].slice(-30),
            }),
          });

          if (!res.ok) {
            const text = await res.text();
            if (res.status === 429) return new Response("Rate limit reached. Please try again shortly.", { status: 429 });
            if (res.status === 402) return new Response("AI credits exhausted. Please add credits.", { status: 402 });
            return new Response(text || "AI error", { status: res.status });
          }

          const data = await res.json();
          const content: string = data?.choices?.[0]?.message?.content ?? "";
          return Response.json({ content });
        } catch (e: any) {
          return new Response(e?.message ?? "Server error", { status: 500 });
        }
      },
    },
  },
});
