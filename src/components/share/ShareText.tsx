"use client";

import { useState } from "react";
import { Input, Textarea } from "@/components/ui/Input";
import { Copy, Pencil, RotateCcw } from "@/components/icons";
import { TITLE_MAX } from "@/lib/share-card/share-targets";
import { shareButton } from "./ShareLayout";

/** Beitragstext: eingeklappt nur die erste Zeile, zum Bearbeiten das ganze Feld. title nur, wo es einen eigenen gibt (Shorts). */
export default function ShareText({ title, text, changed, hint, onTitle, onText, onReset, onCopy, onCopyLink }: {
  title: string | null; text: string;
  /** Weicht vom Vorschlag ab */
  changed: boolean; hint: string;
  onTitle: (v: string) => void; onText: (v: string) => void; onReset: () => void;
  onCopy: (what: string, done: string) => void; onCopyLink: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const split = title !== null;
  const button = shareButton("secondary", "px-3");
  const copyText = (
    <button type="button" disabled={!text.trim()} onClick={() => onCopy(text, split ? "Beschreibung kopiert" : "Beitragstext kopiert")} className={`${button} ${edit || split ? "flex-1" : ""}`}>
      <Copy className="size-4" /> {split ? "Beschreibung" : "Kopieren"}
    </button>
  );
  return (
    <section aria-label="Beitragstext" className="flex flex-col gap-2">
      {edit ? (
        <>
          {split && <Input label={`Titel (${title.length}/${TITLE_MAX})`} maxLength={TITLE_MAX} value={title} onChange={e => onTitle(e.target.value)} />}
          <Textarea label={split ? "Beschreibung" : "Beitragstext"} rows={6} value={text} onChange={e => onText(e.target.value)} />
        </>
      ) : (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm text-fg"><span className="text-muted">Text: </span>{(title || text).split("\n").find(l => l.trim()) || "leer"}</p>
          {!split && copyText}
          <button type="button" aria-label="Text bearbeiten" title="Text bearbeiten" onClick={() => setEdit(true)} className={button}><Pencil className="size-4" /></button>
        </div>
      )}
      {(edit || split) && (
        <div className="flex flex-wrap gap-2">
          {split && <button type="button" disabled={!title.trim()} onClick={() => onCopy(title, "Titel kopiert")} className={`${button} flex-1`}><Copy className="size-4" /> Titel</button>}
          {copyText}
          {edit && <button type="button" onClick={() => setEdit(false)} className={`${button} flex-1`}>Fertig</button>}
        </div>
      )}
      {edit && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onCopyLink} className={shareButton("ghost", "flex-1 px-3")}><Copy className="size-4" /> Nur Link kopieren</button>
          {changed && <button type="button" onClick={onReset} className={shareButton("ghost", "flex-1 px-3")}><RotateCcw className="size-4" /> Vorschlag</button>}
        </div>
      )}
      <p className="text-xs text-subtle">{hint}</p>
    </section>
  );
}
