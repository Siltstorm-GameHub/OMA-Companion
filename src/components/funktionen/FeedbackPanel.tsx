"use client";

// Feedback zu einer Funktion: Problem melden, Wunsch äußern, Frage stellen, Lob dalassen.
// Probleme und Wünsche sind öffentlich mit "Ich auch"/"Will ich auch"; vor dem Absenden werden ähnliche
// offene Meldungen gezeigt. Team: Status setzen (mit Begründung), antworten, ausblenden, verschieben.

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, EyeOff, ImagePlus, Loader2, MessageCircle, Shield, ThumbsUp, Trash2, X } from "@/components/icons";
import { Button, Card, FIELD_CLASSES } from "@/components/ui";
import { FEATURES, NEW_FEATURE_SLUG } from "@/lib/funktionen/catalog";
import {
  FEEDBACK_BODY_MAX,
  FEEDBACK_KINDS,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_STATUSES,
  feedbackKindDef,
  feedbackStatusLabel,
  isFeedbackClosed,
  type FeedbackDTO,
  type FeedbackKind,
} from "@/lib/funktionen/feedback-shared";

const KIND_STYLE: Record<FeedbackKind, string> = {
  problem: "bg-danger-soft text-danger",
  wish: "bg-coin-soft text-coin",
  question: "bg-primary-soft text-primary-fg",
  praise: "bg-success-soft text-success",
};

function statusStyle(kind: FeedbackKind, status: string): string {
  if (status === "declined") return "bg-surface-3 text-muted";
  if (isFeedbackClosed(kind, status)) return "bg-success-soft text-success";
  if (status === "confirmed" || status === "planned") return "bg-warning-soft text-warning";
  return "bg-surface-2 text-muted";
}

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data;
}

async function uploadShot(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  body.append("kind", "feedback-shot");
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Upload fehlgeschlagen");
  return data.url;
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" });

export default function FeedbackPanel({ feature, initial, isTeam, isAdmin, startKind }: {
  feature: string; initial: FeedbackDTO[]; isTeam: boolean; isAdmin: boolean; startKind?: FeedbackKind;
}) {
  const onlyWishes = feature === NEW_FEATURE_SLUG;
  const kinds = onlyWishes ? FEEDBACK_KINDS.filter((k) => k.key === "wish") : FEEDBACK_KINDS;
  const [list, setList] = useState(initial);
  const [filter, setFilter] = useState<FeedbackKind | "all">("all");
  const [composing, setComposing] = useState<FeedbackKind | null>(startKind ?? null);
  const [showClosed, setShowClosed] = useState(false);

  // Neue Serverdaten (router.refresh) übernehmen — direkt beim Rendern statt im Effekt
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) { setPrevInitial(initial); setList(initial); }

  // Sprung zu #feedback-42 (Link aus einer Benachrichtigung): auch Erledigtes zeigen und hervorheben
  useEffect(() => {
    const m = window.location.hash.match(/^#feedback-(\d+)$/);
    if (!m) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmalig beim Laden
    setShowClosed(true);
    const t = setTimeout(() => {
      const el = document.getElementById(`feedback-${m[1]}`);
      el?.scrollIntoView({ block: "center" });
      el?.classList.add("ring-2", "ring-primary");
      setTimeout(() => el?.classList.remove("ring-2", "ring-primary"), 2500);
    }, 50);
    return () => clearTimeout(t);
  }, []);

  async function reload() {
    try {
      const d = await api(`/api/funktionen/feedback?feature=${encodeURIComponent(feature)}`, "GET");
      setList(d.feedback);
    } catch { /* bleibt beim alten Stand */ }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list.length };
    for (const f of list) c[f.kind] = (c[f.kind] ?? 0) + 1;
    return c;
  }, [list]);
  const filtered = list.filter((f) => filter === "all" || f.kind === filter);
  const open = filtered.filter((f) => !isFeedbackClosed(f.kind, f.status));
  const closed = filtered.filter((f) => isFeedbackClosed(f.kind, f.status));

  return (
    <section id="feedback" className="scroll-mt-20 space-y-3">
      <h2 className="text-lg font-bold text-fg">{onlyWishes ? "Wünsche" : "Feedback"}</h2>

      {/* Was möchtest du tun? */}
      {!composing && (
        <div className={`grid gap-2 ${onlyWishes ? "" : "grid-cols-2 sm:grid-cols-4"}`}>
          {kinds.map((k) => (
            <button key={k.key} onClick={() => setComposing(k.key)}
              className={`rounded-control border border-line px-3 py-2.5 text-sm font-semibold transition-colors hover:border-line-strong hover:bg-surface-2 ${KIND_STYLE[k.key]}`}>
              {onlyWishes ? "Neue Funktion wünschen" : k.verb}
            </button>
          ))}
        </div>
      )}
      {composing && (
        <Composer feature={feature} kind={composing} onCancel={() => setComposing(null)}
          onSent={(fb) => { setComposing(null); setList((l) => [fb, ...l]); }} onVoted={reload} />
      )}

      {!onlyWishes && list.length > 0 && (
        <div className="flex w-fit flex-wrap gap-1 rounded-control bg-surface-2 p-1 text-xs">
          {([["all", "Alle"], ["problem", "Probleme"], ["wish", "Wünsche"], ["question", "Fragen"], ["praise", "Lob"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)}
              className={`rounded px-2.5 py-1 font-semibold ${filter === k ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}>
              {label}{counts[k] ? ` · ${counts[k]}` : ""}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 && !composing && (
        <p className="text-sm text-muted">{onlyWishes ? "Noch keine Wünsche — sei die erste Person!" : "Noch kein Feedback. Läuft alles rund? Dann lass gern ein Lob da."}</p>
      )}

      <div className="space-y-3">
        {open.map((f) => <FeedbackCard key={f.id} fb={f} isTeam={isTeam} isAdmin={isAdmin} onChange={reload} />)}
      </div>
      {closed.length > 0 && (
        showClosed
          ? <div className="space-y-3">{closed.map((f) => <FeedbackCard key={f.id} fb={f} isTeam={isTeam} isAdmin={isAdmin} onChange={reload} />)}</div>
          : <button onClick={() => setShowClosed(true)} className="text-sm font-semibold text-primary-fg hover:underline">
              {closed.length} erledigt{closed.length === 1 ? "es" : "e"} anzeigen
            </button>
      )}
    </section>
  );
}

export function Composer({ feature, kind, onCancel, onSent, onVoted }: {
  feature: string; kind: FeedbackKind; onCancel: () => void; onSent: (fb: FeedbackDTO) => void; onVoted: () => void;
}) {
  const def = feedbackKindDef(kind);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [similar, setSimilar] = useState<FeedbackDTO[]>([]);

  // Ähnliche offene Meldungen (nur Probleme und Wünsche), kurz nach dem Tippen
  useEffect(() => {
    if ((kind !== "problem" && kind !== "wish") || body.trim().length < 12) return;
    const t = setTimeout(() => {
      fetch(`/api/funktionen/feedback/similar?feature=${encodeURIComponent(feature)}&kind=${kind}&q=${encodeURIComponent(body.slice(0, 300))}`)
        .then((r) => (r.ok ? r.json() : { similar: [] }))
        .then((d) => setSimilar((d.similar ?? []).filter((s: FeedbackDTO) => !s.mine)))
        .catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [body, feature, kind]);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setUploading(true);
    try {
      for (const f of Array.from(files).slice(0, FEEDBACK_MAX_IMAGES - images.length)) {
        const url = await uploadShot(f);
        setImages((cur) => [...cur, url].slice(0, FEEDBACK_MAX_IMAGES));
      }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Upload fehlgeschlagen"); }
    finally { setUploading(false); }
  }

  async function send() {
    setSending(true);
    try {
      const d = await api("/api/funktionen/feedback", "POST", { feature, kind, body, imageUrls: images, path: window.location.pathname });
      toast.success(kind === "praise" ? "Danke für dein Lob!" : "Danke! Das Team schaut es sich an.");
      onSent(d.feedback);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setSending(false); }
  }

  async function metoo(id: number) {
    try {
      await api(`/api/funktionen/feedback/${id}/vote`, "POST");
      toast.success("Eingetragen — du bekommst Bescheid, wenn sich etwas tut.");
      onVoted();
      onCancel();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${KIND_STYLE[kind]}`}>{def.label}</span>
        <button onClick={onCancel} className="ml-auto rounded p-1 text-subtle hover:text-fg" aria-label="Abbrechen"><X className="size-4" /></button>
      </div>
      <textarea autoFocus value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={FEEDBACK_BODY_MAX}
        placeholder={def.hint} className={`${FIELD_CLASSES} py-2`} />

      {similar.length > 0 && (
        <div className="space-y-2 rounded-control border border-line bg-surface-2 p-3">
          <p className="text-xs font-semibold text-muted">Schon gemeldet? Dann reicht ein Klick:</p>
          {similar.map((s) => (
            <div key={s.id} className="flex items-start gap-2 text-sm">
              <p className="min-w-0 flex-1 text-fg line-clamp-2">{s.body}</p>
              <button onClick={() => metoo(s.id)} disabled={s.voted}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-fg disabled:opacity-50">
                <ThumbsUp className="size-3" /> {s.voted ? "Schon dabei" : def.vote} · {s.votes}
              </button>
            </div>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((u) => (
            <div key={u} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Bilder in beliebiger Größe */}
              <img src={u} alt="" className="h-20 rounded-lg border border-line object-cover" />
              <button onClick={() => setImages((c) => c.filter((x) => x !== u))} className="absolute -right-1.5 -top-1.5 rounded-full bg-surface p-0.5 text-muted shadow-card hover:text-fg" aria-label="Bild entfernen">
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {kind !== "praise" && images.length < FEEDBACK_MAX_IMAGES && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control px-2 py-1.5 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Screenshot
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>
        )}
        <span className="text-xs text-subtle">Öffentlich sichtbar für alle Mitglieder</span>
        <Button className="ml-auto" onClick={send} disabled={sending || uploading || body.trim().length < 5}>Absenden</Button>
      </div>
    </Card>
  );
}

export function FeedbackCard({ fb, isTeam, isAdmin, onChange }: { fb: FeedbackDTO; isTeam: boolean; isAdmin: boolean; onChange: () => void }) {
  const def = feedbackKindDef(fb.kind);
  const [voted, setVoted] = useState(fb.voted);
  const [votes, setVotes] = useState(fb.votes);
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(fb.statusNote ?? "");

  async function act(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); onChange(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  async function vote() {
    try {
      const d = await api(`/api/funktionen/feedback/${fb.id}/vote`, "POST");
      setVoted(d.voted); setVotes(d.votes);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  const statuses = FEEDBACK_STATUSES[fb.kind];

  return (
    <Card id={`feedback-${fb.id}`} className={`scroll-mt-24 space-y-2 transition-shadow ${fb.hidden ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
        <span className={`rounded-full px-2 py-0.5 font-semibold ${KIND_STYLE[fb.kind]}`}>{def.label}</span>
        {fb.kind !== "praise" && <span className={`rounded-full px-2 py-0.5 font-semibold ${statusStyle(fb.kind, fb.status)}`}>{feedbackStatusLabel(fb.kind, fb.status)}</span>}
        <span>#{fb.id} · {fb.author} · {fmt(fb.createdAt)}</span>
        {fb.newReply && <span className="rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary-fg">Neue Antwort</span>}
        {fb.hidden && <span className="inline-flex items-center gap-1 text-warning"><EyeOff className="size-3" /> ausgeblendet</span>}
      </div>
      <p className="whitespace-pre-line text-sm text-fg">{fb.body}</p>
      {fb.imageUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {fb.imageUrls.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Bilder in beliebiger Größe */}
              <img src={u} alt="Screenshot" className="max-h-40 rounded-lg border border-line object-cover" />
            </a>
          ))}
        </div>
      )}
      {fb.statusNote && (
        <p className="rounded-control bg-surface-2 px-3 py-2 text-sm text-muted"><span className="font-semibold text-fg">Team:</span> {fb.statusNote}</p>
      )}
      {isTeam && fb.context && (fb.context.path || fb.context.device) && (
        <p className="text-xs text-subtle">{[fb.context.path, fb.context.device].filter(Boolean).join(" · ")}</p>
      )}

      {fb.replies.length > 0 && (
        <ul className="space-y-2 border-l-2 border-line pl-3">
          {fb.replies.map((r) => (
            <li key={r.id} className="text-sm">
              <div className="flex items-center gap-1.5 text-xs text-subtle">
                {r.isTeam && <span className="inline-flex items-center gap-0.5 rounded-full bg-primary-soft px-1.5 py-0.5 font-semibold text-primary-fg"><Shield className="size-3" /> Team</span>}
                <span className="font-semibold text-muted">{r.author}</span> · {fmt(r.createdAt)}
                {(r.mine || isTeam) && (
                  <button onClick={() => act(() => api(`/api/funktionen/replies/${r.id}`, "DELETE"))} className="ml-auto rounded p-0.5 hover:text-danger" aria-label="Antwort löschen">
                    <Trash2 className="size-3" />
                  </button>
                )}
              </div>
              <p className="mt-0.5 whitespace-pre-line text-fg">{r.body}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {def.vote && (
          <button onClick={vote} disabled={fb.mine}
            title={fb.mine ? "Deine eigene Meldung" : undefined}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold disabled:cursor-default ${voted ? "bg-primary-soft text-primary-fg" : "bg-surface-2 text-muted hover:text-fg"}`}>
            <ThumbsUp className="size-3" /> {def.vote} · {votes + 1}
          </button>
        )}
        <button onClick={() => setReplying((v) => !v)} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg">
          <MessageCircle className="size-3" /> Antworten
        </button>
        {fb.newReply && (
          <button disabled={busy} onClick={() => act(() => api(`/api/funktionen/feedback/${fb.id}`, "PATCH", { replySeen: true }), "Als gesehen markiert")}
            title="Nimmt die neue Antwort aus dem Team-Postfach, ohne zu antworten"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg">
            <Check className="size-3" /> Gesehen
          </button>
        )}
        {(fb.mine || isAdmin) && (
          <button onClick={() => window.confirm("Diesen Beitrag löschen?") && act(() => api(`/api/funktionen/feedback/${fb.id}`, "DELETE"), "Gelöscht")}
            className="ml-auto rounded p-1 text-subtle hover:text-danger" aria-label="Löschen">
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>

      {replying && (
        <div className="flex gap-2">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={1500}
            placeholder={isTeam ? "Antwort als Team" : "Deine Antwort"} className={`${FIELD_CLASSES} py-2`} />
          <Button size="sm" disabled={busy || reply.trim().length < 2}
            onClick={() => act(() => api(`/api/funktionen/feedback/${fb.id}/replies`, "POST", { body: reply }).then(() => { setReply(""); setReplying(false); }))}>
            Senden
          </Button>
        </div>
      )}

      {isTeam && (
        <details className="rounded-control border border-dashed border-line px-3 py-2 text-xs">
          <summary className="cursor-pointer font-semibold text-muted">Team</summary>
          <div className="mt-2 space-y-2">
            {fb.kind !== "praise" && (
              <div className="flex flex-wrap gap-1">
                {statuses.map((s) => (
                  <button key={s.key} disabled={busy || s.key === fb.status}
                    onClick={() => act(() => api(`/api/funktionen/feedback/${fb.id}`, "PATCH", { status: s.key, statusNote: note }), `„${s.label}“ gesetzt`)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${s.key === fb.status ? statusStyle(fb.kind, s.key) : "bg-surface-2 text-muted hover:text-fg"}`}>
                    {s.key === fb.status && <Check className="size-3" />} {s.label}
                  </button>
                ))}
              </div>
            )}
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
              placeholder="Notiz fürs Publikum (z. B. warum abgelehnt) — wird mit dem Status gespeichert" className={`${FIELD_CLASSES} py-1.5 text-xs`} />
            <div className="flex flex-wrap items-center gap-2">
              <button disabled={busy} onClick={() => act(() => api(`/api/funktionen/feedback/${fb.id}`, "PATCH", { statusNote: note }), "Notiz gespeichert")}
                className="rounded-full bg-surface-2 px-2.5 py-1 font-semibold text-muted hover:text-fg">Nur Notiz speichern</button>
              <button disabled={busy} onClick={() => act(() => api(`/api/funktionen/feedback/${fb.id}`, "PATCH", { hidden: !fb.hidden }))}
                className="rounded-full bg-surface-2 px-2.5 py-1 font-semibold text-muted hover:text-fg">{fb.hidden ? "Wieder einblenden" : "Ausblenden"}</button>
              <select defaultValue="" disabled={busy}
                onChange={(e) => e.target.value && act(() => api(`/api/funktionen/feedback/${fb.id}`, "PATCH", { feature: e.target.value }), "Verschoben")}
                className="rounded-full border border-line bg-surface-2 px-2 py-1 text-muted">
                <option value="">Verschieben nach …</option>
                <option value={NEW_FEATURE_SLUG}>Neue Funktion</option>
                {FEATURES.filter((f) => f.slug !== fb.feature).map((f) => <option key={f.slug} value={f.slug}>{f.title}</option>)}
              </select>
            </div>
          </div>
        </details>
      )}
    </Card>
  );
}
