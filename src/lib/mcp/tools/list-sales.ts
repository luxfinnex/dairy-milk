import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "list_sales",
  title: "List sales",
  description: "List milk sales in a date range (KES).",
  inputSchema: {
    from: z.string().describe("YYYY-MM-DD"),
    to: z.string().describe("YYYY-MM-DD"),
    customer_id: z.string().uuid().optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to, customer_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    let q = supabaseForUser(ctx)
      .from("sales")
      .select("id,customer_id,sale_date,litres,price_per_litre,total_amount,notes")
      .gte("sale_date", from).lte("sale_date", to)
      .order("sale_date", { ascending: false });
    if (customer_id) q = q.eq("customer_id", customer_id);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const totals = (data ?? []).reduce(
      (a, r: any) => ({ litres: a.litres + Number(r.litres ?? 0), revenue: a.revenue + Number(r.total_amount ?? 0) }),
      { litres: 0, revenue: 0 },
    );
    return {
      content: [{ type: "text", text: JSON.stringify({ totals, sales: data }) }],
      structuredContent: { totals, sales: data },
    };
  },
});
