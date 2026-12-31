"use client";
import { useEffect, useState } from "react";
import { X } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";

/** Büro-Werkzeuge: eigene Bildwünsche und Interviews. */

const LABEL = "text-xs font-bold text-subtle uppercase tracking-[0.06em]";
const FIELD = "bg-surface-2 border border-line rounded-control px-2 py-1 text-xs text-fg placeholder:text-subtle focus:outline-none focus:border-primary";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data as T;
}

interface PhotoRequestItem {
  id: string; description: string; status: string; eventTitle: string | null; fulfilledAssetUrl?: string | null;
}

/** Eigene Bildwünsche (anlegen geht im Editor). */
export function PhotoRequestsBlock({ refreshKey }: { refreshKey?: number }) {
  const [items, setItems] = useState<PhotoRequestItem[] | null>(null);

  function reload() {
    api<{ requests: PhotoRequestItem[] }>("/api/community-jobs/photo-requests?scope=mine").then(d => setItems(d.requests)).catch(() => setItems([]));
  }
  useEffect(reload, [refreshKey]);

  async function close(id: string) {
    try { await api(`/api/community-jobs/photo-requests/${id}`, { method: "DELETE" }); reload(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  if (!items) return null;
  const open = items.filter(i => i.status === "OPEN").length;
  return (
    <div className="space-y-1.5">
      <p className={LABEL}>Meine Bildwünsche{open > 0 ? ` (${open} offen)` : ""}</p>
      {items.length === 0 && <p className="text-xs text-subtle">Dir fehlt ein Bild? Beim Schreiben eines Beitrags oder einer Anleitung kannst du die anderen danach fragen.</p>}
      {items.map(i => (
        <div key={i.id} className="flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 flex items-center gap-2">
            {i.fulfilledAssetUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- Mediathek-Vorschau
              <img src={i.fulfilledAssetUrl} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
            )}
            <span className="truncate text-fg/85">{i.description}{i.eventTitle && <span className="text-subtle"> · {i.eventTitle}</span>}</span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <span className={i.status === "FULFILLED" ? "text-success" : i.status === "OPEN" ? "text-coin" : "text-subtle"}>
              {i.status === "FULFILLED" ? "Erfüllt" : i.status === "OPEN" ? "Offen" : "Zurückgezogen"}
            </span>
            {i.status === "OPEN" && <button onClick={() => close(i.id)} className="text-subtle hover:text-red-400 transition-colors">Zurückziehen</button>}
          </span>
        </div>
      ))}
    </div>
  );
}

interface InterviewItem { id: string; status: string; questionCount: number; interviewee: { username: string | null; name: string | null }; markdown: string | null }
interface FoundUser { id: string; username: string | null; name: string | null }

/** Interviews: Fragen an ein Community-Mitglied schicken; beantwortete Interviews fügt der Editor unter "Bausteine" ein. */
export function InterviewsBlock() {
  const [items, setItems] = useState<InterviewItem[] | null>(null);
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<FoundUser[]>([]);
  const [person, setPerson] = useState<FoundUser | null>(null);
  const [questions, setQuestions] = useState<string[]>([""]);
  const [busy, setBusy] = useState(false);

  function reload() {
    api<{ interviews: InterviewItem[] }>("/api/community-jobs/interviews").then(d => setItems(d.interviews)).catch(() => setItems([]));
  }
  useEffect(reload, []);

  useEffect(() => {
    if (person || query.trim().length < 2) { setFound([]); return; }
    const timer = setTimeout(() => {
      api<FoundUser[]>(`/api/users/search?q=${encodeURIComponent(query.trim())}`).then(setFound).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [query, person]);

  async function send() {
    if (!person) return;
    setBusy(true);
    try {
      await api("/api/community-jobs/interviews", { method: "POST", body: JSON.stringify({ intervieweeId: person.id, questions }) });
      toast.success("Interview-Anfrage gesendet");
      setComposing(false); setPerson(null); setQuery(""); setQuestions([""]);
      reload();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  if (!items) return null;
  return (
    <div className="space-y-2">
      {items.map(i => (
        <div key={i.id} className="flex items-center justify-between gap-2 text-xs">
          <span className="text-fg/85 truncate">{i.interviewee.username ?? i.interviewee.name} <span className="text-subtle">· {i.questionCount} {i.questionCount === 1 ? "Frage" : "Fragen"}</span></span>
          <span className={i.status === "ANSWERED" ? "text-success" : i.status === "PENDING" ? "text-coin" : "text-subtle"}>
            {i.status === "ANSWERED" ? "Beantwortet — im Editor unter „Bausteine“" : i.status === "PENDING" ? "Wartet auf Antwort" : "Abgelehnt"}
          </span>
        </div>
      ))}
      {items.length === 0 && !composing && <p className="text-xs text-subtle">Noch keine Interviews. Frage jemanden aus der Community — die Antworten landen als Q&A in deinem Bericht.</p>}

      {!composing ? (
        <Button size="sm" variant="outline" onClick={() => setComposing(true)}>Neues Interview anfragen</Button>
      ) : (
        <div className="rounded-lg bg-surface-2 p-2.5 space-y-2">
          {person ? (
            <p className="text-xs text-fg/90 flex items-center justify-between">
              Interview mit {person.username ?? person.name}
              <button onClick={() => { setPerson(null); setQuery(""); }} className="text-subtle hover:text-red-400 text-xs">Ändern</button>
            </p>
          ) : (
            <div className="space-y-1">
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Wen möchtest du interviewen?" aria-label="Person suchen" className={`w-full ${FIELD}`} />
              {found.map(u => (
                <button key={u.id} onClick={() => setPerson(u)} className="w-full text-left text-xs text-fg/85 hover:bg-line rounded px-2 py-1">{u.username ?? u.name}</button>
              ))}
            </div>
          )}
          <div className="space-y-1.5">
            {questions.map((q, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <input value={q} onChange={e => setQuestions(qs => qs.map((x, j) => (j === i ? e.target.value : x)))} maxLength={300}
                  placeholder={`Frage ${i + 1}`} className={`flex-1 ${FIELD}`} />
                {questions.length > 1 && <button onClick={() => setQuestions(qs => qs.filter((_, j) => j !== i))} aria-label="Frage entfernen" className="text-subtle hover:text-red-400"><X className="w-3.5 h-3.5" /></button>}
              </div>
            ))}
            {questions.length < 8 && <button onClick={() => setQuestions(qs => [...qs, ""])} className="text-xs text-subtle hover:text-primary-fg">+ Weitere Frage</button>}
          </div>
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setComposing(false)}>Abbrechen</Button>
            <Button size="sm" loading={busy} disabled={!person || questions.every(q => !q.trim())} onClick={send}>Anfragen</Button>
          </div>
        </div>
      )}
    </div>
  );
}
