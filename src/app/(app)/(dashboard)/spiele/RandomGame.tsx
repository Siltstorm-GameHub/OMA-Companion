"use client";

import Link from "next/link";
import { useState } from "react";
import { CardArt, CardFacts, type Face } from "@/components/games/GameCard";
import { BottomSheet, SheetHeader } from "@/components/games/swipe-ui";
import { Dices } from "@/components/icons";
import type { GameListItem } from "@/lib/games/filter";

/** Ein zufälliges Spiel aus den Treffern vorschlagen, „Nochmal“ nimmt immer ein anderes */
export default function RandomGame({ games, faces, onOpen, onClose }: { games: GameListItem[]; faces: Record<string, Face[]>; onOpen: (slug: string) => void; onClose: () => void }) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * games.length));
  const game = games[Math.min(index, games.length - 1)];
  return (
    <BottomSheet label="Zufälliges Spiel" onClose={onClose}>
      <SheetHeader title={<h2 className="font-display text-xl font-extrabold text-fg">Wie wär’s damit?</h2>} onClose={onClose} />
      <div key={game.id} aria-live="polite" className="relative isolate flex h-64 flex-col justify-end gap-1.5 overflow-hidden rounded-2xl border border-line-strong p-4 animate-fade-in short:h-40">
        <CardArt game={game} />
        <span className="font-display text-2xl font-extrabold leading-tight text-white">{game.name}</span>
        <CardFacts game={game} faces={faces[game.id] ?? []} />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={games.length < 2} onClick={() => setIndex(i => (i + 1 + Math.floor(Math.random() * (games.length - 1))) % games.length)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-control border border-line-strong bg-surface-3 text-sm font-extrabold text-fg hover:border-rose-400/60 disabled:opacity-40"><Dices className="size-4.5" /> Nochmal</button>
        <Link href={`/spiele/${game.slug}`} onClick={() => onOpen(game.slug)} className="flex min-h-12 items-center justify-center rounded-control bg-rose-400 text-sm font-extrabold text-canvas hover:bg-rose-300">Ansehen</Link>
      </div>
      <p className="text-center text-xs text-muted">{games.length === 1 ? "Das ist dein einziger Treffer." : `Zufällig aus deinen ${games.length} Treffern`}</p>
    </BottomSheet>
  );
}
