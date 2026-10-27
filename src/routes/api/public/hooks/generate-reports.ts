// Cron hook: generates + delivers automated reports. Called by pg_cron with the
// project's anon key in the `apikey` header — verified below. Never returns PII.
import { createFileRoute } from "@tanstack/react-router";
import { runReportJob } from "@/lib/reports/run-report.server";

export const Route = createFileRoute("/api/public/hooks/generate-reports")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = request.headers.get("apikey") ?? request.headers.get("authorization")?.replace("Bearer ", "");
        const expected = process.env["SUPABASE_ANON_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!expected || !key || key !== expected) {
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }
        let kind = "all";
        try {
          const body = (await request.json()) as { kind?: string };
          if (body?.kind) kind = body.kind;
        } catch {
          /* empty body is fine */
        }
        const kinds = kind === "all" ? (["monthly", "weekly"] as const) : ([kind] as ("monthly" | "weekly")[]);
        const out: Record<string, unknown> = { ranAt: new Date().toISOString() };
        for (const k of kinds) {
          if (k !== "monthly" && k !== "weekly") continue;
          try {
            out[k] = await runReportJob(k);
          } catch (e) {
            out[k] = { error: e instanceof Error ? e.message : String(e) };
          }
        }
        return Response.json(out);
      },
    },
  },
});
