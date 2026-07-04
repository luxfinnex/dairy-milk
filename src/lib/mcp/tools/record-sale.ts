import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "record_sale",
  title: "Record a milk sale",
  description: "Insert a milk sale (KES). total_amount defaults to litres × price_per_litre.",
  inputSchema: {
    customer_id: z.string().uuid(),
    sale_date: z.string().describe("YYYY-MM-DD"),
    litres: z.number().positive(),
    price_per_litre: z.number().positive(),
    notes: z.string().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ customer_id, sale_date, litres, price_per_litre, notes }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const total_amount = Number((litres * price_per_litre).toFixed(2));
    const { data, error } = await supabaseForUser(ctx)
      .from("sales")
      .insert({ customer_id, sale_date, litres, price_per_litre, total_amount, notes, entered_by: ctx.getUserId() } as any)
      .select().single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: { sale: data } };
  },
});
