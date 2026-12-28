"use client";
// ============================================
// OMAgeddon — Fenster des Startbildschirms: „Rangliste“, „Community-Ziel“ und die Hilfe zur Steuerung
// ============================================
// Den Inhalt von „Community-Ziel“ baut der Server (CommunityPanel.tsx). Die Adressen von früher öffnen das passende
// Fenster: /games/omageddon#omageddon-ranking, #community-ziel und #geschichten.

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Coins, Gamepad2, Monitor, Smartphone, Trophy } from "lucide-react";
import type { HeroId } from "@/lib/omageddon/data";
import type { RankingRow } from "@/lib/omageddon/ranking";
import type { EndlessStands } from "@/lib/omageddon/service";
import { seasonDaysLeft } from "@/lib/month-season";
import { BLOCKS_MONTH_PARTICIPATION_COINS, BLOCKS_MONTH_PLACES, blocksMonthPlaceReward } from "@/lib/reward-rules";
import { heroIcon } from "./sprites";
import { Button, Panel, SAFE_SIDES, SubView } from "./ui";

/** Was der Startbildschirm zusätzlich zum Spiel zeigt */
export interface HubData {
  ranking: { label: string; month: RankingRow[]; allTime: RankingRow[]; /** null: In diesem Monat gibt es schon Belohnungen, sonst ab wann */ paidFrom: string | null };
  community: ReactNode;
  /** Monatsziel in Prozent, solange es eins gibt */
  goalPercent: number | null;
}

export type HubWindow = "rangliste" | "ziel";
const HASHES: Record<string, HubWindow> = { "#omageddon-ranking": "rangliste", "#community-ziel": "ziel", "#geschichten": "ziel" };
export const windowFromHash = (hash: string): HubWindow | null => HASHES[hash] ?? null;

const fmt = (n: number) => n.toLocaleString("de-DE");
const BOX = "rounded-2xl bg-black/50";
const MEDALS = ["#fbbf24", "#cbd5e1", "#d9905a"], STEPS = ["h-19", "h-14", "h-10"];
const PLACES = 10;

function Window({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <SubView>
      <div role="dialog" aria-modal="true" aria-label={title} className="absolute inset-0 overflow-y-auto bg-[#1c0f18] bg-[radial-gradient(ellipse_at_50%_0,#ffb45a47,#0000_60%)] py-3 lg:py-6 short:py-2" style={{ ...SAFE_SIDES, paddingTop: "max(0.75rem, env(safe-area-inset-top))", paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto w-full max-w-5xl">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Button padBack padDefault onClick={onClose} className="justify-self-start rounded-full! border-white/25! bg-black/55! text-sm"><ArrowLeft size={17} /> <span className="max-sm:sr-only">Zurück</span></Button>
            <h2 className="text-center text-[1.7rem] font-extrabold leading-tight text-[#ffe3b8] [-webkit-text-stroke:6px_#4a2412] [paint-order:stroke_fill] [text-shadow:0_4px_0_#4a2412] lg:text-5xl short:text-2xl">{title}</h2>
          </header>
          <div className="mt-4 grid gap-3 lg:mt-7 lg:grid-cols-2 lg:items-start lg:gap-5 short:mt-3 short:grid-cols-2 short:items-start">{children}</div>
        </div>
      </div>
    </SubView>
  );
}

export function RankingWindow({ userId, hero, data, endless, onClose }: { userId: string; hero: HeroId; data: HubData["ranking"]; endless: EndlessStands; onClose: () => void }) {
  const [tab, setTab] = useState<"month" | "all">("month");
  const rows = tab === "month" ? data.month : data.allTime, mine = endless[tab], top = rows.slice(0, 3), rest = rows.slice(3, PLACES);
  const days = seasonDaysLeft();
  const line = (place: number, r: Pick<RankingRow, "userId" | "name" | "score" | "wave" | "hero">) => (
    <li key={r.userId}>
      <Link href={`/profile/${r.userId}`} className={`flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-1 ${r.userId === userId ? "bg-[radial-gradient(circle,#1f8f81,#0c3b38)] font-extrabold ring-2 ring-[#9ff0e2]" : "hover:bg-white/10"}`}>
        <b className="w-7 shrink-0 text-right tabular-nums text-white/75">{place}</b>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroIcon("normal", r.hero)} alt="" className="h-9 w-9 shrink-0 object-contain" />
        <span className="min-w-0 grow"><span className="block truncate">{r.userId === userId ? "Du" : r.name}</span><span className="block text-xs font-normal text-white/75">Welle {r.wave}</span></span>
        <b className="tabular-nums text-coin">{fmt(r.score)}</b>
      </Link>
    </li>
  );
  return (
    <Window title="Rangliste" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Rangliste wählen">
          {([["month", data.label], ["all", "All-Time"]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-full border-3 px-2 font-extrabold ${tab === id ? "border-[#ffd75e] bg-[radial-gradient(circle,#8449ca,#38196a)]" : "border-white/20 bg-black/50 text-white/80 hover:border-white/50"}`}>{label}</button>
          ))}
        </div>
        <p className="text-center text-xs text-white/80">{tab === "month" ? "Dein bester Endlos-Lauf im Monat zählt. Am Monatsersten beginnt die Wertung neu." : "Der beste Endlos-Lauf je Mitglied, für immer."}</p>
        {top.length ? (
          <ol className={`${BOX} grid grid-cols-3 items-end gap-2 p-3 pb-0 text-center`}>
            {[1, 0, 2].map((i) => { const r = top[i]; return r ? (
              <li key={r.userId} className="min-w-0" style={{ gridColumn: [2, 1, 3][i], gridRow: 1 }}>
                <Link href={`/profile/${r.userId}`} className="group block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={heroIcon("normal", r.hero)} alt="" className="mx-auto h-16 w-auto max-w-full object-contain lg:h-24 short:h-12" />
                  <b className="mt-1 block truncate text-sm group-hover:underline lg:text-lg">{r.userId === userId ? "Du" : r.name}</b>
                  <span className="block text-xs font-bold tabular-nums text-coin lg:text-sm">{fmt(r.score)}</span>
                  <span className="block text-xs text-white/75">Welle {r.wave}</span>
                </Link>
                <span className={`mt-1.5 block rounded-t-xl pt-0.5 text-2xl font-extrabold text-[#2a1a00] ${STEPS[i]}`} style={{ background: MEDALS[i] }}><span className="sr-only">Platz </span>{i + 1}</span>
              </li>
            ) : null; })}
          </ol>
        ) : <p className={`${BOX} p-5 text-center`}><Trophy className="mx-auto mb-2 text-coin" aria-hidden />Noch hat niemand den Endlos-Modus gespielt. Hol dir Platz 1!</p>}
      </div>
      <div className="space-y-3">
        {(rest.length > 0 || (mine.place ?? 0) > PLACES) && <ul className={`${BOX} p-2`}>
          {rest.map((r, i) => line(i + 4, r))}
          {mine.place && mine.place > PLACES && <><li aria-hidden className="text-center text-white/60">…</li>{line(mine.place, { userId, name: "Du", score: mine.best, wave: mine.wave, hero: rows.find((r) => r.userId === userId)?.hero ?? hero })}</>}
        </ul>}
        {!mine.place && top.length > 0 && <p className="text-center text-sm text-white/85">Spiel den Endlos-Modus, um hier zu erscheinen.</p>}
        {tab === "month" && (
          <section className="rounded-2xl border-3 border-[#ffd9a0] bg-[radial-gradient(circle_at_50%_15%,#b06a24,#4a270c)] p-3 text-sm lg:p-4">
            <h3 className="flex items-center gap-2 text-base font-extrabold"><Coins size={18} className="shrink-0 text-coin" aria-hidden /> {data.paidFrom ? `Belohnungen ab ${data.paidFrom}` : `Belohnungen, ${days === 1 ? "letzter Tag" : `noch ${days} Tage`}`}</h3>
            {data.paidFrom && <p className="mt-0.5 text-white/90">Bis dahin ist die Rangliste zum Üben. Danach startet die Monatswertung neu.</p>}
            <ul className="mt-1.5 space-y-0.5">
              {[1, 2, 3].map((place) => { const r = blocksMonthPlaceReward(place); return <li key={place} className="flex justify-between gap-3"><span>Platz {place}</span><b>{r.coins} Münzen, {r.rankPoints} Rang-Punkte</b></li>; })}
              <li className="flex justify-between gap-3"><span>Platz 4 bis {BLOCKS_MONTH_PLACES}</span><b>{blocksMonthPlaceReward(4).rankPoints} bis {blocksMonthPlaceReward(BLOCKS_MONTH_PLACES).rankPoints} Rang-Punkte</b></li>
              <li className="flex justify-between gap-3"><span>Alle mit einem Endlos-Lauf</span><b>{BLOCKS_MONTH_PARTICIPATION_COINS} Münzen</b></li>
            </ul>
          </section>
        )}
      </div>
    </Window>
  );
}

export function CommunityWindow({ children, toStories, onClose }: { children: ReactNode; /** Gleich zu den Geschichten */ toStories: boolean; onClose: () => void }) {
  useEffect(() => { if (toStories) document.getElementById("geschichten")?.scrollIntoView({ block: "start" }); }, [toStories]);
  return <Window title="Community-Ziel" onClose={onClose}>{children}</Window>;
}

const CONTROLS = [
  { Icon: Monitor, name: "Tastatur", text: "Laufen mit WASD oder Pfeiltasten, Pause mit P" },
  { Icon: Smartphone, name: "Handy", text: "Finger auflegen und ziehen" },
  { Icon: Gamepad2, name: "Controller", text: "Laufen mit dem linken Stick, Pause mit Start. In Menüs steht die Taste auf den wichtigen Knöpfen, der rechte Stick scrollt" },
];
export function HelpWindow({ hero, onClose }: { hero: HeroId; onClose: () => void }) {
  return (
    <SubView>
      <Panel title="Steuerung" mood="normal" hero={hero}>
        <ul className="space-y-3">
          {CONTROLS.map(({ Icon, name, text }) => <li key={name} className="flex gap-3"><Icon className="mt-0.5 size-5 shrink-0 text-coin" aria-hidden /><span><b className="block">{name}</b><span className="text-sm text-muted">{text}</span></span></li>)}
        </ul>
        <p className="mt-3 text-sm">Die Waffen zielen und schießen von selbst.</p>
        <Button primary padDefault padBack onClick={onClose} className="mt-4 w-full">Alles klar</Button>
      </Panel>
    </SubView>
  );
}
