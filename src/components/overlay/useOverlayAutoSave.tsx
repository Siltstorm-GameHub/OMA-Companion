"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Loader2 } from "@/components/icons";

export type SaveStatus = "saved" | "saving" | "failed";

/**
 * Speichert Overlay-Einstellungen automatisch: kurz nach der letzten Änderung per PUT /api/profile/overlay
 * (nur die übergebenen Felder), beim Verlassen der Seite sofort. Offene Overlays übernehmen die
 * Änderung binnen ~2s. Gleiches Verhalten wie der Layout-Editor — kein eigener Speichern-Knopf mehr.
 */
export function useOverlayAutoSave(body: Record<string, unknown>, delay = 800): SaveStatus {
  const json = JSON.stringify(body);
  const [savedJson, setSavedJson] = useState(json);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Noch nicht gesendete Änderung — wird beim Verlassen der Seite sofort gespeichert.
  const pendingRef = useRef<string | null>(null);
  const dirty = json !== savedJson;

  useEffect(() => {
    if (!dirty) { pendingRef.current = null; return; }
    pendingRef.current = json;
    const t = setTimeout(async () => {
      setSaving(true);
      try {
        const res = await fetch("/api/profile/overlay", { method: "PUT", headers: { "Content-Type": "application/json" }, body: json });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailed(true); toast.error(data.error ?? "Speichern fehlgeschlagen"); return; }
        if (pendingRef.current === json) pendingRef.current = null;
        setFailed(false);
        setSavedJson(json);
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [json, dirty, delay]);

  useEffect(() => {
    const flush = () => {
      if (!pendingRef.current) return;
      fetch("/api/profile/overlay", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: pendingRef.current, keepalive: true,
      }).catch(() => {});
      pendingRef.current = null;
    };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, []);

  if (saving) return "saving";
  if (failed) return "failed";
  return dirty ? "saving" : "saved";
}

/** Einheitliche Statuszeile unten an jedem Reiter. */
export function SaveStatusBar({ status, children }: { status: SaveStatus; children?: React.ReactNode }) {
  return (
    <div className="sticky bottom-4 glass rounded-2xl p-3 flex items-center gap-3">
      <span className={`flex items-center gap-1.5 text-xs flex-1 ${status === "failed" ? "text-rose-300" : "text-gray-500"}`}>
        {status === "saving"
          ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Wird gespeichert …</>
          : status === "failed"
            ? "Speichern fehlgeschlagen – nächste Änderung versucht es erneut"
            : <><Check className="w-3.5 h-3.5 text-teal-300" /> Automatisch gespeichert</>}
      </span>
      {children}
    </div>
  );
}
