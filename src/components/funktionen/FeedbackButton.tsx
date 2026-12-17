"use client";

// Feedback-Knopf in der Kopfzeile (ab Tablet-Breite; am Handy ist die Leiste voll — dort über Community → Funktionen): erkennt die Funktion zur aktuellen Seite (catalog.ts → routes),
// fragt nach der Art und öffnet das Formular. Seite und Gerät hängen automatisch dran.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MessageSquare } from "@/components/icons";
import { FIELD_CLASSES, Modal } from "@/components/ui";
import { FEATURES, featureForPath, NEW_FEATURE_SLUG } from "@/lib/funktionen/catalog";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/funktionen/feedback-shared";
import { Composer } from "./FeedbackPanel";

export function FeedbackButton() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [feature, setFeature] = useState<string>("");
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [sentId, setSentId] = useState<number | null>(null);

  function start() {
    setFeature(featureForPath(pathname)?.slug ?? "");
    setKind(null);
    setSentId(null);
    setOpen(true);
  }

  const target = feature || NEW_FEATURE_SLUG;

  return (
    <>
      <button
        type="button" onClick={start} title="Feedback geben" aria-label="Feedback geben"
        className="hidden size-10 place-items-center rounded-control border border-line bg-surface text-muted hover:border-line-strong hover:text-fg sm:grid lg:size-11"
      >
        <MessageSquare className="size-[1.125rem]" aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Feedback geben">
        {sentId ? (
          <div className="space-y-3 text-sm">
            <p className="text-fg">Danke! Deine Meldung hat die Nummer <b>#{sentId}</b>. Du bekommst Bescheid, wenn das Team antwortet oder es erledigt ist.</p>
            <Link href={`/funktionen/${target}#feedback-${sentId}`} onClick={() => setOpen(false)} className="font-semibold text-primary-fg hover:underline">
              Zur Meldung
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-muted">
              Worum geht es?
              <select value={feature} onChange={(e) => { setFeature(e.target.value); if (!e.target.value) setKind("wish"); }} className={`${FIELD_CLASSES} mt-1 py-2`}>
                <option value="">Etwas ganz Neues (Wunsch)</option>
                {FEATURES.map((f) => <option key={f.slug} value={f.slug}>{f.title}</option>)}
              </select>
            </label>
            {!kind ? (
              <div className="grid grid-cols-2 gap-2">
                {(feature ? FEEDBACK_KINDS : FEEDBACK_KINDS.filter((k) => k.key === "wish")).map((k) => (
                  <button key={k.key} onClick={() => setKind(k.key)}
                    className="rounded-control border border-line bg-surface-2 px-3 py-2.5 text-sm font-semibold text-fg hover:border-line-strong">
                    {k.verb}
                  </button>
                ))}
              </div>
            ) : (
              <Composer key={`${target}-${kind}`} feature={target} kind={kind} onCancel={() => setKind(null)}
                onSent={(fb) => setSentId(fb.id)} onVoted={() => setOpen(false)} />
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
