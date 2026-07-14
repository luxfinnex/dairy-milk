import { Button } from "@/components/ui/button";
import { Download, CheckCircle2 } from "lucide-react";
import { usePWAInstall } from "@/hooks/use-pwa-install";
import { toast } from "sonner";

export function InstallButton({ variant = "default", className }: { variant?: "default" | "secondary" | "outline" | "ghost"; className?: string }) {
  const { canInstall, installed, isStandalone, install } = usePWAInstall();

  if (installed || isStandalone) {
    return (
      <div className={"inline-flex items-center gap-1.5 text-xs text-muted-foreground " + (className ?? "")}>
        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Installed
      </div>
    );
  }
  if (!canInstall) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={className}
        onClick={() =>
          toast.info("Install from your browser menu", {
            description:
              "iPhone: Share → Add to Home Screen. Android/Chrome: menu (⋮) → Install app.",
          })
        }
      >
        <Download className="h-4 w-4 mr-2" /> How to install
      </Button>
    );
  }
  return (
    <Button type="button" variant={variant} size="sm" className={className} onClick={install}>
      <Download className="h-4 w-4 mr-2" /> Install App
    </Button>
  );
}
