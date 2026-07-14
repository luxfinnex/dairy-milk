import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InstallButton } from "./install-button";
import { useSyncStatus } from "@/hooks/use-online-status";
import { usePWAInstall } from "@/hooks/use-pwa-install";
import { Smartphone, Wifi, WifiOff, Clock, Package, RefreshCw } from "lucide-react";
import { flushQueue } from "@/lib/offline/queue";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

const APP_VERSION = "2.0.0";

function detectDevice(): string {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return /iPad/.test(ua) ? "iPad" : "iPhone";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/Mac/.test(ua)) return "macOS";
  if (/Win/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Web";
}

export function PWAStatusCard() {
  const { status, pending, lastSync } = useSyncStatus();
  const { installed, isStandalone } = usePWAInstall();

  const online = status !== "offline";
  const device = detectDevice();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-primary" /> App Status
        </CardTitle>
        <InstallButton variant="outline" />
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <Row
          icon={<Package className="h-4 w-4" />}
          label="Installation"
          value={installed || isStandalone ? "Installed" : "Not installed"}
          tone={installed || isStandalone ? "good" : "muted"}
        />
        <Row icon={<Smartphone className="h-4 w-4" />} label="Device" value={device} />
        <Row
          icon={online ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          label="Connection"
          value={online ? "Online" : "Offline"}
          tone={online ? "good" : "bad"}
        />
        <Row
          icon={<Clock className="h-4 w-4" />}
          label="Last sync"
          value={lastSync ? `${formatDistanceToNow(lastSync)} ago` : "Never"}
          tone={pending > 0 ? "warn" : "muted"}
          extra={pending > 0 ? `${pending} pending` : undefined}
        />
        <div className="sm:col-span-2 flex items-center justify-between border-t pt-3">
          <div className="text-xs text-muted-foreground">Version {APP_VERSION}</div>
          <Button size="sm" variant="ghost" onClick={() => flushQueue()} disabled={!online || pending === 0}>
            <RefreshCw className="h-3.5 w-3.5 mr-2" /> Sync now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Row({ icon, label, value, tone = "muted", extra }: { icon: React.ReactNode; label: string; value: string; tone?: "good" | "bad" | "warn" | "muted"; extra?: string }) {
  const color =
    tone === "good" ? "text-green-600 dark:text-green-400" :
    tone === "bad" ? "text-destructive" :
    tone === "warn" ? "text-amber-600 dark:text-amber-400" :
    "text-foreground";
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}<span>{label}</span></div>
      <div className={"text-sm font-medium " + color}>
        {value}{extra && <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">({extra})</span>}
      </div>
    </div>
  );
}
