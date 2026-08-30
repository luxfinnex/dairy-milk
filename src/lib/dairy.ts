import { supabase } from "@/integrations/supabase/client";

export type Cow = {
  id: string;
  name: string;
  status: string;
  archive_reason?: string | null;
  archived_at?: string | null;
  sale_price?: number | null;
  buyer_name?: string | null;
  cause?: string | null;
  archive_notes?: string | null;
  expected_calving_date?: string | null;
  last_calving_date?: string | null;
  restored_at?: string | null;
};

export type ArchiveReason = "sold" | "died" | "pregnant" | "other";

export type CowEvent = {
  id: string;
  cow_id: string;
  event_type: string;
  event_date: string;
  reason: string | null;
  notes: string | null;
  expected_calving_date: string | null;
  created_at: string;
};

export const ARCHIVE_REASON_LABEL: Record<string, string> = {
  sold: "Sold",
  died: "Deceased",
  pregnant: "Pregnant / In-calf",
  other: "Other",
};

/** Human status badge for a cow row. */
export function cowStatusLabel(c: Cow): string {
  if (c.status === "active") return c.restored_at ? "Active (restored)" : "Active";
  if (c.archive_reason === "pregnant") return "Archived - In-calf";
  return `Archived - ${ARCHIVE_REASON_LABEL[c.archive_reason ?? ""] ?? "archived"}`;
}
export type MilkRecord = {
  id: string;
  cow_id: string;
  record_date: string;
  morning_milk: number;
  midday_milk: number;
  evening_milk: number;
  total_milk: number;
  entered_by: string;
  created_at: string;
};
export type MilkRecordRow = MilkRecord & { cow_name: string; entered_by_name: string };

export async function fetchCows(): Promise<Cow[]> {
  const { data, error } = await supabase.from("cows").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Cow[];
}

/** Only cows currently in production — used for entry forms, charts and stats. */
export async function fetchActiveCows(): Promise<Cow[]> {
  const { data, error } = await supabase.from("cows").select("*").eq("status", "active").order("name");
  if (error) throw error;
  return (data ?? []) as Cow[];
}

/** Cows that have been archived (sold or died). History is preserved. */
export async function fetchArchivedCows(): Promise<Cow[]> {
  const { data, error } = await supabase.from("cows").select("*").neq("status", "active").order("archived_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Cow[];
}

export type ArchiveInput = {
  archive_reason: ArchiveReason;
  archived_at: string;
  sale_price?: number | null;
  buyer_name?: string | null;
  cause?: string | null;
  archive_notes?: string | null;
  expected_calving_date?: string | null;
};

export async function logCowEvent(cowId: string, e: { event_type: string; event_date: string; reason?: string | null; notes?: string | null; expected_calving_date?: string | null }) {
  const { data: auth } = await supabase.auth.getUser();
  await supabase.from("cow_events").insert({
    cow_id: cowId,
    event_type: e.event_type,
    event_date: e.event_date,
    reason: e.reason ?? null,
    notes: e.notes ?? null,
    expected_calving_date: e.expected_calving_date ?? null,
    created_by: auth.user?.id ?? null,
  } as never);
}

export async function fetchCowEvents(cowIds?: string[]): Promise<CowEvent[]> {
  let q = supabase.from("cow_events").select("*").order("event_date", { ascending: true });
  if (cowIds?.length) q = q.in("cow_id", cowIds);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as CowEvent[];
}

export async function archiveCow(cowId: string, input: ArchiveInput) {
  const { error } = await supabase
    .from("cows")
    .update({ status: "archived", ...input } as never)
    .eq("id", cowId);
  if (error) throw error;
  await logCowEvent(cowId, {
    event_type: input.archive_reason === "pregnant" ? "pregnant" : "archived",
    event_date: input.archived_at,
    reason: input.archive_reason,
    notes: input.archive_notes ?? null,
    expected_calving_date: input.expected_calving_date ?? null,
  });
}

export async function restoreCow(cowId: string, opts?: { calving_date?: string | null; notes?: string | null; wasPregnant?: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const restoredAt = opts?.calving_date || today;
  const { error } = await supabase
    .from("cows")
    .update({
      status: "active",
      archive_reason: null,
      archived_at: null,
      sale_price: null,
      buyer_name: null,
      cause: null,
      archive_notes: null,
      expected_calving_date: null,
      restored_at: restoredAt,
      ...(opts?.wasPregnant && opts?.calving_date ? { last_calving_date: opts.calving_date } : {}),
    } as never)
    .eq("id", cowId);
  if (error) throw error;
  if (opts?.wasPregnant && opts?.calving_date) {
    await logCowEvent(cowId, { event_type: "calved", event_date: opts.calving_date, notes: opts.notes ?? null });
  }
  await logCowEvent(cowId, { event_type: "restored", event_date: restoredAt, notes: opts?.notes ?? null });
}

/** Lifetime litres per cow id (all records, archived cows included). */
export async function fetchLifetimeTotals(): Promise<Map<string, number>> {
  const { data, error } = await supabase.from("milk_records").select("cow_id,total_milk").limit(50000);
  if (error) throw error;
  const m = new Map<string, number>();
  for (const r of data ?? []) m.set(r.cow_id, (m.get(r.cow_id) ?? 0) + Number(r.total_milk ?? 0));
  return m;
}



export async function fetchRecords(opts?: { from?: string; to?: string; cowId?: string; userId?: string }) {
  let q = supabase.from("milk_records").select("*").order("record_date", { ascending: false }).limit(1000);
  if (opts?.from) q = q.gte("record_date", opts.from);
  if (opts?.to) q = q.lte("record_date", opts.to);
  if (opts?.cowId) q = q.eq("cow_id", opts.cowId);
  if (opts?.userId) q = q.eq("entered_by", opts.userId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as MilkRecord[];
}

export async function joinRecords(records: MilkRecord[]): Promise<MilkRecordRow[]> {
  const cowIds = [...new Set(records.map((r) => r.cow_id))];
  const userIds = [...new Set(records.map((r) => r.entered_by))];
  const [{ data: cows }, { data: profiles }] = await Promise.all([
    cowIds.length ? supabase.from("cows").select("id,name").in("id", cowIds) : Promise.resolve({ data: [] as any[] }),
    userIds.length ? supabase.rpc("get_profile_names", { _ids: userIds }) : Promise.resolve({ data: [] as any[] }),
  ]);
  const cowMap = new Map((cows ?? []).map((c: any) => [c.id, c.name]));
  const userMap = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name || "Unknown"]));
  return records.map((r) => ({
    ...r,
    cow_name: cowMap.get(r.cow_id) ?? "—",
    entered_by_name: userMap.get(r.entered_by) ?? "—",
  }));
}

