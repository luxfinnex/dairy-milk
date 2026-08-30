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
};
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
  archive_reason: "sold" | "died";
  archived_at: string;
  sale_price?: number | null;
  buyer_name?: string | null;
  cause?: string | null;
  archive_notes?: string | null;
};

export async function archiveCow(cowId: string, input: ArchiveInput) {
  const { error } = await supabase
    .from("cows")
    .update({ status: "archived", ...input } as never)
    .eq("id", cowId);
  if (error) throw error;
}

export async function restoreCow(cowId: string) {
  const { error } = await supabase
    .from("cows")
    .update({ status: "active", archive_reason: null, archived_at: null, sale_price: null, buyer_name: null, cause: null, archive_notes: null } as never)
    .eq("id", cowId);
  if (error) throw error;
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

