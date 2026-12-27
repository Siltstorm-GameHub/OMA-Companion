"use client";
// ============================================
// OMAgeddon — freiwillige Rückmeldung nach einem Lauf (Testversion)
// ============================================
// Antippen reicht, Schreiben ist nur ein Zusatz. Der Entwurf liegt in OmageddonGame und übersteht so ein „Nochmal“.

import { useState, type Dispatch, type SetStateAction } from "react";
import { BadgeCheck, Lightbulb, Send, ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import { EMPTY_DRAFT, FEEDBACK_TEXT_MAX, FEEDBACK_TOPICS, isEmptyDraft, type FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import { sendFeedback } from "./api";
import { Button } from "./ui";

interface Props { runId: string; wave: number; won: boolean; /** Für diesen Lauf schon gesendet (z. B. vor dem Endlos-Modus) */ sent: boolean; onSent: () => void; draft: FeedbackDraft; setDraft: Dispatch<SetStateAction<FeedbackDraft>> }

export function FeedbackForm({ runId, wave, won, sent, onSent, draft, setDraft }: Props) {
  const [state, setState] = useState<"open" | "sending" | "sent">("open");
  const [error, setError] = useState<string | null>(null);

  if (state === "sent" || sent) {
    return (
      <p role="status" className="mb-5 flex items-center gap-2 rounded-card border border-primary/50 bg-primary-soft p-3 font-semibold">
        <BadgeCheck size={20} className="shrink-0 text-primary" /> Danke! Das hilft beim Weiterbauen.
      </p>
    );
  }

  const send = async () => {
    setState("sending");
    setError(null);
    const res = await sendFeedback({ ...draft, runId, wave, won });
    if (!res.ok) { setState("open"); setError(res.error); return; }
    setDraft(EMPTY_DRAFT);
    setState("sent");
    onSent();
  };
  const toggle = (key: "likedTopics" | "dislikedTopics", id: string) =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(id) ? d[key].filter((t) => t !== id) : [...d[key], id] }));

  const field = (key: "liked" | "disliked" | "ideas", label: string, placeholder: string) => (
    <textarea
      value={draft[key]} onChange={(e) => { const text = e.target.value; setDraft((d) => ({ ...d, [key]: text })); }} maxLength={FEEDBACK_TEXT_MAX} rows={key === "ideas" ? 2 : 1}
      aria-label={label} placeholder={placeholder}
      className="mt-2 block w-full select-text resize-y rounded-control border border-line-strong bg-canvas px-3 py-2 text-base text-fg placeholder:text-subtle focus:border-primary focus:outline-none"
    />
  );
  const question = (Icon: LucideIcon, title: string, topicKey: "likedTopics" | "dislikedTopics", textKey: "liked" | "disliked", on: string) => (
    <fieldset>
      <legend className="mb-2 flex items-center gap-2 font-semibold"><Icon size={16} className="text-muted" aria-hidden /> {title}</legend>
      <div className="flex flex-wrap gap-2">
        {FEEDBACK_TOPICS.map(({ id, label }) => {
          const active = draft[topicKey].includes(id);
          return (
            <button key={id} type="button" aria-pressed={active} onClick={() => toggle(topicKey, id)}
              className={`min-h-10 rounded-full border px-3 text-sm font-semibold transition ${active ? on : "border-line-strong bg-surface-3 text-muted hover:text-fg"}`}>
              {label}
            </button>
          );
        })}
      </div>
      {(draft[topicKey].length > 0 || draft[textKey]) && field(textKey, title, "Warum? (freiwillig)")}
    </fieldset>
  );

  return (
    <section aria-labelledby="omageddon-feedback" className="mb-5 space-y-4 rounded-card border border-line-strong bg-surface-2 p-3 sm:p-4">
      <div>
        <h3 id="omageddon-feedback" className="font-bold">Wie war’s? Hilf mit, OMAgeddon besser zu machen</h3>
        <p className="text-sm text-muted">Antippen reicht. Freiwillig, und nur die Admins können es lesen.</p>
      </div>
      {question(ThumbsUp, "Was hat dir gefallen?", "likedTopics", "liked", "border-success bg-success/15 text-success")}
      {question(ThumbsDown, "Was hat dir nicht gefallen?", "dislikedTopics", "disliked", "border-danger bg-danger/15 text-danger")}
      <div>
        <p className="flex items-center gap-2 font-semibold"><Lightbulb size={16} className="text-muted" aria-hidden /> Ideen und Vorschläge</p>
        {field("ideas", "Ideen und Vorschläge", "Was fehlt dir noch?")}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      <Button onClick={() => void send()} disabled={state === "sending" || isEmptyDraft(draft)} className="w-full"><Send size={16} /> {state === "sending" ? "Wird gesendet …" : "Rückmeldung senden"}</Button>
    </section>
  );
}
