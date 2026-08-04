import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "list_milk_records",
  title: "List milk production records",
  description: "List milk production records within a date range (YYYY-MM-DD), optionally filtered by cow.",
  inputSchema: {
    from: z.string().describe("Start date, YYYY-MM-DD."),
    to: z.string().describe("End date inclusive, YYYY-MM-DD."),
    cow_id: z.string().uuid().optional().describe("Optional cow id filter."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to, cow_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    let q = supabaseForUser(ctx)
      .from("milk_records")
      .select("id,cow_id,record_date,morning_milk,midday_milk,evening_milk,total_milk")
      .gte("record_date", from).lte("record_date", to)
      .order("record_date", { ascending: false });
    if (cow_id) q = q.eq("cow_id", cow_id);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const total = (data ?? []).reduce((s, r: any) => s + Number(r.total_milk ?? 0), 0);
    return {
      content: [{ type: "text", text: JSON.stringify({ total_litres: total, records: data }) }],
      structuredContent: { total_litres: total, records: data },
    };
  },
});
