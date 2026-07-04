import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "daily_summary",
  title: "Daily farm summary",
  description: "Return produced, sold (litres + KES), family consumption, and remaining milk for a date.",
  inputSchema: {
    date: z.string().describe("YYYY-MM-DD"),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ date }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const sb = supabaseForUser(ctx);
    const [prod, sold, fam] = await Promise.all([
      sb.from("milk_records").select("total_milk").eq("record_date", date),
      sb.from("sales").select("litres,total_amount").eq("sale_date", date),
      sb.from("family_consumption").select("litres").eq("consumption_date", date),
    ]);
    const err = prod.error || sold.error || fam.error;
    if (err) return { content: [{ type: "text", text: err.message }], isError: true };
    const produced = (prod.data ?? []).reduce((s, r: any) => s + Number(r.total_milk ?? 0), 0);
    const sold_litres = (sold.data ?? []).reduce((s, r: any) => s + Number(r.litres ?? 0), 0);
    const revenue_kes = (sold.data ?? []).reduce((s, r: any) => s + Number(r.total_amount ?? 0), 0);
    const family_litres = (fam.data ?? []).reduce((s, r: any) => s + Number(r.litres ?? 0), 0);
    const remaining = produced - sold_litres - family_litres;
    const summary = { date, produced, sold_litres, revenue_kes, family_litres, remaining };
    return { content: [{ type: "text", text: JSON.stringify(summary) }], structuredContent: summary };
  },
});
