"use client";
/* eslint-disable @next/next/no-img-element -- lokal erzeugte Blob-URLs */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import NewsVideoExport from "@/components/news/NewsVideoExport";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { Copy, Download, Loader2, Send } from "@/components/icons";
import type { Caption } from "@/lib/content/plan";
import { contentApi, messageOf } from "./api";
import type { ContentFormat } from "./SeriesCanvas";

const FORMATS: { key: ContentFormat; label: string }[] = [{ key: "post", label: "Beitrag 4:5" }, { key: "portrait", label: "Story oder Reel 9:16" }];
const APPS = [{ label: "Instagram", href: "https://www.instagram.com/" }, { label: "TikTok", href: "https://www.tiktok.com/upload" }, { label: "YouTube Studio", href: "https://studio.youtube.com/" }];
type Loaded = { format: ContentFormat; items: { file: File; url: string }[] } | { format: ContentFormat; error: string };

export default function PostHandover({ id, slideCount, defaultFormat, version, poll, captions, published, publishedUrl, instagram }: {
  id: string; slideCount: number; defaultFormat: ContentFormat;
  /** Änderungszeit, damit nach einer Bearbeitung neue Bilder geladen werden */
  version: number;
  /** Serie mit Umfrage-Sticker */
  poll: boolean; captions: Caption[]; published: boolean; publishedUrl: string;
  /** Stand des automatischen Postens, null = nicht versucht */
  instagram: { state: "fertig" | "laeuft" | "fehler"; error: string | null } | null;
}) {
  const router = useRouter();
  const [format, setFormat] = useState(defaultFormat);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [link, setLink] = useState(publishedUrl);
  const [busy, setBusy] = useState(false);
  const slideUrl = (i: number, f: string) => `/api/admin/content/${id}/slide?i=${i}&format=${f}&v=${version}`;

  // Die Bilder liegen schon bereit, bevor jemand auf „Teilen“ tippt: Handys erlauben das Teilen nur direkt nach dem Tippen
  useEffect(() => {
    const stop = new AbortController();
    const urls: string[] = [];
    (async () => {
      try {
        const items: { file: File; url: string }[] = [];
        for (let i = 0; i < slideCount; i++) {
          const res = await fetch(`/api/admin/content/${id}/slide?i=${i}&format=${format}&v=${version}`, { signal: stop.signal });
          if (!res.ok) throw new Error(`Bild ${i + 1} ließ sich nicht erzeugen`);
          const file = new File([await res.blob()], `oma-${format === "post" ? "beitrag" : "story"}-${String(i + 1).padStart(2, "0")}.png`, { type: "image/png" });
          if (stop.signal.aborted) return;
          const url = URL.createObjectURL(file);
          urls.push(url);
          items.push({ file, url });
        }
        setLoaded({ format, items });
      } catch (err) { if (!stop.signal.aborted) setLoaded({ format, error: messageOf(err) }); }
    })();
    return () => { stop.abort(); urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [id, slideCount, format, version, attempt]);

  const current = loaded?.format === format ? loaded : null;
  const items = current && "items" in current ? current.items : null;
  const canShare = !!items && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: items.map(i => i.file) });

  async function share() {
    try { await navigator.share({ files: items!.map(i => i.file) }); }
    catch (err) { if (!(err instanceof DOMException && err.name === "AbortError")) toast.error("Teilen hat nicht geklappt. Speichere die Bilder stattdessen."); }
  }
  function download() {
    for (const { file, url } of items!) { const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); }
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast.success("Text kopiert"); }
    catch { toast.error("Kopieren hat nicht geklappt. Markiere den Text und kopiere ihn von Hand."); }
  }
  async function mark(body: Record<string, unknown>, done: string) {
    setBusy(true);
    try { await contentApi(`/${id}`, "PATCH", body); toast.success(done); if (body.published === false) setLink(""); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-8">
      {instagram && (
        <div role="status" className={`space-y-3 rounded-card border p-4 text-sm text-fg ${instagram.state === "fehler" ? "border-danger/40 bg-danger-soft" : "border-line bg-surface"}`}>
          <p>{instagram.state === "fertig" ? <><strong>Auf Instagram gepostet.</strong> {publishedUrl && <a href={publishedUrl} target="_blank" rel="noreferrer" className="underline">Beitrag ansehen</a>}</>
            : instagram.state === "laeuft" ? <strong>Der Beitrag geht gerade an Instagram.</strong> : <><strong>Instagram hat nicht geklappt.</strong> {instagram.error}</>}</p>
          {instagram.state === "fehler" && !published && <Button size="lg" variant="secondary" loading={busy} onClick={() => mark({ retryInstagram: true }, "Wird in den nächsten 10 Minuten noch einmal versucht")}>Noch einmal versuchen</Button>}
        </div>
      )}
      <section aria-labelledby="bilder" className="space-y-3">
        <h2 id="bilder" className="text-lg font-bold text-fg">1. Bilder</h2>
        <div role="radiogroup" aria-label="Format" className="flex w-fit gap-1 rounded-control border border-line bg-surface-2 p-1">
          {FORMATS.map(f => (
            <button key={f.key} type="button" role="radio" aria-checked={format === f.key} onClick={() => setFormat(f.key)}
              className={`min-h-11 rounded-control px-3 text-sm font-semibold ${format === f.key ? "bg-primary text-primary-ink" : "text-muted hover:text-fg"}`}>{f.label}</button>
          ))}
        </div>
        {!current && <p className="flex min-h-11 items-center gap-2 text-sm text-muted" aria-live="polite"><Loader2 className="size-4 animate-spin" /> Bilder werden erzeugt …</p>}
        {current && "error" in current && <div className="flex flex-wrap items-center gap-3 text-sm text-fg"><p>{current.error}</p><Button size="lg" variant="secondary" onClick={() => { setLoaded(null); setAttempt(a => a + 1); }}>Noch einmal</Button></div>}
        {items && (
          <>
            <ul className="flex gap-3 overflow-x-auto pb-1">
              {items.map((it, i) => <li key={it.url} className="shrink-0"><img src={it.url} alt={`Bild ${i + 1} von ${items.length}`} className="h-72 w-auto rounded-control border border-line" /></li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              {canShare && <Button size="lg" icon={<Send className="size-4" />} onClick={share}>Teilen</Button>}
              <Button size="lg" variant={canShare ? "secondary" : "primary"} icon={<Download className="size-4" />} onClick={download}>{items.length === 1 ? "Bild speichern" : "Alle Bilder speichern"}</Button>
            </div>
            <p className="text-sm text-muted">{canShare ? "Über „Teilen“ landen die Bilder direkt in der App oder in deinen Fotos. " : ""}{poll ? "Setz beim Posten den Umfrage-Sticker auf das Bild." : ""}</p>
          </>
        )}
        <details className="rounded-card border border-line bg-surface p-4">
          <summary className="cursor-pointer text-sm font-semibold text-fg">Als Video für Reels, TikTok und Shorts</summary>
          <div className="mt-3"><NewsVideoExport slug={id} slideCount={slideCount} slideUrl={slideUrl} fileBase="oma-video" formats={["portrait"]} note="Die Bilder laufen nacheinander durch." /></div>
        </details>
      </section>

      <section aria-labelledby="texte" className="space-y-3">
        <h2 id="texte" className="text-lg font-bold text-fg">2. Text</h2>
        <ul className="space-y-3">
          {captions.map(t => (
            <li key={t.key} className="space-y-2 rounded-card border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-fg">{t.label}</h3>
                <Button size="lg" variant="secondary" icon={<Copy className="size-4" />} onClick={() => copy(t.text)} aria-label={`${t.label} kopieren`}>Kopieren</Button>
              </div>
              <p className="whitespace-pre-line break-words text-sm text-muted">{t.text || "Kein Text"}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="posten" className="space-y-3">
        <h2 id="posten" className="text-lg font-bold text-fg">3. Posten</h2>
        <div className="flex flex-wrap gap-2">{APPS.map(a => <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "lg")}>{a.label} öffnen</a>)}</div>
      </section>

      <section aria-labelledby="fertig" className="space-y-3">
        <h2 id="fertig" className="text-lg font-bold text-fg">4. Abhaken</h2>
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Link zum Beitrag (wenn du magst)</span>
          <input type="url" inputMode="url" className={`${FIELD_CLASSES} min-h-11`} placeholder="https://" value={link} maxLength={500} onChange={e => setLink(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" loading={busy} onClick={() => mark(published ? { publishedUrl: link } : { published: true, publishedUrl: link }, published ? "Link gespeichert" : "Als gepostet markiert")}>{published ? "Link speichern" : "Ist gepostet"}</Button>
          {published && <Button size="lg" variant="ghost" disabled={busy} onClick={() => mark({ published: false }, "Zurückgenommen")}>Doch nicht gepostet</Button>}
        </div>
      </section>
    </div>
  );
}
