"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import GameCover from "@/components/GameCover";
import { PersonAvatar } from "@/components/games/SwipeCard";
import { Check, Heart, Plus, X } from "@/components/icons";
import type { GameListItem } from "@/lib/games/filter";
import { formatPlayers, formatPrice, modeLabels, subscriptionBadges } from "@/lib/games/options";
import { posterUrl } from "@/lib/games/poster-url";
import { SWIPE_LABELS, type SwipeStatus } from "@/lib/games/swipe";

export interface Face { name: string; image: string | null }

const CHOICE = {
  in: { icon: Check, on: "border-success bg-success text-canvas", row: "border-success/60", color: "text-success" },
  wish: { icon: Heart, on: "border-rose-400 bg-rose-400 text-canvas", row: "border-rose-400/60", color: "text-rose-400" },
  out: { icon: X, on: "border-fg bg-fg text-canvas", row: "border-line-strong", color: "text-fg/80" },
} as const;

/** Spielbild über die ganze Karte: Titelbild, darüber (falls vorhanden) das Hochformat. Lädt erst in der Nähe des Bildschirms. */
export function CardArt({ game }: { game: Pick<GameListItem, "name" | "coverUrl" | "steamAppId"> }) {
  const [loaded, setLoaded] = useState(false);
  const portrait = posterUrl(game);
  return (
    <span className="absolute inset-0 -z-10 bg-surface-2" aria-hidden>
      {!loaded && <GameCover game={game.name} coverUrl={game.coverUrl} className="h-3/4 w-full" rounded="rounded-none" fallbackVariant="plain" />}
      {portrait && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portrait} alt="" loading="lazy" onLoad={() => setLoaded(true)} ref={el => { if (el?.complete && el.naturalWidth > 0) setLoaded(true); }}
          className={`absolute inset-0 h-full w-full object-cover object-top ${loaded ? "" : "opacity-0"}`} />
      )}
      <span className="absolute inset-0 bg-[linear-gradient(rgb(0_0_0/.25),transparent_30%,rgb(8_8_15/.88)_66%,rgb(8_8_15/.97))]" />
    </span>
  );
}

/** „Koop, 1–8 Spieler“, wer am Start ist und was es kostet */
export function CardFacts({ game, faces }: { game: GameListItem; faces: Face[] }) {
  const facts = [modeLabels(game).join(", "), formatPlayers(game.minPlayers, game.maxPlayers)].filter(Boolean).join(", ");
  const price = game.isFree ? "Kostenlos" : formatPrice(game.priceCents);
  return (
    <>
      {facts && <span className="line-clamp-2 text-xs leading-snug text-white/80">{facts}</span>}
      {game.inCount > 0 && (
        <span className="flex items-center gap-1.5 text-xs font-bold text-white">
          {faces.length > 0 && <span className="flex shrink-0 -space-x-1.5" aria-hidden>{faces.map((p, i) => <PersonAvatar key={i} name={p.name} image={p.image} className={`size-6 text-[10px] ring-2 ring-[#08080f] ${i === 2 ? "max-[379px]:hidden" : ""}`} />)}</span>}
          <span className="whitespace-nowrap">{game.inCount} am Start</span>
        </span>
      )}
      {price && (
        <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums text-white">
          {!game.isFree && game.discountPercent > 0 && <span className="rounded-full bg-rose-400 px-2 py-0.5 font-extrabold text-canvas">−{game.discountPercent} %</span>}
          {price}
        </span>
      )}
    </>
  );
}

/** Karte in „Alle Spiele“: Bild füllt die Karte, oben rechts die eigene Wahl */
export default function GameCard({ game, faces, onOpen, choosing, onChoosing, onChoose }: {
  game: GameListItem; faces: Face[]; onOpen: () => void;
  /** Auswahl auf dieser Karte offen */
  choosing: boolean; onChoosing: (open: boolean) => void;
  onChoose: (status: SwipeStatus | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!choosing) return;
    box.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const button = toggle.current;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { onChoosing(false); button?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!box.current?.parentElement?.contains(e.target as Node)) onChoosing(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [choosing, onChoosing]);

  const mine = game.myStatus ? CHOICE[game.myStatus] : null;
  const Icon = choosing ? X : mine?.icon ?? Plus;
  const badge = subscriptionBadges(game.subscriptions)[0];
  return (
    <article className="relative isolate aspect-[3/4] min-h-56 w-full overflow-hidden rounded-2xl border border-line-strong shadow-card transition-colors focus-within:border-rose-400/60 hover:border-rose-400/60">
      <Link href={`/spiele/${game.slug}`} className="absolute inset-0 flex flex-col justify-end gap-1.5 p-2.5 sm:p-3" inert={choosing} onClick={onOpen}>
        <CardArt game={game} />
        <span className="line-clamp-2 font-display text-base font-extrabold leading-tight text-white">{game.name}</span>
        <CardFacts game={game} faces={faces} />
      </Link>
      {badge && <span className="pointer-events-none absolute left-2 top-2 max-w-[calc(100%-4rem)] truncate rounded-full border border-lime-400/40 bg-black/70 px-2 py-0.5 text-xs font-bold text-lime-200">{badge}</span>}
      {choosing && (
        <div ref={box} role="group" aria-label={`Deine Wahl zu ${game.name}`} className="absolute inset-0 grid content-end gap-1.5 bg-surface p-2 animate-fade-in">
          <p className="mr-11 line-clamp-1 self-center text-sm font-bold text-fg">{game.name}</p>
          {(["in", "wish", "out"] as const).map(s => {
            const { icon: I, on, row, color } = CHOICE[s];
            const active = game.myStatus === s;
            return (
              <button key={s} type="button" aria-pressed={active} onClick={() => onChoose(active ? null : s)}
                className={`flex min-h-11 items-center gap-2 rounded-xl border-2 px-2.5 text-left text-xs font-extrabold leading-tight sm:text-sm ${active ? on : `${row} text-fg hover:bg-line`}`}>
                <I className={`size-4.5 shrink-0 ${active ? "" : color}`} /> {SWIPE_LABELS[s]}
              </button>
            );
          })}
        </div>
      )}
      <button ref={toggle} type="button" onClick={() => onChoosing(!choosing)} aria-expanded={choosing}
        aria-label={choosing ? "Auswahl schließen" : `Deine Wahl zu ${game.name}: ${game.myStatus ? SWIPE_LABELS[game.myStatus] : "noch offen"}`}
        className="absolute right-0 top-0 grid size-13 place-items-center">
        <span className={`grid size-9 place-items-center rounded-full border-2 transition ${mine && !choosing ? mine.on : "border-white/35 bg-black/70 text-white hover:border-white/70"}`}><Icon className="size-4.5" /></span>
      </button>
    </article>
  );
}
