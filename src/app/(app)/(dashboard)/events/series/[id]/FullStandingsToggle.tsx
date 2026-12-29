"use client";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "@/components/icons";
import { BarChart2 } from "@/components/icons";
import SeriesStandingsTable, { type DeltaInfo, type SeasonBonusInfo } from "./SeriesStandingsTable";

type StandingRow = {
  userId: string;
  totalPoints: number;
  participations: number;
  spectatorParticipations: number;
  stats: Record<string, number>;
  hasLegacy: boolean;
  disqualifiedEventCount: number;
};
type StandingUser = {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  rankPoints: number;
};

interface Props {
  rows: StandingRow[];
  users: StandingUser[];
  statCols: { field: string; pointsPer: number }[];
  extraCols: string[];
  currentUserId?: string;
  showPoints: boolean;
  lastEventDelta?: Record<string, DeltaInfo>;
  lastEventTitle?: string;
  participationPoints?: number;
  defaultExpanded?: boolean;
  /** Zuschauer getrennt von Mitspielern in eigener Spalte zeigen (statt kombiniert unter "Events"). */
  hasSpectatorTracking?: boolean;
  /** Aktueller Dominion-Streak je User (öffentlich, nicht nur der eigene) — nur für die aktuelle Saison. */
  dominionStreaks?: Record<string, number>;
  dominionThreshold?: number;
  /** Abzeichen je User (z.B. Titelverteidiger) */
  badges?: Record<string, string>;
  /** Saisonbonus je User (Platz 1–3) */
  seasonBonus?: Record<string, SeasonBonusInfo>;
}

export default function FullStandingsToggle({ defaultExpanded, ...props }: Props) {
  const [open, setOpen] = useState(defaultExpanded ?? false);

  return (
    // data-full-table: Die Reihenseite zieht den Tabellen-Abschnitt dann über die ganze Breite
    <div className="space-y-3" data-full-table={open || undefined}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex min-h-12 items-center gap-2 rounded-card border border-line bg-surface shadow-card px-5 hover:bg-surface-2 transition-colors group">
        <div className="w-8 h-8 rounded-control bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
          <BarChart2 className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="text-sm font-semibold text-fg group-hover:text-primary-fg transition-colors">
            Vollständige Tabelle
          </p>
          <p className="text-xs text-subtle mt-0.5">
            {open ? "Ausblenden" : "Alle Statistiken & Veränderungen anzeigen"}
          </p>
        </div>
        {open
          ? <ChevronUp className="w-4 h-4 text-subtle group-hover:text-primary transition-colors shrink-0" />
          : <ChevronDown className="w-4 h-4 text-subtle group-hover:text-primary transition-colors shrink-0" />
        }
      </button>

      {open && (
        <SeriesStandingsTable {...props} mode="full" />
      )}
    </div>
  );
}
