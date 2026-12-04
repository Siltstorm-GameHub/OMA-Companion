"use client";

import { useEffect } from "react";
import { isShareKind } from "@/lib/share-card/kinds";

/**
 * Zählt Besuche über geteilte Links (?ref=share&k=<kind>, gesetzt von lib/share-card) einmal pro
 * Browser-Sitzung und Kartenart und nimmt die Parameter danach wieder aus der Adresse — sonst
 * landen sie beim Weiterteilen erneut im Link.
 */
export default function ShareVisitTracker() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("ref") !== "share") return;
    const kind = url.searchParams.get("k") ?? "";
    url.searchParams.delete("ref");
    url.searchParams.delete("k");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (!isShareKind(kind)) return;
    const key = `share-visit-${kind}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* privater Modus */ }
    const targetId = url.pathname.split("/").filter(Boolean).pop() ?? null;
    void fetch("/api/share/track", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ kind, targetId, action: "visit" }),
    }).catch(() => {});
  }, []);
  return null;
}
