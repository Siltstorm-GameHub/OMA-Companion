"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff } from "@/components/icons";
import NewsVideoExport from "./NewsVideoExport";

/**
 * Admin-Werkzeuge unter einer Monatsausgabe: Die Ausgabe erscheint automatisch — hier lassen sich
 * danach einzelne Folien ausblenden (z. B. eine unpassende Games-Meldung) oder die ganze Ausgabe
 * zurückziehen. Dazu der Video-Export für Instagram, TikTok und YouTube.
 */
export default function NewsAdminPanel({
  slug, hidden, hiddenSlides, slides, publicSlides,
}: {
  slug: string;
  hidden: boolean;
  hiddenSlides: string[];
  slides: { key: string; kicker: string; title: string }[];
  publicSlides: number;
}) {
  const router = useRouter();
  const [hiddenKeys, setHiddenKeys] = useState(new Set(hiddenSlides));
  const [issueHidden, setIssueHidden] = useState(hidden);
  const [saving, setSaving] = useState(false);
  const locked = new Set(["cover", "numbers", "outro"]);

  async function save(body: { hiddenSlides?: string[]; hidden?: boolean }) {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/news/${slug}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Fehler");
      router.refresh();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function toggleSlide(key: string) {
    const next = new Set(hiddenKeys);
    if (next.has(key)) next.delete(key); else next.add(key);
    if (await save({ hiddenSlides: [...next] })) setHiddenKeys(next);
  }

  return (
    <section aria-label="Admin: Ausgabe verwalten" className="space-y-5 rounded-card border border-amber-500/30 bg-amber-500/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-fg">Admin: Ausgabe verwalten</h2>
        <button type="button" disabled={saving}
          onClick={async () => { if (await save({ hidden: !issueHidden })) setIssueHidden(!issueHidden); }}
          className="rounded-control border border-line px-3 py-1.5 text-sm font-semibold text-fg hover:bg-surface-2 disabled:opacity-50">
          {issueHidden ? "Ausgabe wieder veröffentlichen" : "Ausgabe zurückziehen"}
        </button>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted">Folien</h3>
        <ul className="divide-y divide-line rounded-control border border-line">
          {slides.map(s => {
            const off = hiddenKeys.has(s.key);
            return (
              <li key={s.key} className="flex items-center gap-3 px-3 py-2">
                <div className={`min-w-0 flex-1 ${off ? "opacity-50" : ""}`}>
                  <p className="text-[0.6875rem] font-bold uppercase tracking-wide text-muted">{s.kicker}</p>
                  <p className="truncate text-sm text-fg">{s.title}</p>
                </div>
                {locked.has(s.key) ? (
                  <span className="text-xs text-subtle">fest</span>
                ) : (
                  <button type="button" disabled={saving} onClick={() => toggleSlide(s.key)} aria-pressed={!off}
                    aria-label={off ? `Folie „${s.title}“ einblenden` : `Folie „${s.title}“ ausblenden`}
                    className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-50">
                    {off ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted">Video exportieren</h3>
        <NewsVideoExport slug={slug} slideCount={publicSlides} />
      </div>
    </section>
  );
}
