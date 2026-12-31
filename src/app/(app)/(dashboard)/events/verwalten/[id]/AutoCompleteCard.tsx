"use client";
// Stand des automatischen Abschlusses in der Übersicht eines Events: wann abgeschlossen wird, warum er steht,
// anhalten und fortsetzen (api/admin/events/[id]/auto-complete). Selbst abschließen geht über den Knopf darunter.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { buttonClasses } from "@/components/ui/button-styles";
import { AUTO_REVIEW_HOURS, formatReportDeadline, holdState } from "@/lib/challenge";

export default function AutoCompleteCard({ eventId, deadline, completesAt, hold, now }: {
  eventId: string; deadline: Date; completesAt: Date; hold: string | null; now: Date;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const state = holdState(hold, now);
  const stopped = state.kind === "manual" || state.kind === "error" || state.kind === "stale";

  async function send(action: "hold" | "resume") {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/events/${eventId}/auto-complete`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data.error ?? "Speichern fehlgeschlagen"); return; }
      toast.success(action === "hold" ? "Automatischer Abschluss angehalten" : "Automatischer Abschluss läuft weiter");
      router.refresh();
    } catch {
      toast.error("Keine Verbindung. Bitte noch einmal versuchen.");
    } finally {
      setBusy(false);
    }
  }

  const soon = completesAt <= now;
  const text = state.kind === "busy" ? "Das Event wird gerade abgeschlossen."
    : stopped ? `${state.text}. ${soon ? "Beim Fortsetzen wird in den nächsten Minuten abgeschlossen." : `Ohne Halt wäre es am ${formatReportDeadline(completesAt)} Uhr so weit.`}`
    : soon ? "Die Prüfzeit ist um, das Event wird in den nächsten Minuten abgeschlossen."
    : deadline <= now ? `Prüfzeit bis ${formatReportDeadline(completesAt)} Uhr. Danach zählen alle nicht abgelehnten Meldungen mit Screenshot, und die Belohnungen werden verteilt.`
    : `Am ${formatReportDeadline(completesAt)} Uhr. Melden geht bis ${formatReportDeadline(deadline)} Uhr, danach sind ${AUTO_REVIEW_HOURS} Stunden Zeit zum Prüfen.`;

  return (
    <div className={`flex items-center gap-3 flex-wrap rounded-control border px-3 py-2 ${stopped ? "border-warning/40 bg-warning-soft" : "border-line bg-surface-2"}`}>
      <p className="flex-1 min-w-[12rem] text-xs text-muted">
        <span className={`font-semibold ${stopped ? "text-warning" : "text-fg"}`}>{stopped ? "Automatischer Abschluss angehalten." : "Automatischer Abschluss."}</span>{" "}{text}
      </p>
      {state.kind !== "busy" && (
        <button type="button" disabled={busy} onClick={() => send(stopped ? "resume" : "hold")} className={buttonClasses("secondary", "sm", "shrink-0")}>
          {stopped ? "Fortsetzen" : "Anhalten"}
        </button>
      )}
    </div>
  );
}
