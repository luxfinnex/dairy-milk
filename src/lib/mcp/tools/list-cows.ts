import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, requireAuth } from "../supabase";

export default defineTool({
  name: "list_cows",
  title: "List cows",
  description: "List cows in the farm (id, name, status).",
  inputSchema: {
    status: z.enum(["active", "inactive", "all"]).optional().describe("Filter by status. Defaults to active."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    let q = supabaseForUser(ctx).from("cows").select("id,name,status,created_at").order("name");
    if (!status || status === "active") q = q.eq("status", "active");
    else if (status === "inactive") q = q.eq("status", "inactive");
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: { cows: data } };
  },
});
