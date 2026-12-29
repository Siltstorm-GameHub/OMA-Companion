"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Copy, Download } from "@/components/icons";
import NewsVideoExport from "@/components/news/NewsVideoExport";
import type { NewsFormat, NewsSlide } from "@/lib/news/types";
import { buildCaptions } from "@/lib/stories/story-slides";

const IMAGE_FORMATS: { key: NewsFormat; label: string; name: string }[] = [
  { key: "post", label: "Beitrag 4:5 (Instagram)", name: "beitrag" },
  { key: "portrait", label: "Story 9:16", name: "story" },
  { key: "landscape", label: "Querformat 16:9", name: "querformat" },
];

/** Export einer OMA Story: Einzelbilder je Format, Videos und Begleittexte zum Kopieren. */
export default function StoryExport({ slug, slides, blocked }: {
  slug: string;
  /** Gespeicherte Fassung */
  slides: NewsSlide[];
  /** Es gibt ungespeicherte Änderungen */
  blocked: boolean;
}) {
  const [busy, setBusy] = useState<{ format: NewsFormat; done: number } | null>(null);
  const captions = buildCaptions(slides);
  const url = (i: number, f: NewsFormat) => `/api/stories/${slug}/slide?k=${encodeURIComponent(slides[i].key)}&pos=${i}&of=${slides.length}&format=${f}&preview=1`;

  async function downloadImages(format: NewsFormat, name: string) {
    if (busy) return;
    setBusy({ format, done: 0 });
    try {
      for (let i = 0; i < slides.length; i++) {
        const res = await fetch(url(i, format));
        if (!res.ok) throw new Error(`Folie ${i + 1} ließ sich nicht erzeugen`);
        const href = URL.createObjectURL(await res.blob());
        const a = document.createElement("a");
        a.href = href;
        a.download = `oma-${slug}-${name}-${String(i + 1).padStart(2, "0")}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 30_000);
        setBusy({ format, done: i + 1 });
      }
      toast.success(`${slides.length} Bilder heruntergeladen`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Herunterladen fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast.success("Text kopiert"); }
    catch { toast.error("Kopieren hat nicht geklappt. Markiere den Text und kopiere ihn von Hand."); }
  }

  const texts = [
    { label: "Instagram", text: captions.instagram },
    { label: "TikTok", text: captions.tiktok },
    { label: "YouTube: Titel", text: captions.youtubeTitle },
    { label: "YouTube: Beschreibung", text: captions.youtubeText },
  ];

  if (blocked) {
    return <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">Speichere zuerst deine Änderungen. Danach kannst du Bilder, Videos und Texte exportieren.</p>;
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="export-bilder" className="space-y-2">
        <h2 id="export-bilder" className="text-lg font-bold text-fg">Bilder</h2>
        <p className="text-sm text-muted">{slides.length} Folien als einzelne Dateien. Fragt der Browser, ob mehrere Downloads erlaubt sind, bestätige das.</p>
        <div className="flex flex-wrap gap-2">
          {IMAGE_FORMATS.map(f => (
            <Button key={f.key} variant="secondary" icon={<Download className="size-4" />} loading={busy?.format === f.key} disabled={!!busy} onClick={() => downloadImages(f.key, f.name)}>
              {busy?.format === f.key ? `${busy.done} von ${slides.length}` : f.label}
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="export-video" className="space-y-2">
        <h2 id="export-video" className="text-lg font-bold text-fg">Video</h2>
        <NewsVideoExport slug={slug} slideCount={slides.length} slideUrl={url} fileBase={`oma-${slug}`} note="Hochformat für Reels, TikTok und Shorts, Querformat für YouTube." />
      </section>

      <section aria-labelledby="export-texte" className="space-y-3">
        <h2 id="export-texte" className="text-lg font-bold text-fg">Begleittexte</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {texts.map(t => (
            <div key={t.label} className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-fg">{t.label}</h3>
                <Button variant="ghost" size="sm" icon={<Copy className="size-4" />} onClick={() => copy(t.text)} aria-label={`${t.label} kopieren`}>Kopieren</Button>
              </div>
              <p className="whitespace-pre-line break-words text-sm text-muted">{t.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
