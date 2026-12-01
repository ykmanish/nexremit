"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Listens to /api/live and refreshes the page's data the moment anything changes,
 * on this device or any other. Reconnects on its own; after a reconnect it
 * refreshes once in case something changed while it was offline.
 */
export function LiveUpdates() {
  const router = useRouter();
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    let timer;
    let connectedBefore = false;
    let lastReady = 0;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 200);
    };
    const es = new EventSource("/api/live");
    es.addEventListener("change", refresh);
    es.addEventListener("ready", () => {
      // After a real reconnect (not a quick flap), catch up on anything missed.
      if (connectedBefore && Date.now() - lastReady > 15_000) refresh();
      connectedBefore = true;
      lastReady = Date.now();
    });
    // Coming back to a tab that slept: catch up.
    const onVisible = () => document.visibilityState === "visible" && connectedBefore && es.readyState !== EventSource.OPEN && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      es.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);
  return null;
}
