"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, Loader2, X } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import ProofUploader from "@/components/match-results/ProofUploader";
import { MAX_GATE_FIELD, MAX_GATE_SCREENSHOTS, missingParts, type RegistrationGate } from "@/lib/registration-gate";

export type RequestStatus = "pending" | "needs_proof" | "rejected";
type Own = {
  title: string;
  gate: RegistrationGate | null;
  request: { status: string; screenshotUrls: string[]; ingameName: string | null; rank: string | null; reviewNote: string | null } | null;
  approved: boolean;
  gameOpen: boolean;
};

const inputCls = "w-full min-h-10 rounded-control border border-line bg-surface-2 px-3 text-sm text-fg focus:border-primary focus:outline-none";

/**
 * Anmelden bei Events mit Bestätigung: Bedingung lesen, Screenshot und Angaben schicken, später ergänzen oder
 * zurückziehen. Lädt den Stand selbst — funktioniert dadurch auf jeder Karte ohne weitere Daten.
 */
export default function RegistrationRequestDialog({ eventId, onClose, onChanged }: {
  eventId: string;
  onClose: () => void;
  /** Neuer Stand der Anfrage (null = zurückgezogen) */
  onChanged: (status: RequestStatus | null) => void;
}) {
  const [own, setOwn] = useState<Own | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [rank, setRank] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${eventId}/registration-request`)
      .then(async res => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) { setError((data as { error?: string }).error ?? "Das Laden hat nicht geklappt"); return; }
        const o = data as Own;
        setOwn(o);
        setShots(o.request?.screenshotUrls ?? []);
        setName(o.request?.ingameName ?? "");
        setRank(o.request?.rank ?? "");
      })
      .catch(() => { if (active) setError("Keine Verbindung. Versuch es gleich noch mal."); });
    return () => { active = false; };
  }, [eventId]);

  const gate = own?.gate ?? null;
  const status = own?.request?.status ?? null;
  const open = status === "pending" || status === "needs_proof";
  const missing = gate ? missingParts(gate, { screenshotUrls: shots, ingameName: name.trim() || null, rank: rank.trim() || null }) : [];
  const hasInputs = !!gate && (gate.proof || gate.askName || gate.askRank);

  async function submit() {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${eventId}/registration-request`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ screenshotUrls: shots, ingameName: name, rank }),
      });
      const data = await res.json().catch(() => ({})) as { status?: RequestStatus; error?: string };
      if (!res.ok || !data.status) { toast.error(data.error ?? "Das hat nicht geklappt"); return; }
      toast.success(open ? "Anfrage aktualisiert" : "Anfrage geschickt", {
        description: data.status === "pending" ? "Du bekommst Bescheid, sobald der Veranstalter entschieden hat." : "Den Rest reichst du nach, sobald das Spiel feststeht.",
      });
      onChanged(data.status);
      onClose();
    } catch {
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${eventId}/registration-request`, { method: "DELETE" });
      const data = await res.json().catch(() => ({})) as { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Das hat nicht geklappt"); return; }
      toast("Anfrage zurückgezogen", { icon: <X className="size-4" /> });
      onChanged(null);
      onClose();
    } catch {
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={() => { if (!busy) onClose(); }} title={own ? `Anmelden: ${own.title}` : "Anmelden"}>
      {error ? <p className="text-sm text-danger">{error}</p>
        : !own ? <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Lädt …</p>
        : !gate || own.approved ? <p className="text-sm text-muted">Du brauchst hier keine Bestätigung mehr. Schließ das Fenster und melde dich direkt an.</p>
        : status === "rejected" ? (
          <div className="space-y-2 text-sm">
            <p className="font-bold text-fg">Deine Anmeldung wurde abgelehnt</p>
            <p className="whitespace-pre-line text-muted">{own.request?.reviewNote ?? "Der Veranstalter hat keinen Grund angegeben."}</p>
            <p className="text-subtle">Ein Irrtum? Melde dich beim Veranstalter, er kann dich trotzdem noch bestätigen.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {status === "pending" && (
              <p className="flex items-start gap-2 rounded-control border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
                <Clock className="mt-0.5 size-4 shrink-0" /> Deine Anfrage liegt beim Veranstalter. Bis dahin hast du noch keinen festen Platz.
              </p>
            )}
            {status === "needs_proof" && own.request?.reviewNote && (
              <p className="whitespace-pre-line rounded-control border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
                <span className="font-bold">Vom Veranstalter:</span> {own.request.reviewNote}
              </p>
            )}
            {!open && (
              <p className="text-sm text-muted">
                Bei diesem Event prüft der Veranstalter jede Anmeldung. Du bekommst Bescheid, sobald er entschieden hat.
              </p>
            )}
            {gate.proof && (
              <div className="space-y-2">
                <p className="text-sm font-bold text-fg">Screenshot</p>
                {gate.proofText && <p className="whitespace-pre-line text-sm text-muted">{gate.proofText}</p>}
                <ProofUploader kind="registration-proof" value={shots} onChange={setShots} max={MAX_GATE_SCREENSHOTS} />
                <p className="text-xs text-subtle">In der App sehen ihn nur du und die Veranstalter. Nach dem Event wird er gelöscht.</p>
              </div>
            )}
            {gate.askName && (
              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-fg">Dein Name im Spiel</span>
                <input value={name} onChange={e => setName(e.target.value)} maxLength={MAX_GATE_FIELD} className={inputCls} />
              </label>
            )}
            {gate.askRank && (
              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-fg">Dein Rang im Spiel</span>
                <input value={rank} onChange={e => setRank(e.target.value)} maxLength={MAX_GATE_FIELD} placeholder="z. B. Gold 2" className={inputCls} />
              </label>
            )}
            {own.gameOpen && hasInputs && (
              <p className="text-xs text-subtle">Das Spiel wird noch gewählt. Du kannst jetzt schon anfragen und den Rest danach nachreichen.</p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {open && <Button type="button" variant="ghost" onClick={withdraw} disabled={busy}>Anfrage zurückziehen</Button>}
              {(!open || hasInputs) && (
                <Button type="button" onClick={submit} loading={busy} disabled={busy || (missing.length > 0 && !own.gameOpen)}>
                  {open ? "Speichern" : "Anfrage schicken"}
                </Button>
              )}
            </div>
          </div>
        )}
    </Modal>
  );
}
