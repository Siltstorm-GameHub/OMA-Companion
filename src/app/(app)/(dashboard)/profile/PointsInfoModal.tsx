"use client";
import { useState } from "react";
import { Info, Trophy } from "@/components/icons";
import CoinIcon from "@/components/CoinIcon";
import { Modal } from "@/components/ui/Modal";
import {
  BLOCKS_MONTH_PARTICIPATION_COINS, DISCORD_VOICE_HOUR_COINS, DISCORD_VOICE_MAX_HOURS, NO_WINNER_PARTICIPATION_RANK_POINTS,
  PARTICIPATION_COINS, PLACEMENT_RANK_PLACES, PODIUM_COINS, POLL_WINNER_COINS, POLL_WINNER_RANK_POINTS, SPECIAL_BONUS_FACTOR, SPECTATOR_COINS,
  VOTE_COINS, blocksMonthPlaceReward, placementRankPoints,
} from "@/lib/reward-rules";

type Source = { label: string; note: string; value: string };

// Werte kommen aus lib/reward-rules.ts — der Infoblock bleibt so bei Regeländerungen aktuell.
const COIN_SOURCES: { group: string; items: Source[] }[] = [
  {
    group: "🏆 Events",
    items: [
      { label: "Mitmachen",            note: "Je Event, auch als Zuschauer bei Specials", value: String(PARTICIPATION_COINS) },
      { label: "Platz 1 / 2 / 3",      note: "Turnier (und Special)", value: PODIUM_COINS.join(" / ") },
      { label: "Umfrage gewonnen",     note: "Je Umfrage, bei Turnieren", value: String(POLL_WINNER_COINS) },
    ],
  },
  {
    group: "🗳️ Abstimmen",
    items: [
      { label: "Abstimmen",            note: "Einmal je Event, Tagesumfrage, Spielwahl, Clip-Contest und Beitrags-Umfrage", value: String(VOTE_COINS) },
    ],
  },
  {
    group: "🧱 OMA Blocks",
    items: [
      { label: "Monatswertung Platz 1 / 2 / 3", note: "Zum Monatsende", value: [1, 2, 3].map(p => blocksMonthPlaceReward(p).coins).join(" / ") },
      { label: "Teilnahme im Monat",   note: "Mindestens ein gewertetes Spiel", value: String(BLOCKS_MONTH_PARTICIPATION_COINS) },
    ],
  },
  {
    group: "🎰 Shop & Belohnungen",
    items: [
      { label: "Tages-Spin",            note: "Einmal täglich", value: "bis 500" },
      { label: "Quest abschließen",      note: "Monatliche Quests", value: "variabel" },
      { label: "Geburtstag 🎂",         note: "Einmal pro Jahr + 24h Boost ×2", value: "150" },
      { label: "Erstes Login",           note: "Einmalig", value: "100" },
    ],
  },
  {
    group: "🎙️ Discord-Aktivität",
    items: [
      { label: "Sprachkanal", note: `Je volle Stunde, höchstens ${DISCORD_VOICE_MAX_HOURS} Stunden am Tag. Nachrichten und Reaktionen geben keine Münzen.`, value: String(DISCORD_VOICE_HOUR_COINS) },
    ],
  },
];

const RANK_SOURCES: Source[] = [
  { label: `Platz 1 bis ${PLACEMENT_RANK_PLACES}`, note: "Turnier und Special", value: `${placementRankPoints(1)} … ${placementRankPoints(PLACEMENT_RANK_PLACES)}` },
  { label: "Mitmachen", note: "Spieleabend und Training (auch mit Sieger), Events ohne Sieger und Zuschauer bei Specials", value: String(NO_WINNER_PARTICIPATION_RANK_POINTS) },
  { label: "Umfrage gewonnen",      note: "Je Umfrage, bei Turnieren", value: String(POLL_WINNER_RANK_POINTS) },
  { label: `OMA Blocks Platz 1 bis ${PLACEMENT_RANK_PLACES}`, note: "Monatswertung, zum Monatsende", value: `${blocksMonthPlaceReward(1).rankPoints} … ${blocksMonthPlaceReward(PLACEMENT_RANK_PLACES).rankPoints}` },
];

function SourceList({ items, color }: { items: Source[]; color: string }) {
  return (
    <div className="rounded-xl bg-surface-2 border border-line divide-y divide-line">
      {items.map(s => (
        <div key={s.label} className="flex items-center justify-between px-3 py-2.5 gap-3">
          <div className="min-w-0">
            <p className="text-xs text-gray-200">{s.label}</p>
            <p className="text-xs text-gray-600">{s.note}</p>
          </div>
          <span className={`text-xs font-bold shrink-0 tabular-nums ${color}`}>+{s.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function PointsInfoModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Punktesystem erklären"
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-white border border-line-strong hover:border-line-strong px-2.5 py-1.5 rounded-lg transition-all max-lg:min-h-10"
      >
        <Info className="w-3.5 h-3.5" />
        Info
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Punktesystem" size="sm">
            <div className="space-y-5">

              {/* Zwei Währungen */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-amber-500/8 border border-amber-500/15 p-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <CoinIcon size={16} />
                    <p className="text-sm font-bold text-amber-400">Münzen</p>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">Shop-Währung. Damit kaufst du Figuren und Items im Shop.</p>
                </div>
                <div className="rounded-xl bg-primary-soft border border-primary/40 p-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Trophy className="w-4 h-4 text-primary-fg shrink-0" />
                    <p className="text-sm font-bold text-primary-fg">Rang-Punkte</p>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">Prestige-Währung. Bestimmt deinen Platz in der Rangliste.</p>
                </div>
              </div>

              {/* Münzen verdienen */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <CoinIcon size={14} />
                  <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">Münzen verdienen</p>
                </div>
                <div className="space-y-2">
                  {COIN_SOURCES.map(group => (
                    <div key={group.group}>
                      <p className="text-xs text-gray-600 font-medium mb-1 ml-1">{group.group}</p>
                      <SourceList items={group.items} color="text-amber-400" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Rang-Punkte verdienen */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-3.5 h-3.5 text-primary-fg" />
                  <p className="text-xs font-semibold text-primary-fg uppercase tracking-widest">Rang-Punkte verdienen</p>
                </div>
                <SourceList items={RANK_SOURCES} color="text-primary-fg" />
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  Geteilte Plätze bekommen den Wert des besseren Platzes. In Team-Events zählt der Platz deines Teams.
                  Training mit Platzierung gibt nur den Punkt fürs Mitmachen. Zuschauer bei Specials bekommen {SPECTATOR_COINS} Münzen und den Punkt fürs Mitmachen.
                  Die Werte sind für alle Events fest. <span className="text-amber-300/90">⭐ Special-Bonus: Bei Special-Events und -Reihen wird alles verdoppelt (×{SPECIAL_BONUS_FACTOR}).</span>
                </p>
              </div>

            </div>
      </Modal>
    </>
  );
}
