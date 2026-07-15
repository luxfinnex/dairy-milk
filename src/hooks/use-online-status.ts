import { useEffect, useState } from "react";
import { onSyncStatus, type SyncStatus, getLastSync } from "@/lib/offline/queue";

export function useSyncStatus(): { status: SyncStatus; pending: number; lastSync: number | undefined } {
  const [status, setStatus] = useState<SyncStatus>(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "online");
  const [pending, setPending] = useState(0);
  const [lastSync, setLastSync] = useState<number | undefined>();

  useEffect(() => {
    const off = onSyncStatus((s, p) => { setStatus(s); setPending(p); });
    getLastSync().then(setLastSync);
    const t = setInterval(() => { getLastSync().then(setLastSync); }, 15000);
    return () => { off(); clearInterval(t); };
  }, []);

  return { status, pending, lastSync };
}
