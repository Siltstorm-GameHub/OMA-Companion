"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Plus, Trash2, BarChart2, X } from "@/components/icons";
import { commentApi } from "@/components/events/comment-api";
import { formatBerlinDateTime, fromDatetimeLocalBerlin, toDatetimeLocalBerlin } from "@/lib/time";
import {
  POLL_OPTIONS_MAX, POLL_OPTIONS_MIN, POLL_OPTION_MAX, POLL_QUESTION_MAX, parsePollInput, togglePollChoice,
  type CommentPollDTO,
} from "@/lib/event-comments-shared";

/** Umfrage in den Absprachen: Antippen stimmt ab, nochmal antippen nimmt die Stimme zurück. */
export function PollCard({ poll, eventId, commentId, onChange }: {
  poll: CommentPollDTO; eventId: string; commentId: string; onChange: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [showNames, setShowNames] = useState(false);
  const url = `/api/events/${eventId}/comments/${commentId}/poll`;
  const selected = poll.options.filter(o => o.mine).map(o => o.id);
  const top = Math.max(...poll.options.map(o => o.voters.length));

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error((e as Error).message); }
    // Auch nach einem Fehler neu laden: z.B. wurde die Umfrage inzwischen beendet
    try { await onChange(); } finally { setBusy(false); }
  };

  return (
    <div className="rounded-xl border border-line-strong bg-surface-2 p-3 space-y-2">
      <p className="text-sm font-medium text-fg flex items-start gap-1.5 break-words">
        <BarChart2 className="w-4 h-4 mt-0.5 text-primary-fg shrink-0" /><span className="min-w-0">{poll.question}</span>
      </p>
      <div className="space-y-1.5" role="group" aria-label={poll.question}>
        {poll.options.map(o => {
          const count = o.voters.length;
          const pct = poll.voterCount > 0 ? Math.round((count / poll.voterCount) * 100) : 0;
          const winner = poll.closed && count > 0 && count === top;
          return (
            <div key={o.id}>
              <button type="button" aria-pressed={o.mine} disabled={!poll.canVote || busy}
                onClick={() => run(() => commentApi(url, "PUT", { optionIds: togglePollChoice(selected, o.id, poll.multiple) }))}
                className={`relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                  o.mine ? "border-primary/50" : "border-line-strong"} ${poll.canVote ? "enabled:hover:border-primary/50" : "cursor-default"}`}>
                <span aria-hidden className={`absolute inset-y-0 left-0 transition-[width] ${o.mine ? "bg-primary/20" : "bg-line"}`} style={{ width: `${pct}%` }} />
                <span className="relative flex items-center gap-2">
                  <span aria-hidden className={`w-4 h-4 shrink-0 border flex items-center justify-center ${poll.multiple ? "rounded" : "rounded-full"} ${
                    o.mine ? "bg-primary border-primary text-primary-ink" : "border-line-strong"}`}>
                    {o.mine && <Check className="w-3 h-3" />}
                  </span>
                  <span className={`flex-1 min-w-0 break-words ${winner ? "font-semibold text-white" : "text-fg"}`}>{o.label}</span>
                  <span className="shrink-0 text-xs text-muted tabular-nums">{count}</span>
                </span>
              </button>
              {showNames && count > 0 && <p className="text-xs text-gray-400 mt-1 px-1 break-words">{o.voters.join(", ")}</p>}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
        <span>
          {poll.voterCount === 1 ? "1 Person" : `${poll.voterCount} Personen`}
          {poll.multiple && " · mehrere Antworten möglich"}
          {poll.closed ? " · beendet"
            : poll.endsAt && ` · bis ${formatBerlinDateTime(poll.endsAt, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} Uhr`}
        </span>
        {poll.voterCount > 0 && (
          <button type="button" aria-expanded={showNames} onClick={() => setShowNames(s => !s)} className="py-1 text-primary-fg hover:underline">
            {showNames ? "Namen ausblenden" : "Wer hat abgestimmt?"}
          </button>
        )}
        {poll.canClose && (
          <button type="button" disabled={busy} className="py-1 text-gray-400 hover:text-white hover:underline disabled:opacity-50"
            onClick={() => { if (confirm("Umfrage beenden? Danach kann niemand mehr abstimmen.")) run(() => commentApi(url, "DELETE")); }}>
            Beenden
          </button>
        )}
        {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      </div>
      {!poll.closed && !poll.canVote && <p className="text-xs text-subtle">Abstimmen können alle, die beim Event angemeldet sind.</p>}
    </div>
  );
}

const FIELD = "w-full min-w-0 rounded-control bg-black/30 border border-line px-3 py-2 text-[16px] sm:text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary";

/** Formular für eine neue Umfrage (nur Event-Verwalter) — ersetzt solange das Nachrichtenfeld. */
export function PollForm({ eventId, onDone, onCancel }: { eventId: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [endsAt, setEndsAt] = useState("");
  const [minEnd] = useState(() => toDatetimeLocalBerlin(new Date()));
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const poll = { question, options, multiple, endsAt: endsAt ? fromDatetimeLocalBerlin(endsAt).toISOString() : null };
    const check = parsePollInput(poll);
    if ("error" in check) { toast.error(check.error); return; }
    setSending(true);
    try {
      const r = await commentApi(`/api/events/${eventId}/comments`, "POST", { poll });
      toast.success(r.mirrored ? "Umfrage gestartet und auf Discord geteilt" : "Umfrage gestartet");
      await onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="shrink-0 max-h-[60vh] overflow-y-auto border-t border-line p-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Neue Umfrage</p>
        <button type="button" aria-label="Umfrage verwerfen" onClick={onCancel} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-line">
          <X className="w-4 h-4" />
        </button>
      </div>
      <input autoFocus value={question} maxLength={POLL_QUESTION_MAX} placeholder="Frage" aria-label="Frage" className={FIELD}
        onChange={e => setQuestion(e.target.value)} />
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input value={o} maxLength={POLL_OPTION_MAX} placeholder={`Antwort ${i + 1}`} aria-label={`Antwort ${i + 1}`} className={FIELD}
            onChange={e => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
          {options.length > POLL_OPTIONS_MIN && (
            <button type="button" aria-label={`Antwort ${i + 1} entfernen`} onClick={() => setOptions(options.filter((_, j) => j !== i))}
              className="shrink-0 p-2 rounded-lg text-gray-400 hover:text-rose-300 hover:bg-line">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
      {options.length < POLL_OPTIONS_MAX && (
        <button type="button" onClick={() => setOptions([...options, ""])} className="flex items-center gap-1 py-1 text-xs text-primary-fg hover:underline">
          <Plus className="w-3.5 h-3.5" /> Antwort hinzufügen
        </button>
      )}
      <label className="flex items-center gap-2 py-1 text-sm text-gray-300">
        <input type="checkbox" checked={multiple} onChange={e => setMultiple(e.target.checked)} className="accent-primary w-4 h-4" />
        Mehrere Antworten möglich
      </label>
      <label className="block text-xs text-subtle space-y-1">
        <span>Ende (optional)</span>
        <input type="datetime-local" value={endsAt} min={minEnd} onChange={e => setEndsAt(e.target.value)} className={FIELD} />
      </label>
      <button type="submit" disabled={sending}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-50">
        {sending && <Loader2 className="w-4 h-4 animate-spin" />} Umfrage starten
      </button>
    </form>
  );
}
