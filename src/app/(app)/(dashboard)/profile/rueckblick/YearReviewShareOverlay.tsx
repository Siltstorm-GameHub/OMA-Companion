"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import GiftIcon from "@/components/GiftIcon";
import ShareCardButton from "@/components/share/ShareCardButton";

/**
 * Erster Besuch eines Jahresrückblicks: kurzes Overlay mit den drei Kernzahlen, "Story ansehen"
 * (profile/rueckblick/story) als Hauptknopf und "Mein Jahr teilen". Ob es der erste Besuch ist, entscheidet der Server (User.yearReviewSeenYear,
 * lib/year-review-prompt.ts) — das Overlay erscheint also je Jahr nur einmal, auf allen Geräten.
 */
export default function YearReviewShareOverlay({ userId, year, events, wins, wanderpokale }: {
  userId: string; year: number; events: number; wins: number; wanderpokale: number;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, []);

  const stats: [number, string][] = [
    [events, events === 1 ? "Event" : "Events"],
    [wins, wins === 1 ? "Sieg" : "Siege"],
    [wanderpokale, wanderpokale === 1 ? "Wanderpokal" : "Wanderpokale"],
  ];

  return (
    <Modal open={open} onClose={() => setOpen(false)} size="sm"
      panelClassName="relative overflow-hidden rounded-3xl border border-violet-400/40 bg-gradient-to-b from-violet-500/20 via-surface to-surface shadow-2xl">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="wp-moment-pop grid size-16 place-items-center rounded-2xl border border-violet-400/30 bg-violet-500/15">
          <GiftIcon size={32} />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">Dein Jahresrückblick ist da</p>
          <h2 className="text-2xl font-extrabold text-fg">Dein Jahr {year} bei OMA</h2>
        </div>
        <div className="grid w-full grid-cols-3 gap-2">
          {stats.map(([n, label]) => (
            <div key={label} className="rounded-xl border border-line bg-surface-2 px-2 py-3">
              <p className="text-2xl font-extrabold text-fg tabular-nums">{n}</p>
              <p className="text-xs text-muted">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">Schau dir dein Jahr als Story an – Folie für Folie – und teile danach deine Karte bei Instagram, WhatsApp oder im Discord.</p>
        <div className="flex w-full flex-col gap-2">
          <Link href={`/profile/rueckblick/story?year=${year}`}
            className="w-full rounded-control bg-violet-500 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-violet-400">
            ▶ Story ansehen
          </Link>
          <ShareCardButton kind="year" id={userId} params={{ y: String(year) }} variant="secondary" className="w-full justify-center"
            label="Mein Jahr teilen" text={`Mein Jahr ${year} in der OMA-Community:`} />
          <button type="button" onClick={() => setOpen(false)} autoFocus
            className="rounded-control px-3 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg">
            Erst mal ansehen
          </button>
        </div>
      </div>
    </Modal>
  );
}
