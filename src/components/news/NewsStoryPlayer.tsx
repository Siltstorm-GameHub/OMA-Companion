"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Volume2, X } from "@/components/icons";
import ShareCardButton from "@/components/share/ShareCardButton";
import { TRACKS } from "@/lib/music/tracks";
import { useLoopMusic } from "@/lib/music/useLoopMusic";
import type { NewsFormat, NewsSlide } from "@/lib/news/types";
import ScaledSlide from "./ScaledSlide";
import NewsVideoShare from "./NewsVideoShare";

/**
 * Teilen aus der Story (OMA Rewind und Dein Replay):
 *  - oben: die gerade gezeigte Folie als Bild
 *  - letzte Folie: alle Folien als Bilderserie (Karussell) und das Ganze als Video
 */
export interface StoryShare {
  kind: "rewind" | "replay";
  /** Ausgabe ("2026-11") bzw. Woche ("2026-12-07") */
  id: string;
  /** Text, der beim Teilen mitgeht (WhatsApp, Discord …) */
  text: string;
  /** Erste Seite des Karussells ist eine Zusammenfassung (Replay: „Meine Woche“) statt der ersten Folie */
  summaryLabel?: string;
  /** Dateiname des Videos ohne Endung */
  videoName: string;
}

/** Instagram nimmt höchstens 10 Bilder je Beitrag. */
const MAX_PAGES = 10;

/** Kurzer Name einer Folie für die Seitenauswahl im Teilen-Fenster */
function pageLabel(s: NewsSlide): string {
  if (s.kind === "cover") return "Cover";
  const k = s.kicker.split("·").pop()!.trim().toLowerCase();
  const t = k.charAt(0).toUpperCase() + k.slice(1);
  return t.length > 16 ? t.slice(0, 15) + "…" : t;
}

/** Bild-URL einer Folie (öffentliche Fassung bzw. eigene Woche) — Grundlage des Videos */
function slideImageUrl(share: StoryShare, key: string, format: NewsFormat, pos: number, of: number): string {
  const base = share.kind === "rewind" ? `/api/news/${share.id}/slide` : "/api/news/replay/slide";
  return `${base}?k=${encodeURIComponent(key)}&format=${format}&pos=${pos}&of=${of}`;
}

/** Anzeigedauer je Folie; Folien mit Listen etwas länger. Die letzte bleibt stehen. */
const SLIDE_MS = 7000;
const LIST_SLIDE_MS = 9000;
const noSubscribe = () => () => {};
/** Musik der Story: leise im Hintergrund, die Wahl am Kopfhörer-Knopf bleibt im Browser gespeichert */
const MUSIC_VOLUME = 0.5;
const MUSIC_KEY = "oma-story-musik";
const musicWanted = () => { try { return localStorage.getItem(MUSIC_KEY) !== "aus"; } catch { return true; } };
/** Kürzer gedrückt = Tippen (vor/zurück), länger = Halten (Pause). */
const TAP_MS = 250;

/**
 * Story-Player von „OMA Rewind“ (Monat) und „Dein Replay“ (Woche): bildschirmfüllende Folien wie
 * bei Instagram. Tippen rechts = weiter, links = zurück, gedrückt halten = Pause, Wischen nach unten
 * oder Esc = schließen, Pfeiltasten/Leertaste am PC. Die Folien selbst: components/news/NewsSlideCanvas.
 *
 * Wer bis zur letzten Folie kommt, löst `completeUrl` aus (Monatsausgabe: einmal 10 Münzen).
 */
export default function NewsStoryPlayer({
  slides, title, backHref, completeUrl, seenCookie, articleHref, share, music = false,
}: {
  slides: NewsSlide[];
  title: string;
  backHref: string;
  /** POST beim Erreichen der letzten Folie (Belohnung). */
  completeUrl?: string;
  /** Cookie, das beim Öffnen gesetzt wird ("schon angesehen"), z. B. für die Wochen-Story. */
  seenCookie?: { name: string; value: string };
  /** "Als Artikel lesen" */
  articleHref?: string;
  /** Teilen-Knopf oben und auf der letzten Folie */
  share?: StoryShare;
  /** „OMA Chill“ im Hintergrund, mit Knopf zum Stummschalten */
  music?: boolean;
}) {
  const router = useRouter();
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [musicChoice, setMusicChoice] = useState<boolean | null>(null);
  const musicOn = music && mounted && (musicChoice ?? musicWanted());
  useLoopMusic(TRACKS.chill, musicOn && !sharing, MUSIC_VOLUME, true);
  const toggleMusic = () => {
    setMusicChoice(!musicOn);
    try { localStorage.setItem(MUSIC_KEY, musicOn ? "aus" : "an"); } catch { /* privates Fenster */ }
  };
  const elapsed = useRef(0);
  const pressStart = useRef(0);
  const pressY = useRef(0);
  const completed = useRef(false);
  const slide = slides[index];
  const last = index === slides.length - 1;
  const paused = held || last || sharing;
  const duration = (slide.items?.length ?? 0) > 1 || (slide.stats?.length ?? 0) > 2 ? LIST_SLIDE_MS : SLIDE_MS;

  const go = useCallback((n: number) => {
    elapsed.current = 0;
    setProgress(0);
    setIndex(Math.max(0, Math.min(slides.length - 1, n)));
  }, [slides.length]);

  const close = useCallback(() => router.push(backHref), [router, backHref]);

  useEffect(() => {
    if (!seenCookie) return;
    document.cookie = `${seenCookie.name}=${seenCookie.value}; path=/; max-age=${14 * 86_400}; samesite=lax`;
  }, [seenCookie]);

  // Letzte Folie erreicht → einmal melden
  useEffect(() => {
    if (!last || !completeUrl || completed.current) return;
    completed.current = true;
    fetch(completeUrl, { method: "POST" })
      .then(r => (r.ok ? r.json() : null))
      .then((res: { rewarded?: boolean; coins?: number } | null) => {
        if (res?.rewarded) toast.success(`+${res.coins ?? 10} Münzen fürs Ansehen von OMA Rewind!`);
      })
      .catch(() => null);
  }, [last, completeUrl]);

  // Zeitleiste
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (t: number) => {
      elapsed.current += t - prev;
      prev = t;
      if (elapsed.current >= duration) { go(index + 1); return; }
      setProgress(elapsed.current / duration);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, index, go, duration]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sharing) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(index + 1); }
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [index, go, close, sharing]);

  const onPointerDown = (e: React.PointerEvent) => { pressStart.current = Date.now(); pressY.current = e.clientY; setHeld(true); };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setHeld(false);
    if (e.clientY - pressY.current > 120) { close(); return; } // nach unten gewischt
    if (Date.now() - pressStart.current > TAP_MS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width / 3 ? index - 1 : index + 1);
  };
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation() };
  const external = slide.cta && /^https?:\/\//.test(slide.cta.href);
  const shareButton = () => share && (
    <ShareCardButton
      kind={share.kind} id={share.id} params={{ s: slide.key }} text={share.text}
      label="Diese Folie teilen" iconOnly variant="ghost" size="sm"
      className="text-white/80 hover:text-white" onOpenChange={setSharing}
    />
  );
  // Karussell: Replay beginnt mit der Zusammenfassung, Rewind mit dem Cover
  const pages = share
    ? share.summaryLabel
      ? [{ label: share.summaryLabel, params: {} as Record<string, string> }, ...slides.map(s => ({ label: pageLabel(s), params: { s: s.key } }))]
      : slides.map(s => ({ label: pageLabel(s), params: { s: s.key } }))
    : [];
  const shareAll = () => share && pages.length > 0 && (
    <ShareCardButton
      kind={share.kind} id={share.id} params={pages[0].params} firstPageLabel={pages[0].label}
      extraPages={pages.slice(1, MAX_PAGES)} text={share.text}
      label={pages.length > 1 ? "Alle Folien teilen" : "Teilen"} variant="secondary" size="md" className="flex-1" onOpenChange={setSharing}
    />
  );
  const shareVideo = () => share && (
    <NewsVideoShare
      kind={share.kind} id={share.id} text={share.text} fileName={share.videoName} className="flex-1" onOpenChange={setSharing}
      slideUrls={f => slides.map((s, i) => slideImageUrl(share, s.key, f, i, slides.length))}
    />
  );

  const view = (
    <div className="fixed inset-0 z-40 flex justify-center bg-black" role="dialog" aria-modal="true" aria-label={title}>
      <div className="relative flex h-full w-full max-w-md select-none flex-col overflow-hidden bg-[#06080f]"
        onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => setHeld(false)}>
        <div className="flex gap-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${i < index ? 100 : i === index ? (last ? 100 : progress * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between px-4 pt-2">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/70">{title}</p>
          <div className="flex items-center gap-1" {...stop}>
            {music && (
              <button type="button" onClick={toggleMusic} aria-pressed={musicOn} aria-label={musicOn ? "Musik ausschalten" : "Musik einschalten"}
                className="relative grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
                <Volume2 className={`size-5 ${musicOn ? "" : "opacity-50"}`} />
                {!musicOn && <span aria-hidden className="absolute h-0.5 w-7 -rotate-45 rounded-full bg-current" />}
              </button>
            )}
            {shareButton()}
            <button type="button" onClick={close} aria-label="Story schließen"
              className="grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1" aria-live="polite">
          <ScaledSlide slide={slide} format="portrait" className="absolute inset-0" fill />
          <p className="sr-only">{[slide.kicker, slide.title, slide.text].filter(Boolean).join(". ")}</p>
        </div>

        <div className="flex flex-col gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2" {...stop}>
          {slide.cta && (external ? (
            <a href={slide.cta.href} target="_blank" rel="noopener noreferrer"
              className="rounded-control bg-primary px-4 py-3 text-center text-sm font-bold text-primary-ink hover:bg-primary-hover">{slide.cta.label}</a>
          ) : (
            <Link href={slide.cta.href} className="rounded-control bg-primary px-4 py-3 text-center text-sm font-bold text-primary-ink hover:bg-primary-hover">
              {slide.cta.label}
            </Link>
          ))}
          {last ? (
            <div className="flex flex-wrap gap-2">
              {share && <div className="flex w-full gap-2">{shareAll()}{shareVideo()}</div>}
              <button type="button" onClick={() => go(0)} className="flex-1 rounded-control border border-white/15 px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                Nochmal ansehen
              </button>
              {articleHref && (
                <Link href={articleHref} className="flex-1 rounded-control border border-white/15 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-white/10">
                  Als Artikel lesen
                </Link>
              )}
            </div>
          ) : (
            <p className="text-center text-xs text-white/50">Tippen zum Weiterblättern · Halten pausiert</p>
          )}
        </div>
      </div>
    </div>
  );
  // An <body>, weil <main> eine eigene Ebene unter der Kopfzeile hat; z-40 bleibt unter den Teilen-Fenstern (z-50)
  return mounted ? createPortal(view, document.body) : view;
}
