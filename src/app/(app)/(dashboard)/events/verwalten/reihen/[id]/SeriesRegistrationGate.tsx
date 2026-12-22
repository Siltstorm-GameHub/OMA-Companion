"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import RegistrationGateFields from "@/components/events/RegistrationGateFields";
import { useSettleRequests } from "@/components/events/useSettleRequests";
import { parseGate, type RegistrationGate } from "@/lib/registration-gate";

/** Bestätigung und Nachweis für alle Termine der Reihe — eigener Speichern-Knopf wie die übrigen Sofort-Schalter. */
export default function SeriesRegistrationGate({ seriesId, initialJson }: { seriesId: string; initialJson: string | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState<RegistrationGate | null>(() => parseGate(initialJson));
  const [gate, setGate] = useState(saved);
  const [busy, setBusy] = useState(false);
  const { patch, settleElement } = useSettleRequests();
  const dirty = JSON.stringify(gate) !== JSON.stringify(saved);

  async function save() {
    setBusy(true);
    try {
      const res = await patch("/api/admin/event-series", { seriesId, registrationGate: gate });
      if (!res) return;
      if (!res.ok) { toast.error((await res.json().catch(() => null))?.error ?? "Fehler beim Speichern"); return; }
      setSaved(gate);
      toast.success(gate ? "Gespeichert. Wer schon angemeldet ist, bleibt dabei." : "Gespeichert. Anmeldungen gelten wieder sofort.");
      router.refresh();
    } catch {
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <RegistrationGateFields value={gate} onChange={setGate} series />
      {dirty && (
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={save} loading={busy} disabled={busy}>Speichern</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setGate(saved)} disabled={busy}>Verwerfen</Button>
        </div>
      )}
      {settleElement}
    </div>
  );
}
