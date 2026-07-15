import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type QueueOp = "insert" | "upsert" | "delete";
export type QueueRecord = {
  id: string; // client-generated uuid
  table: "milk_records" | "sales" | "family_consumption";
  op: QueueOp;
  payload: Record<string, unknown>;
  conflict?: string; // upsert onConflict
  match?: Record<string, unknown>; // for delete
  created_at: number;
  attempts: number;
  last_error?: string;
};

interface DairyDB extends DBSchema {
  queue: { key: string; value: QueueRecord };
  meta: { key: string; value: unknown };
}

let dbp: Promise<IDBPDatabase<DairyDB>> | null = null;
export function getDB(): Promise<IDBPDatabase<DairyDB>> {
  if (!dbp) {
    dbp = openDB<DairyDB>("dairy-offline", 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "id" });
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      },
    });
  }
  return dbp;
}

export async function addToQueue(item: Omit<QueueRecord, "created_at" | "attempts">): Promise<void> {
  const db = await getDB();
  await db.put("queue", { ...item, created_at: Date.now(), attempts: 0 });
}
export async function listQueue(): Promise<QueueRecord[]> {
  const db = await getDB();
  return db.getAll("queue");
}
export async function removeFromQueue(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("queue", id);
}
export async function updateQueueItem(item: QueueRecord): Promise<void> {
  const db = await getDB();
  await db.put("queue", item);
}
export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get("meta", key)) as T | undefined;
}
export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put("meta", value, key);
}
