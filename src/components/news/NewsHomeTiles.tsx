"use client";
/* eslint-disable @next/next/no-img-element -- Spiel-Cover von außen */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CoinIcon from "@/components/CoinIcon";
import { History, Play, X } from "@/components/icons";
import type { HomeNewsTiles } from "@/lib/news/home";
import { NEWS_WATCH_COINS } from "@/lib/news/types";

/** Gleicher Name wie WEEK_STORY_HIDE_COOKIE in lib/news/weekly-data.ts (Server). */
const WEEK_HIDE_COOKIE = "home_recap_hidden";

/**
 * Übersicht: „OMA Rewind“ (Monat) und „Dein Replay“ (Woche) als Story-Kacheln. Der farbige Ring
 * (wie bei Instagram) steht, bis die Story geöffnet wurde. "Du bist diesmal dabei!" zeigt, dass man
 * selbst in der Ausgabe vorkommt — der stärkste Grund, reinzuschauen.
 */
export default function NewsHomeTiles({ tiles, loggedIn }: { tiles: HomeNewsTiles; loggedIn: boolean }) {
  const router = useRouter();
  const [weekHidden, setWeekHidden] = useState(false);
  const { monthly } = tiles;
  const week = weekHidden ? null : tiles.week;
  if (!monthly && !week) return null;

  function hideWeek() {
    if (!tiles.week) return;
    setWeekHidden(true);
    document.cookie = `${WEEK_HIDE_COOKIE}=${tiles.week.weekKey}; path=/; max-age=${14 * 86_400}; samesite=lax`;
    router.refresh();
  }

  return (
    <section aria-label="OMA Rewind und Dein Replay" className={`grid gap-3 ${monthly && week ? "sm:grid-cols-2" : ""}`}>
      {monthly && (
        <Link href={`/rewind/${monthly.slug}/story`}
          className={`group relative flex min-h-[7.5rem] overflow-hidden rounded-card p-[2px] ${monthly.opened ? "bg-line" : "bg-gradient-to-br from-orange-400 via-pink-400 to-primary"}`}>
          <div className="relative flex w-full items-center gap-4 overflow-hidden rounded-[calc(var(--radius-card,1rem)-2px)] bg-[#0a0c14] p-4">
            {monthly.cover && <img src={monthly.cover} alt="" className="absolute inset-0 size-full object-cover opacity-25 transition-opacity group-hover:opacity-35" />}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a0c14] via-[#0a0c14]/85 to-transparent" />
            <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-orange-400 text-[#1a0f05]"><History className="size-5" /></span>
            <div className="relative min-w-0">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-orange-300">
                OMA Rewind #{monthly.number} · {monthly.label}
                {!monthly.opened && <span className="rounded-full bg-pink-500 px-1.5 py-px text-[0.625rem] font-extrabold tracking-normal text-white">NEU</span>}
              </p>
              <p className="mt-1 text-base font-extrabold leading-snug text-white">
                {monthly.featured ? "Du bist diesmal dabei! 🎉" : "Das war der Monat – jetzt ansehen"}
              </p>
              {loggedIn && !monthly.rewarded && (
                <p className="mt-1 flex items-center gap-1 text-xs text-white/70">
                  <CoinIcon size={13} /> +{NEWS_WATCH_COINS} Münzen fürs Ansehen bis zum Ende
                </p>
              )}
            </div>
          </div>
        </Link>
      )}

      {week && (
        <div className={`relative flex min-h-[7.5rem] overflow-hidden rounded-card p-[2px] ${week.seen ? "bg-line" : "bg-gradient-to-br from-orange-400 to-amber-200"}`}>
          <Link href="/replay" className="flex w-full items-center gap-4 rounded-[calc(var(--radius-card,1rem)-2px)] bg-surface p-4 pr-12 card-hover">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-orange-400 text-[#1a0f05]"><Play className="size-5" /></span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-orange-300">Dein Replay · KW {week.week}</p>
              <p className="mt-1 text-base font-extrabold text-fg">Deine Woche als Story · {week.label}</p>
              <p className="mt-1 text-xs text-muted">
                {[week.events > 0 && `${week.events} ${week.events === 1 ? "Event" : "Events"}`, week.coins > 0 && `${week.coins.toLocaleString("de-DE")} Münzen`, week.rankPoints > 0 && `${week.rankPoints} Rang-Punkte`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </Link>
          <button type="button" onClick={hideWeek} aria-label="Dein Replay ausblenden"
            className="absolute right-2 top-2 grid size-10 place-items-center rounded-control text-muted hover:text-fg"><X className="size-4" /></button>
        </div>
      )}
    </section>
  );
}
