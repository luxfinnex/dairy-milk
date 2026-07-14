import { supabase } from "@/integrations/supabase/client";
import { addToQueue, listQueue, removeFromQueue, updateQueueItem, setMeta, getMeta, type QueueRecord } from "./db";

export type SyncStatus = "online" | "offline" | "syncing" | "synced";

const statusListeners = new Set<(s: SyncStatus, pending: number) => void>();
let currentStatus: SyncStatus = "online";
let currentPending = 0;

export function onSyncStatus(cb: (s: SyncStatus, pending: number) => void): () => void {
  statusListeners.add(cb);
  cb(currentStatus, currentPending);
  return () => statusListeners.delete(cb);
}
function emit(s: SyncStatus, pending: number) {
  currentStatus = s;
  currentPending = pending;
  statusListeners.forEach((cb) => cb(s, pending));
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Save now if online, otherwise queue for later sync. Returns true if queued. */
export async function saveOrQueue(item: Omit<QueueRecord, "id" | "created_at" | "attempts"> & { id?: string }): Promise<{ queued: boolean; error?: string }> {
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  if (online) {
    const err = await executeOnce({ ...item, id: item.id ?? uuid(), created_at: Date.now(), attempts: 0 });
    if (!err) {
      await setMeta("last_sync", Date.now());
      return { queued: false };
    }
    // fall through to queue on network-like errors
    if (isNetworkError(err)) {
      await addToQueue({ ...item, id: item.id ?? uuid() });
      const pending = (await listQueue()).length;
      emit("offline", pending);
      return { queued: true };
    }
    return { queued: false, error: err };
  }
  await addToQueue({ ...item, id: item.id ?? uuid() });
  const pending = (await listQueue()).length;
  emit("offline", pending);
  return { queued: true };
}

function isNetworkError(msg: string): boolean {
  const m = msg.toLowerCase();
  return m.includes("failed to fetch") || m.includes("network") || m.includes("offline");
}

async function executeOnce(rec: QueueRecord): Promise<string | null> {
  try {
    if (rec.op === "insert") {
      const { error } = await supabase.from(rec.table as any).insert(rec.payload as any);
      if (error) return error.message;
    } else if (rec.op === "upsert") {
      const { error } = await supabase.from(rec.table as any).upsert(rec.payload as any, rec.conflict ? { onConflict: rec.conflict } : undefined);
      if (error) return error.message;
    } else if (rec.op === "delete" && rec.match) {
      let q = supabase.from(rec.table as any).delete();
      for (const [k, v] of Object.entries(rec.match)) q = q.eq(k, v as any);
      const { error } = await q;
      if (error) return error.message;
    }
    return null;
  } catch (e: any) {
    return e?.message ?? String(e);
  }
}

let flushing = false;
export async function flushQueue(): Promise<{ processed: number; failed: number }> {
  if (flushing) return { processed: 0, failed: 0 };
  flushing = true;
  let processed = 0, failed = 0;
  try {
    const items = await listQueue();
    if (items.length === 0) {
      emit(navigator.onLine ? "synced" : "offline", 0);
      return { processed: 0, failed: 0 };
    }
    emit("syncing", items.length);
    items.sort((a, b) => a.created_at - b.created_at);
    for (const item of items) {
      const err = await executeOnce(item);
      if (err && !isNetworkError(err)) {
        // Non-network error — drop to avoid infinite loop (e.g., duplicate)
        await removeFromQueue(item.id);
        failed++;
        continue;
      }
      if (err) {
        await updateQueueItem({ ...item, attempts: item.attempts + 1, last_error: err });
        failed++;
        break; // stop on network failure
      }
      await removeFromQueue(item.id);
      processed++;
    }
    const remaining = (await listQueue()).length;
    if (remaining === 0) {
      await setMeta("last_sync", Date.now());
      emit(navigator.onLine ? "synced" : "offline", 0);
    } else {
      emit(navigator.onLine ? "syncing" : "offline", remaining);
    }
    return { processed, failed };
  } finally {
    flushing = false;
  }
}

export async function getLastSync(): Promise<number | undefined> {
  return await getMeta<number>("last_sync");
}
export async function getPendingCount(): Promise<number> {
  return (await listQueue()).length;
}

let inited = false;
export function initOfflineSync(): void {
  if (inited || typeof window === "undefined") return;
  inited = true;
  const setOnline = async () => {
    emit("online", await getPendingCount());
    void flushQueue();
  };
  const setOffline = async () => {
    emit("offline", await getPendingCount());
  };
  window.addEventListener("online", setOnline);
  window.addEventListener("offline", setOffline);
  // Initial state
  (async () => {
    const pending = await getPendingCount();
    if (!navigator.onLine) emit("offline", pending);
    else if (pending > 0) void flushQueue();
    else emit("synced", 0);
  })();
  // Periodic retry
  setInterval(() => {
    if (navigator.onLine) void flushQueue();
  }, 30000);
}
