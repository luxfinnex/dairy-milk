import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "record_milk",
  title: "Record milk production",
  description: "Upsert a daily milk record for a cow (morning + evening litres).",
  inputSchema: {
    cow_id: z.string().uuid(),
    record_date: z.string().describe("YYYY-MM-DD"),
    morning_milk: z.number().min(0),
    midday_milk: z.number().min(0).optional().describe("Optional midday litres; defaults to 0."),
    evening_milk: z.number().min(0),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ cow_id, record_date, morning_milk, midday_milk, evening_milk }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const sb = supabaseForUser(ctx);
    const { data, error } = await sb
      .from("milk_records")
      .upsert(
        { cow_id, record_date, morning_milk, midday_milk: midday_milk ?? 0, evening_milk, entered_by: ctx.getUserId() } as any,
        { onConflict: "cow_id,record_date" },
      )
      .select().single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: { record: data } };
  },
});
