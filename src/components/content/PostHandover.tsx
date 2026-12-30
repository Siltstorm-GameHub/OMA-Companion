"use client";
/* eslint-disable @next/next/no-img-element -- lokal erzeugte Blob-URLs */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import NewsVideoExport from "@/components/news/NewsVideoExport";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { Check, Copy, Download, Loader2, Send } from "@/components/icons";
import type { Caption } from "@/lib/content/plan";
import { CHANNELS, type ChannelId } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import type { ContentFormat } from "./SeriesCanvas";

const FORMATS: { key: ContentFormat; label: string }[] = [{ key: "post", label: "Beitrag 4:5" }, { key: "portrait", label: "Story oder Reel 9:16" }];
type Loaded = { format: ContentFormat; items: { file: File; url: string }[] } | { format: ContentFormat; error: string };

export default function PostHandover({ id, slideCount, defaultFormat, version, poll, captions, channels, done, ahead, upcoming, publishedUrl, instagram }: {
  id: string; slideCount: number; defaultFormat: ContentFormat;
  /** Änderungszeit, damit nach einer Bearbeitung neue Bilder geladen werden */
  version: number;
  /** Serie mit Umfrage-Sticker */
  poll: boolean; captions: Caption[];
  /** Wo der Beitrag erscheinen soll und wo er schon steht */
  channels: ChannelId[]; done: ChannelId[];
  /** In der App des Kanals vorgeplant, noch nicht erschienen */
  ahead: boolean;
  /** Der Termin liegt noch vor uns */
  upcoming: boolean; publishedUrl: string;
  /** Stand des automatischen Postens, null = nicht versucht */
  instagram: { state: "fertig" | "laeuft" | "fehler"; error: string | null } | null;
}) {
  const router = useRouter();
  const [format, setFormat] = useState(defaultFormat);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [link, setLink] = useState(publishedUrl);
  const [busy, setBusy] = useState<string | null>(null);
  const left = CHANNELS.filter(c => channels.includes(c.id) && !done.includes(c.id));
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

  // Instagram übernimmt beim Teilen nur die Bilder, der Text liegt darum schon in der Zwischenablage
  const shareText = captions.find(t => t.channel === left[0]?.id && t.key === left[0].id)?.text ?? "";
  async function share() {
    // Nicht abwarten: Teilen geht nur direkt nach dem Tippen
    if (shareText) void navigator.clipboard?.writeText(shareText).then(() => toast.success("Text kopiert. Füge ihn beim Posten ein."), () => toast.error("Der Text ließ sich nicht kopieren. Kopiere ihn weiter unten."));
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
  async function mark(what: string, body: Record<string, unknown>, message: string) {
    setBusy(what);
    try { await contentApi(`/${id}`, "PATCH", body); toast.success(message); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(null); }
  }

  return (
    <div className="space-y-8">
      {instagram && (
        <div role="status" className={`space-y-3 rounded-card border p-4 text-sm text-fg ${instagram.state === "fehler" ? "border-danger/40 bg-danger-soft" : "border-line bg-surface"}`}>
          <p>{instagram.state === "fertig" ? <><strong>Auf Instagram gepostet.</strong> {publishedUrl && <a href={publishedUrl} target="_blank" rel="noreferrer" className="underline">Beitrag ansehen</a>}</>
            : instagram.state === "laeuft" ? <strong>Der Beitrag geht gerade an Instagram.</strong> : <><strong>Instagram hat nicht geklappt.</strong> {instagram.error}</>}</p>
          {instagram.state === "fehler" && <Button size="lg" variant="secondary" loading={busy === "retry"} disabled={!!busy} onClick={() => mark("retry", { retryInstagram: true }, "Wird in den nächsten 10 Minuten noch einmal versucht")}>Noch einmal versuchen</Button>}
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
              {canShare && <Button size="lg" icon={<Send className="size-4" />} onClick={share}>{shareText ? "Text kopieren und Bilder teilen" : "Bilder teilen"}</Button>}
              <Button size="lg" variant={canShare ? "secondary" : "primary"} icon={<Download className="size-4" />} onClick={download}>{items.length === 1 ? "Bild speichern" : "Alle Bilder speichern"}</Button>
            </div>
            <p className="text-sm text-muted">{canShare ? "Beim Teilen wählst du die App oder speicherst die Bilder in deinen Fotos. " : ""}{poll ? "Setz beim Posten den Umfrage-Sticker auf das Bild." : ""}</p>
          </>
        )}
        <details className="rounded-card border border-line bg-surface p-4">
          <summary className="cursor-pointer text-sm font-semibold text-fg">Als Video für Reels, TikTok und Shorts</summary>
          <div className="mt-3"><NewsVideoExport slug={id} slideCount={slideCount} slideUrl={slideUrl} fileBase="oma-video" formats={["portrait"]} note="Die Bilder laufen nacheinander durch." /></div>
        </details>
      </section>

      <section aria-labelledby="posten" className="space-y-3">
        <div>
          <h2 id="posten" className="text-lg font-bold text-fg">2. Posten und abhaken</h2>
          <p className="text-sm text-muted" aria-live="polite">{!left.length ? (ahead ? "Überall vorgeplant." : "Überall gepostet.") : done.length ? `Fehlt noch: ${left.map(c => c.label).join(", ")}` : "Hake jeden Kanal ab, sobald der Beitrag dort steht."}</p>
          {upcoming && left.length > 0 && <p className="mt-1 text-sm text-muted">Du kannst den Beitrag auch jetzt schon in der App des Kanals für den Termin einplanen. Tipp dann auf „Ist vorgeplant“.</p>}
        </div>
        <ul className="space-y-3">
          {CHANNELS.filter(c => channels.includes(c.id)).map(c => {
            const ready = done.includes(c.id);
            return (
              <li key={c.id} className="space-y-3 rounded-card border border-line bg-surface p-4">
                <h3 className="flex items-center gap-2 font-bold text-fg">{c.label}{ready && <span className="inline-flex items-center gap-1 text-sm font-semibold text-success"><Check className="size-4" /> {ahead ? "Vorgeplant" : "Gepostet"}</span>}</h3>
                {!ready && captions.filter(t => t.channel === c.id).map(t => (
                  <div key={t.key} className="space-y-1 rounded-control bg-surface-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-fg">{t.label}</h4>
                      <Button size="lg" variant="secondary" icon={<Copy className="size-4" />} onClick={() => copy(t.text)} aria-label={`${c.label}: ${t.label} kopieren`}>Kopieren</Button>
                    </div>
                    <p className="whitespace-pre-line break-words text-sm text-muted">{t.text || "Kein Text"}</p>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  {ready ? <Button size="lg" variant="ghost" loading={busy === c.id} disabled={!!busy} onClick={() => mark(c.id, { done: { channel: c.id, on: false } }, "Zurückgenommen")} aria-label={`Auf ${c.label} doch nicht gepostet`}>{ahead ? "Doch nicht vorgeplant" : "Doch nicht gepostet"}</Button> : (
                    <>
                      <a href={c.href} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "lg")}>{c.label} öffnen</a>
                      <Button size="lg" loading={busy === c.id} disabled={!!busy || (c.id === "instagram" && instagram?.state === "laeuft")} onClick={() => mark(c.id, { done: { channel: c.id, on: true } }, `Auf ${c.label} abgehakt`)} aria-label={`Auf ${c.label} gepostet`}>Ist gepostet</Button>
                      {upcoming && <Button size="lg" variant="secondary" disabled={!!busy || (c.id === "instagram" && instagram?.state === "laeuft")} onClick={() => mark(c.id, { done: { channel: c.id, on: true, planned: true } }, `Auf ${c.label} als vorgeplant abgehakt`)} aria-label={`Auf ${c.label} vorgeplant`}>Ist vorgeplant</Button>}
                      {channels.length > 1 && <Button size="lg" variant="ghost" disabled={!!busy} onClick={() => mark(`weg-${c.id}`, { channels: channels.filter(x => x !== c.id) }, `${c.label} ist für diesen Beitrag raus`)} aria-label={`Auf ${c.label} nicht posten`}>Hier nicht posten</Button>}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {done.length > 0 && (
        <section aria-labelledby="link" className="space-y-3">
          <h2 id="link" className="text-lg font-bold text-fg">Link zum Beitrag</h2>
          <div className="flex flex-wrap gap-2">
            <input type="url" inputMode="url" aria-labelledby="link" className={`${FIELD_CLASSES} min-h-11 min-w-0 flex-1 basis-60`} placeholder="https://" value={link} maxLength={500} onChange={e => setLink(e.target.value)} />
            <Button size="lg" variant="secondary" loading={busy === "link"} disabled={!!busy || link === publishedUrl} onClick={() => mark("link", { publishedUrl: link }, "Link gespeichert")}>Speichern</Button>
          </div>
        </section>
      )}
    </div>
  );
}
