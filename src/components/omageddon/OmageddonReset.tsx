"use client";
// OMAgeddon für alle neu starten: zeigt vorher, was gelöscht wird und was bleibt

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import type { ResetCounts } from "@/lib/omageddon/reset";
import { RESET_WORD } from "@/lib/omageddon/reset-shared";

const KEPT = ["Ausgezahlte Münzen und Rang-Punkte. Den Wochenlauf dieser Woche bezahlt niemand doppelt.", "Community-Ziele mit ihrem Stand und allem, was ihr zusammen freigeschaltet habt", "Rückmeldungen zur Testversion"];
const CARD = "rounded-card border border-line bg-surface p-4";

export default function OmageddonReset({ counts }: { counts: ResetCounts }) {
  const [busy, setBusy] = useState(false);
  const { confirm, ConfirmDialogElement } = useConfirm();
  const router = useRouter();
  const gone: [string, number][] = [
    ["Mitglieder mit Fortschritt, Freischaltungen und Kodex", counts.players], ["Bestwerte in Kampagnen", counts.bests],
    ["Einträge in den Endlos-Ranglisten", counts.endless], ["Angefangene Läufe", counts.runs],
  ];
  const reset = async () => {
    if (!await confirm({ title: "Wirklich alles zurücksetzen?", description: "Fortschritt und Bestwerte aller Mitglieder werden gelöscht. Das lässt sich nicht rückgängig machen.", confirmLabel: "Alles zurücksetzen", variant: "danger", typedConfirmText: RESET_WORD })) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/omageddon/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: RESET_WORD }) });
      if (res.ok) { toast.success("OMAgeddon beginnt für alle von vorn."); router.refresh(); }
      else toast.error("Das hat nicht geklappt. Es wurde nichts gelöscht.");
    } catch { toast.error("Keine Verbindung. Lade die Seite neu und sieh nach, ob es geklappt hat."); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <section className={CARD}>
          <h2 className="mb-2 font-bold text-fg">Wird gelöscht</h2>
          <ul className="space-y-1.5 text-sm text-muted">
            {gone.map(([name, n]) => <li key={name} className="flex justify-between gap-3"><span>{name}</span><b className="font-semibold tabular-nums text-fg">{n.toLocaleString("de-DE")}</b></li>)}
          </ul>
          <p className="mt-2 text-sm text-muted">Dazu die Punkte im Wochenlauf und in jedem Browser die gesehenen Szenen. Die Monatswertung beginnt von vorn.</p>
        </section>
        <section className={CARD}>
          <h2 className="mb-2 font-bold text-fg">Bleibt</h2>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-muted">{KEPT.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>
      <Button variant="danger" loading={busy} disabled={busy} onClick={reset}>Alle Fortschritte und Highscores zurücksetzen</Button>
      {ConfirmDialogElement}
    </div>
  );
}
