import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { detectBrowser, detectDevice, HEARTBEAT_INTERVAL_MS } from "@/lib/presence";

/**
 * Tracks the current user's presence. Marks online on mount + login,
 * heartbeats every ~45s while the tab is visible, and marks offline
 * on unmount, tab hide, or page unload.
 */
export function usePresence(userId: string | null | undefined) {
  const loginRecordedRef = useRef(false);

  useEffect(() => {
    if (!userId) return;

    const device = detectDevice();
    const browser = detectBrowser();

    async function markOnline(initial: boolean) {
      const now = new Date().toISOString();
      const patch: {
        is_online: boolean;
        last_activity_at: string;
        last_seen_at: string;
        device: string;
        browser: string;
        last_login_at?: string;
      } = { is_online: true, last_activity_at: now, last_seen_at: now, device, browser };
      if (initial && !loginRecordedRef.current) {
        patch.last_login_at = now;
        loginRecordedRef.current = true;
      }
      await supabase.from("profiles").update(patch).eq("id", userId!);
    }

    async function markOffline() {
      const now = new Date().toISOString();
      await supabase
        .from("profiles")
        .update({ is_online: false, last_seen_at: now, last_activity_at: now })
        .eq("id", userId!);
    }

    void markOnline(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void markOnline(false);
    }, HEARTBEAT_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") void markOffline();
      else void markOnline(false);
    };
    const onBeforeUnload = () => {
      // best-effort; may not always flush
      try {
        const url = `${(import.meta as any).env.VITE_SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}`;
        const key = (import.meta as any).env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const token = (supabase.auth as any)?.currentSession?.access_token;
        const blob = new Blob(
          [JSON.stringify({ is_online: false, last_seen_at: new Date().toISOString(), last_activity_at: new Date().toISOString() })],
          { type: "application/json" },
        );
        // Fallback: fire-and-forget fetch with keepalive
        fetch(url, {
          method: "PATCH",
          keepalive: true,
          headers: {
            "content-type": "application/json",
            apikey: key,
            authorization: `Bearer ${token ?? key}`,
            prefer: "return=minimal",
          },
          body: blob,
        }).catch(() => {});
      } catch { /* noop */ }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onBeforeUnload);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onBeforeUnload);
      void markOffline();
    };
  }, [userId]);
}
