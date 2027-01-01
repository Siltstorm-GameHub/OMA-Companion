import { useCallback, useEffect, useRef, useState } from "react";
import { changedFields, type Draft } from "./draft";
import { studioPatch } from "./studio";

/** Änderungen kurz hintereinander (Regler ziehen, Text tippen) sind ein Schritt beim Rückgängigmachen. */
const STEP_MS = 700;
const MAX_STEPS = 60;
const SAVE_MS = 600;

type History = { now: Draft; past: Draft[]; future: Draft[]; at: number };

/** Entwurf mit Rückgängig und Wiederholen. */
export function useDraft(initial: Draft) {
  const [h, setH] = useState<History>({ now: initial, past: [], future: [], at: 0 });
  const change = useCallback((fn: (d: Draft) => Draft) => {
    const at = Date.now();
    setH(s => {
      const now = fn(s.now);
      if (now === s.now) return s;
      return { now, past: at - s.at < STEP_MS ? s.past : [...s.past, s.now].slice(-MAX_STEPS), future: [], at };
    });
  }, []);
  const undo = useCallback(() => setH(s => (s.past.length ? { now: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.now, ...s.future], at: 0 } : s)), []);
  const redo = useCallback(() => setH(s => (s.future.length ? { now: s.future[0], past: [...s.past, s.now], future: s.future.slice(1), at: 0 } : s)), []);
  return { draft: h.now, change, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}

/** Schickt die geänderten Felder dorthin, wo sie liegen: ans Konto bzw. ans Programm. Liefert, was angekommen ist. */
async function send(saved: Draft, now: Draft, keepalive = false): Promise<{ done: Partial<Draft>; error: string | null }> {
  const { studio, ...account } = changedFields(saved, now);
  const local = studio && studioPatch(saved.studio, studio);
  const put = async (url: string, body: object) => {
    try {
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive });
      return res.ok ? null : (await res.json().catch(() => null))?.error ?? "Speichern fehlgeschlagen";
    } catch {
      return "Keine Verbindung";
    }
  };
  // Erst das Konto: Ein Look, der vom Setup dorthin wandert, soll nie an keiner der beiden Stellen stehen
  const accountError = Object.keys(account).length ? await put("/api/profile/overlay", account) : null;
  if (accountError) return { done: {}, error: accountError };
  const localError = local ? await put("/overlay/studio", local) : null;
  return { done: { ...account, ...(studio && !localError ? { studio } : {}) }, error: localError };
}

export type SaveState = { status: "saved" | "saving" | "failed"; error: string | null; retry: () => void };

/**
 * Speichert von selbst, kurz nach der letzten Änderung, und nur die geänderten Felder. Immer eine Anfrage nach der
 * anderen: So kann eine ältere Änderung eine neuere nie überholen. Beim Schließen wird Offenes sofort geschickt.
 */
export function useAutoSave(draft: Draft): SaveState {
  const [saved, setSaved] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const open = Object.keys(changedFields(saved, draft)).length > 0;
  const latest = useRef({ saved, draft });
  useEffect(() => { latest.current = { saved, draft }; }, [saved, draft]);

  useEffect(() => {
    if (busy) return;
    const t = setTimeout(async () => {
      if (!Object.keys(changedFields(saved, draft)).length) { setError(null); return; }
      setBusy(true);
      const { done, error } = await send(saved, draft);
      if (Object.keys(done).length) setSaved(s => ({ ...s, ...done }));
      setError(error);
      setBusy(false);
      // Inzwischen weiter geändert: nach einem Fehler gleich noch einmal, sonst bliebe das Neue liegen
      if (latest.current.draft !== draft) setAttempt(n => n + 1);
    }, SAVE_MS);
    return () => clearTimeout(t);
    // `busy` fehlt mit Absicht: Nach einem Fehler wartet der nächste Versuch auf eine Änderung oder den Knopf
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, saved, attempt]);

  useEffect(() => {
    /** Offenes sofort schicken; true = alles gespeichert. Das Programm ruft das vor dem Schließen auf. */
    const flush = async () => {
      return !(await send(latest.current.saved, latest.current.draft, true)).error;
    };
    const onHide = () => { void flush(); };
    (window as Window & { omaFlush?: () => Promise<boolean> }).omaFlush = flush;
    window.addEventListener("pagehide", onHide); // Neu laden
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  return { status: busy || (open && !error) ? "saving" : error ? "failed" : "saved", error, retry: () => setAttempt(n => n + 1) };
}
