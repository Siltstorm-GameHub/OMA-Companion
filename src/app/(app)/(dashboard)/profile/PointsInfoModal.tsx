"use client";
import { useState } from "react";
import { Info } from "@/components/icons";
import PointsInfographic from "@/components/PointsInfographic";
import CoinIcon from "@/components/CoinIcon";
import { Modal } from "@/components/ui/Modal";
import {
  DISCORD_VOICE_HOUR_COINS, DISCORD_VOICE_MAX_HOURS, NO_WINNER_PARTICIPATION_RANK_POINTS, RANK_POINTS_MIN_HINT, SPECIAL_BONUS_FACTOR,
  participationCoinsFor, voteRewardFor,
} from "@/lib/reward-rules";

type Source = { label: string; note: string; value: string };

// Nur, was die Grafik (components/PointsInfographic) nicht zeigt. Werte aus lib/reward-rules.ts.
const EXTRA_COINS: Source[] = [
  { label: "Tages-Spin", note: "Einmal täglich", value: "bis 500" },
  { label: "Quest abschließen", note: "Monatliche Quests", value: "variabel" },
  { label: "Geburtstag", note: "Einmal pro Jahr, dazu 24 Stunden Münz-Boost ×2", value: "150" },
  { label: "Erstes Login", note: "Einmalig", value: "100" },
  { label: "Discord-Sprachkanal", note: `Je volle Stunde, höchstens ${DISCORD_VOICE_MAX_HOURS} Stunden am Tag`, value: String(DISCORD_VOICE_HOUR_COINS) },
];

const NOTES: string[] = [
  `Special ohne Sieger: Mitmachen gibt ${participationCoinsFor("special")} Münzen und ${NO_WINNER_PARTICIPATION_RANK_POINTS * SPECIAL_BONUS_FACTOR} Rang-Punkte, Abstimmen ${voteRewardFor("special").coins} Münzen.`,
  "Bei Specials legen Admins die Münzen für Platz 1 bis 3 und die Umfrage-Belohnungen selbst fest. Die Grafik zeigt die Standardwerte.",
  "Der Umfragesieg wird je gewonnener Umfrage ausgezahlt.",
  "Den Saisonbonus einer Reihe legen Admins für Platz 1 bis 3 fest. Die Werte stehen auf der Seite der Reihe.",
  "Nachrichten und Reaktionen auf Discord geben keine Münzen.",
  RANK_POINTS_MIN_HINT,
  "Wer ausgeschlossen wird oder nicht erscheint, bekommt für das Event nichts.",
];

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

      <Modal open={open} onClose={() => setOpen(false)} title="Punktesystem" size="xl">
        <div className="space-y-5">
          <PointsInfographic sizes="(max-width: 1480px) 100vw, 1400px" />

          {/* Ergänzungen, die die Grafik nicht zeigt */}
          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <CoinIcon size={14} />
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">Weitere Münzen</p>
              </div>
              <div className="rounded-xl bg-surface-2 border border-line divide-y divide-line">
                {EXTRA_COINS.map(s => (
                  <div key={s.label} className="flex items-center justify-between px-3 py-2.5 gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-200">{s.label}</p>
                      <p className="text-xs text-gray-600">{s.note}</p>
                    </div>
                    <span className="text-xs font-bold shrink-0 tabular-nums text-amber-400">+{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-3.5 h-3.5 text-primary-fg" />
                <p className="text-xs font-semibold text-primary-fg uppercase tracking-widest">Gut zu wissen</p>
              </div>
              <ul className="rounded-xl bg-surface-2 border border-line divide-y divide-line">
                {NOTES.map(n => <li key={n} className="px-3 py-2.5 text-xs text-gray-400 leading-relaxed">{n}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
