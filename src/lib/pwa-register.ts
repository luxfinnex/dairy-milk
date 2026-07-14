// Guarded service-worker registration wrapper.
// Never registers in dev, iframe previews, or Lovable preview/beta hosts.
// Supports `?sw=off` kill-switch to unregister.

const SW_URL = "/sw.js";

function isPreviewOrDev(): boolean {
  if (!import.meta.env.PROD) return true;
  if (typeof window === "undefined") return true;
  try {
    if (window.top !== window.self) return true;
  } catch {
    return true;
  }
  const h = window.location.hostname;
  if (h.startsWith("id-preview--") || h.startsWith("preview--")) return true;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return true;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return true;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterMatching(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
          return url.endsWith(SW_URL);
        })
        .map((r) => r.unregister()),
    );
  } catch {
    /* ignore */
  }
}

export type UpdatePrompt = { needRefresh: boolean; update: () => void };

let cachedUpdate: (() => void) | null = null;
const listeners = new Set<(p: UpdatePrompt) => void>();
export function onUpdateAvailable(cb: (p: UpdatePrompt) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function notifyUpdate() {
  if (!cachedUpdate) return;
  listeners.forEach((cb) => cb({ needRefresh: true, update: cachedUpdate! }));
}

export async function registerPWA(): Promise<void> {
  if (typeof window === "undefined") return;
  if (isPreviewOrDev()) {
    await unregisterMatching();
    return;
  }
  if (!("serviceWorker" in navigator)) return;

  try {
    const { Workbox } = await import("workbox-window");
    const wb = new Workbox(SW_URL);

    wb.addEventListener("waiting", () => {
      cachedUpdate = () => {
        wb.addEventListener("controlling", () => window.location.reload());
        wb.messageSkipWaiting();
      };
      notifyUpdate();
    });

    await wb.register();
  } catch (e) {
    console.warn("[pwa] registration failed", e);
  }
}
