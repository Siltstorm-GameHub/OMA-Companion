"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check } from "@/components/icons";
import ImageLightbox from "@/components/ImageLightbox";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatBerlinDateTime } from "@/lib/time";
import type { RequestRow } from "./edit-shared";

type Action = "approve" | "reject" | "needs_proof";

/** Offene Anmeldungen prüfen (Events mit Bestätigung, lib/registration-requests.ts): einzeln oder mehrere auf einmal. */
export default function OpenRequests({ eventId, requests, gateOn, asks = null, maxPlayers, playerCount }: {
  eventId: string; requests: RequestRow[]; gateOn: boolean;
  /** Was das Event verlangt — null: nur Bestätigung, dann gibt es nichts nachzufordern */
  asks?: "proof" | "fields" | null; maxPlayers: number | null; playerCount: number;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<{ urls: string[]; start: number } | null>(null);
  const [ask, setAsk] = useState<{ action: "reject" | "needs_proof"; userIds: string[] } | null>(null);
  const [note, setNote] = useState("");

  const open = requests.filter(r => r.status !== "rejected");
  const rejected = requests.filter(r => r.status === "rejected");
  // Auswahl kann nach dem Neuladen auf erledigte Anfragen zeigen
  const picked = selected.filter(id => open.some(r => r.userId === id));
  const free = maxPlayers ? Math.max(0, maxPlayers - playerCount) : null;
  if (!gateOn && open.length === 0) return null;

  async function send(action: Action, userIds: string[], reason?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${eventId}/registration-requests`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userIds, action, note: reason }),
      });
      const data = await res.json().catch(() => null) as { done?: string[]; waitlisted?: string[]; failed?: { userId: string; error: string }[]; error?: string } | null;
      if (!res.ok || !data) { toast.error(data?.error ?? "Das hat nicht geklappt"); return; }
      const done = data.done?.length ?? 0, waiting = data.waitlisted?.length ?? 0;
      if (done > 0) toast.success(action === "approve" ? `${done} bestätigt` : action === "reject" ? `${done} abgelehnt` : "Nachfrage geschickt");
      if (waiting > 0) toast.success(`${waiting} bestätigt, aber auf der Warteliste`, { description: "Das Event ist voll." });
      for (const f of (data.failed ?? []).slice(0, 3)) {
        toast.error(requests.find(r => r.userId === f.userId)?.name ?? "Fehler", { description: f.error });
      }
      setAsk(null); setNote(""); setSelected([]);
      router.refresh();
    } catch {
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setBusy(false);
    }
  }
  const openAsk = (action: "reject" | "needs_proof", userIds: string[]) => { setNote(""); setAsk({ action, userIds }); };

  const row = (r: RequestRow) => (
    <li key={r.userId} className="space-y-2 rounded-control border border-line bg-surface-2 p-3">
      <div className="flex items-center gap-3">
        {r.status !== "rejected" && (
          <input type="checkbox" checked={picked.includes(r.userId)} aria-label={`${r.name} auswählen`} className="size-4 shrink-0 rounded accent-primary"
            onChange={e => setSelected(e.target.checked ? [...picked, r.userId] : picked.filter(id => id !== r.userId))} />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-fg">{r.name}</p>
          <p className="text-xs text-subtle">{formatBerlinDateTime(new Date(r.at), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} Uhr</p>
        </div>
        {r.status === "needs_proof" && (
          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Wartet auf Mitglied</span>
        )}
      </div>
      {(r.ingameName || r.rank) && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {r.ingameName && <div className="flex gap-1.5"><dt className="text-subtle">Name im Spiel:</dt><dd className="break-all font-semibold text-fg">{r.ingameName}</dd></div>}
          {r.rank && <div className="flex gap-1.5"><dt className="text-subtle">Rang:</dt><dd className="break-all font-semibold text-fg">{r.rank}</dd></div>}
        </dl>
      )}
      {r.screenshotUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {r.screenshotUrls.map((url, i) => (
            <button key={url} type="button" onClick={() => setImages({ urls: r.screenshotUrls, start: i })} aria-label={`Screenshot ${i + 1} von ${r.name} groß ansehen`}
              className="h-20 w-32 overflow-hidden rounded-control border border-line hover:border-primary">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {r.missing && <p className="text-xs text-warning">Fehlt noch: {r.missing}</p>}
      {r.reviewNote && <p className="whitespace-pre-line text-xs text-subtle">{r.status === "rejected" ? "Grund" : "Dein Hinweis"}: {r.reviewNote}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={busy} onClick={() => send("approve", [r.userId])}><Check className="size-3.5" /> {r.status === "rejected" ? "Doch bestätigen" : "Bestätigen"}</Button>
        {r.status !== "rejected" && gateOn && asks && (
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => openAsk("needs_proof", [r.userId])}>{asks === "proof" ? "Neuer Screenshot" : "Angaben nachfordern"}</Button>
        )}
        {r.status !== "rejected" && (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => openAsk("reject", [r.userId])}>Ablehnen</Button>
        )}
      </div>
    </li>
  );

  return (
    <section aria-label="Offene Anmeldungen" className={`space-y-3 rounded-card border p-4 ${open.length > 0 ? "border-warning/40 bg-warning-soft/40" : "border-line bg-surface-2/50"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-sm font-semibold text-fg">Offene Anmeldungen ({open.length})</h2>
        {free !== null && <span className="text-xs text-subtle">{free === 0 ? "Event ist voll, Bestätigte kommen auf die Warteliste" : `${free} ${free === 1 ? "Platz" : "Plätze"} frei`}</span>}
      </div>
      {open.length === 0 ? (
        <p className="text-xs text-subtle">Gerade wartet niemand. Neue Anmeldungen erscheinen hier, du bekommst dann eine Meldung.</p>
      ) : (
        <>
          {open.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setSelected(picked.length === open.length ? [] : open.map(r => r.userId))}
                className="text-xs font-semibold text-primary-fg hover:underline max-lg:min-h-10">
                {picked.length === open.length ? "Auswahl aufheben" : "Alle auswählen"}
              </button>
              {picked.length > 0 && (
                <span className="ml-auto flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={busy} onClick={() => send("approve", picked)}>{picked.length} bestätigen</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => openAsk("reject", picked)}>{picked.length} ablehnen</Button>
                </span>
              )}
            </div>
          )}
          <ul className="space-y-2">{open.map(row)}</ul>
        </>
      )}
      {rejected.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-subtle hover:text-fg">Abgelehnt ({rejected.length})</summary>
          <ul className="mt-2 space-y-2">{rejected.map(row)}</ul>
        </details>
      )}
      {images && <ImageLightbox images={images.urls} start={images.start} onClose={() => setImages(null)} />}
      {ask && (
        <Modal open onClose={() => { if (!busy) setAsk(null); }}
          title={ask.action === "needs_proof" ? (asks === "proof" ? "Neuen Screenshot anfordern" : "Angaben nachfordern") : ask.userIds.length === 1 ? "Anmeldung ablehnen" : `${ask.userIds.length} Anmeldungen ablehnen`}>
          <label className="block space-y-1.5">
            <span className="text-sm text-muted">{ask.action === "needs_proof" ? "Was fehlt oder ist nicht zu erkennen?" : "Grund (das Mitglied bekommt ihn zu lesen)"}</span>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={300} autoFocus
              className="w-full resize-none rounded-control border border-line bg-surface-2 px-3 py-2 text-sm text-fg focus:border-primary focus:outline-none" />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setAsk(null)}>Abbrechen</Button>
            <Button type="button" loading={busy} disabled={busy || !note.trim()} onClick={() => send(ask.action, ask.userIds, note)}>
              {ask.action === "needs_proof" ? "Anfordern" : "Ablehnen"}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
