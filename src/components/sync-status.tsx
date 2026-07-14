import { Wifi, WifiOff, RefreshCw, CheckCircle2 } from "lucide-react";
import { useSyncStatus } from "@/hooks/use-online-status";
import { flushQueue } from "@/lib/offline/queue";
import { cn } from "@/lib/utils";

export function SyncStatusPill({ className }: { className?: string }) {
  const { status, pending } = useSyncStatus();

  const label = {
    online: "Online",
    offline: pending > 0 ? `Offline · ${pending} pending` : "Offline",
    syncing: `Syncing${pending ? ` · ${pending}` : ""}`,
    synced: "Synced",
  }[status];

  const Icon = status === "offline" ? WifiOff : status === "syncing" ? RefreshCw : status === "synced" ? CheckCircle2 : Wifi;

  const color =
    status === "offline"
      ? "bg-destructive/10 text-destructive border-destructive/30"
      : status === "syncing"
        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
        : status === "synced"
          ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30"
          : "bg-primary/10 text-primary border-primary/30";

  return (
    <button
      type="button"
      onClick={() => flushQueue()}
      title="Click to sync now"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        color,
        className,
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", status === "syncing" && "animate-spin")} />
      {label}
    </button>
  );
}
