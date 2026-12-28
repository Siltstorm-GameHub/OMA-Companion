"use client";

// Kopf der Spieleseite: Spielbild über die ganze Fläche, darauf Name und Eckdaten. Ist er aus dem Bild gescrollt,
// bleibt (bis xl) eine schmale Leiste mit Name und „Planen“ oben stehen.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import GameCover from "@/components/GameCover";
import { Poster } from "@/components/games/SwipeCard";
import { posterUrl } from "@/lib/games/poster-url";
import { shareText } from "@/components/games/share-text";
import { returnToList } from "@/lib/games/list-return";
import { ArrowLeft, CalendarPlus, Pencil, Send } from "@/components/icons";

const round = "grid size-11 place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:bg-black/80";

/** Breites Bild ab sm: das große Bibliotheksbild von Steam (ohne Schriftzug), sonst das normale Titelbild */
function WideArt({ name, coverUrl, steamAppId }: { name: string; coverUrl: string | null; steamAppId: number | null }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="absolute inset-0 max-sm:hidden" aria-hidden>
      {!loaded && <GameCover game={name} coverUrl={coverUrl} className="h-full w-full" rounded="rounded-none" fallbackVariant="plain" />}
      {steamAppId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_hero.jpg`} alt="" loading="lazy" onLoad={() => setLoaded(true)}
          ref={el => { if (el?.complete && el.naturalWidth > 0) setLoaded(true); }}
          className={`absolute inset-0 h-full w-full object-cover ${loaded ? "" : "opacity-0"}`} />
      )}
    </div>
  );
}

export default function GameHero({ slug, name, coverUrl, steamAppId, planUrl, editUrl, facts, children }: {
  slug: string; name: string; coverUrl: string | null; steamAppId: number | null;
  /** null = nicht planbar (Gast oder noch nicht freigeschaltet) */
  planUrl: string | null;
  /** Nur fürs Team */
  editUrl: string | null;
  facts: ReactNode;
  /** Preis und Abos */
  children?: ReactNode;
}) {
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setGone(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-120px 0px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return (
    <>
      {gone && (
        // Ohne eigene Höhe, damit beim Einblenden nichts springt
        <div className="sticky top-[calc(env(safe-area-inset-top)+4rem)] z-30 order-1 -mb-3.5 h-0 lg:top-20 xl:hidden"><div className="flex items-center gap-2.5 rounded-card border border-line-strong bg-surface p-2 shadow-pop animate-fade-in">
          <GameCover game={name} coverUrl={coverUrl} className="h-9 w-14" fallbackVariant="plain" />
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="min-h-10 min-w-0 flex-1 truncate text-left text-sm font-extrabold text-fg">{name}</button>
          {planUrl && <Link href={planUrl} aria-label={`Runde ${name} planen`} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-control bg-primary px-3 text-xs font-extrabold text-primary-ink hover:bg-primary-hover"><CalendarPlus className="size-4" /> Planen</Link>}
        </div></div>
      )}
      <header ref={ref} className="relative order-1 isolate flex min-h-72 flex-col justify-end overflow-hidden max-sm:-mx-5 sm:min-h-80 sm:rounded-3xl short:min-h-60">
        <div className="absolute inset-0 -z-10 sm:hidden"><Poster name={name} coverUrl={coverUrl} portrait={posterUrl({ coverUrl, steamAppId })} className="top-0" /></div>
        <div className="absolute inset-0 -z-10"><WideArt name={name} coverUrl={coverUrl} steamAppId={steamAppId} /></div>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(0_0_0/.35),transparent_25%,color-mix(in_srgb,var(--color-canvas)_88%,transparent)_70%,var(--color-canvas))]" />
        <div className="absolute inset-x-5 top-3 flex gap-2 sm:inset-x-4 sm:top-4">
          <Link href="/spiele" aria-label="Zurück zu GameSwipe" className={round}
            onClick={e => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              const list = returnToList(slug);
              if (list) { e.preventDefault(); router.push(list, { scroll: false }); }
            }}><ArrowLeft className="size-5" /></Link>
          <span className="flex-1" />
          {editUrl && <Link href={editUrl} aria-label="Spiel bearbeiten" className={round}><Pencil className="size-4.5" /></Link>}
          <button type="button" aria-label="Spiel teilen" className={round}
            onClick={() => shareText(`${name} bei OMA – seid ihr am Start?`, `${window.location.origin}/spiele/${slug}`, "Link zum Spiel kopiert")}><Send className="size-4.5" /></button>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5 pb-1 pt-32 sm:pb-5 short:pt-20">
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-balance text-white sm:text-5xl">{name}</h1>
            <div className="mt-1.5 text-sm font-semibold text-white/90">{facts}</div>
          </div>
          {children}
        </div>
      </header>
    </>
  );
}
