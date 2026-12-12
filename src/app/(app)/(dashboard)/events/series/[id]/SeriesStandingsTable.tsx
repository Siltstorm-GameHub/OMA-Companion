"use client";
import { RankCell as UiRankCell } from "@/components/ui/Table";
import { useState } from "react";
import Link from "next/link";
import { TrendingUp, TrendingDown } from "@/components/icons";
import { Ban } from "@/components/icons";
import { ChevronDown, ChevronUp } from "@/components/icons";
import { Minus, Flame, Crown } from "@/components/icons";
import RankedAvatar from "@/components/RankedAvatar";
import CoinIcon from "@/components/CoinIcon";
import RankPointsIcon from "@/components/RankPointsIcon";

type StandingRow = {
  userId: string;
  totalPoints: number;
  participations: number;
  /** Zuschauer-Teilnahmen, getrennt von participations (Mitspieler). */
  spectatorParticipations: number;
  stats: Record<string, number>;
  hasLegacy: boolean;
  /** Anzahl Events, in denen der User ausgeschlossen (disqualifiziert) war — seine Teilnahme/Stats
   *  fließen trotzdem in die Tabelle ein, nur ohne die dafür sonst üblichen Tabellenpunkte. */
  disqualifiedEventCount: number;
};
type StandingUser = {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  rankPoints: number;
};
export type DeltaInfo = {
  rankDelta: number;
  pointsDelta: number;
  statDeltas: Record<string, number>;
  participated: boolean;
  isNew: boolean;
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
  /** Punkte pro Teilnahme — für die Punkte-Anzeige neben der Teilnahme-Veränderung */
  participationPoints?: number;
  /** "compact" = always compact; "full" = always full; "auto" (default) = compact mobile / full desktop */
  mode?: "compact" | "full" | "auto";
  /** Zuschauer getrennt von Mitspielern in eigener Spalte zeigen (statt kombiniert unter "Events"). */
  hasSpectatorTracking?: boolean;
  /** Aktueller Dominion-Streak je User (öffentlich, nicht nur der eigene). */
  dominionStreaks?: Record<string, number>;
  dominionThreshold?: number;
  /** Feldname eines Stats (z.B. "Wochensieg"), der in der Kompakt-Ansicht anstelle der reinen
   *  Teilnahmezahl angezeigt wird, solange noch niemand Tabellenpunkte hat (showPoints === false) —
   *  typischerweise der konfigurierte Gewinner-Stat der Reihe. Ohne Angabe bleibt der bisherige
   *  Fallback auf "Events"/Teilnahmen bestehen. */
  fallbackStatField?: string;
  /** Abzeichen je User neben dem Namen, z.B. "Titelverteidiger" (Platz 1–3 der Vorsaison) */
  badges?: Record<string, string>;
  /** Saisonbonus je User (Platz 1–3 der Endtabelle) — vor dem Abschluss die aktuell führenden */
  seasonBonus?: Record<string, SeasonBonusInfo>;
}

export type SeasonBonusInfo = { place: number; coins: number; rankPoints: number; paid: boolean };


function uname(u: StandingUser) { return u.username ?? u.name ?? "?"; }

/** `size` ist die Tailwind-Skala (7 = w-7 = 28px) — hier in px umgerechnet. */
function Avatar({ u, size = 7 }: { u: StandingUser | undefined; size?: number }) {
  return (
    <RankedAvatar
      userId={u?.id}
      src={u?.image}
      alt={u ? uname(u) : "?"}
      size={size * 4}
    />
  );
}

// Platz-Anzeige: gemeinsamer Baustein (1–3 in Medaillenfarben), siehe components/ui/Table.tsx
const RankCell = UiRankCell;

function RankDelta({ delta }: { delta: DeltaInfo }) {
  if (delta.isNew) {
    return (
      <span className="text-[9px] font-semibold px-1 py-0.5 rounded bg-primary/15 text-primary leading-none">
        NEU
      </span>
    );
  }
  if (delta.rankDelta > 0) {
    return (
      <span className="flex items-center gap-0.5 text-xs font-semibold text-success leading-none">
        <TrendingUp className="w-2.5 h-2.5" />
        {delta.rankDelta}
      </span>
    );
  }
  if (delta.rankDelta < 0) {
    return (
      <span className="flex items-center gap-0.5 text-xs font-semibold text-danger leading-none">
        <TrendingDown className="w-2.5 h-2.5" />
        {Math.abs(delta.rankDelta)}
      </span>
    );
  }
  return <Minus className="w-2.5 h-2.5 text-subtle/60" />;
}

function StatDelta({ value, delta, pointsPer }: { value: number; delta: number | undefined; pointsPer?: number }) {
  const pts = delta != null && delta > 0 && pointsPer ? delta * pointsPer : 0;
  return (
    <div className="flex flex-col items-center gap-0">
      <span className="text-sm text-fg/90 tabular-nums leading-tight">
        {value > 0 ? value.toLocaleString("de-DE") : <span className="text-subtle/60">–</span>}
      </span>
      {delta != null && delta > 0 && (
        <span className="text-[9px] text-success tabular-nums leading-none">
          +{delta}{pts > 0 && <span className="text-success/70"> · +{pts} Pkt.</span>}
        </span>
      )}
    </div>
  );
}

function PointsCell({ value, rank, delta }: { value: number; rank: number; delta?: number }) {
  if (value <= 0) return <span className="text-subtle/60 font-normal text-xs">–</span>;
  return (
    <div className="flex flex-col items-end gap-0">
      <span className={`text-sm font-bold tabular-nums leading-tight ${
        rank === 1 ? "text-coin" : rank === 2 ? "text-gray-300" : rank === 3 ? "text-amber-700" : "text-fg"
      }`}>
        {value.toLocaleString("de-DE")}
      </span>
      {!!delta && (
        <span className={`text-[9px] tabular-nums leading-none ${delta > 0 ? "text-success" : "text-danger"}`}>
          {delta > 0 ? "+" : ""}{delta.toLocaleString("de-DE")}
        </span>
      )}
    </div>
  );
}

/** Abzeichen aus der Vorsaison (Titelverteidiger bzw. Platz 2/3) */
function SeasonBadge({ label }: { label: string }) {
  const champion = label === "Titelverteidiger";
  return (
    <span title={champion ? "Gesamtsieger der Vorsaison" : `${label.replace("Vorsaison ", "Platz ")} der Vorsaison`}
      className={`ml-1.5 shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold border ${
        champion ? "text-coin bg-coin-soft border-coin/30" : "text-muted bg-surface-3 border-line-strong"
      }`}>
      {champion && <Crown className="w-2.5 h-2.5" />}{label}
    </span>
  );
}

/** Saisonbonus neben dem Namen: erhalten (nach dem Abschluss) bzw. winkt (aktuell auf Platz 1–3) */
function SeasonBonusChip({ info }: { info: SeasonBonusInfo }) {
  return (
    <span title={info.paid ? `Saisonbonus für Platz ${info.place} erhalten` : `Saisonbonus für Platz ${info.place} — wird beim Abschluss der Saison ausgezahlt`}
      className="ml-1.5 shrink-0 inline-flex items-center gap-1 rounded-full border border-coin/30 bg-coin-soft px-1.5 py-0.5 text-[9px] font-semibold text-coin tabular-nums">
      {info.paid ? "Saisonbonus" : "Bonus"}
      {info.coins > 0 && <span className="inline-flex items-center gap-0.5">+{info.coins.toLocaleString("de-DE")}<CoinIcon size={10} /></span>}
      {info.rankPoints > 0 && <span className="inline-flex items-center gap-0.5 text-primary-fg">+{info.rankPoints}<RankPointsIcon size={10} /></span>}
    </span>
  );
}

export default function SeriesStandingsTable({
  rows, users, statCols, extraCols, currentUserId, showPoints, lastEventDelta, lastEventTitle,
  participationPoints, mode = "auto", hasSpectatorTracking = false, dominionStreaks, dominionThreshold,
  fallbackStatField, badges, seasonBonus,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const userMap = new Map(users.map(u => [u.id, u]));
  const hasExtraData = statCols.length > 0 || extraCols.length > 0;
  const hasDelta = !!lastEventDelta && Object.keys(lastEventDelta).length > 0;
  const hasStreakCol = !!dominionStreaks && Object.keys(dominionStreaks).length > 0;

  // Streak-Spalte wird direkt hinter "Dominion Bonus" einsortiert (nicht als eigener fester Slot) —
  // bleibt Dominion Bonus dort, wo es aus fullExtraCols kommt, folgt die Streak unmittelbar danach.
  // Fällt "Dominion Bonus" aus irgendeinem Grund nicht unter extraCols, wird die Streak sicherheitshalber
  // trotzdem angehängt, statt komplett zu verschwinden.
  type ExtraEntry = { type: "field"; field: string } | { type: "streak" };
  const extraEntries: ExtraEntry[] = [];
  {
    let streakInserted = false;
    for (const f of extraCols) {
      extraEntries.push({ type: "field", field: f });
      if (hasStreakCol && f === "Dominion Bonus") {
        extraEntries.push({ type: "streak" });
        streakInserted = true;
      }
    }
    if (hasStreakCol && !streakInserted) extraEntries.push({ type: "streak" });
  }

  const statColW = "4.5rem";
  const fullGridCols = [
    "2.5rem",   // rank
    hasDelta ? "2.5rem" : "0px", // delta (hidden when no delta)
    "1fr",      // player
    "3.5rem",   // Mitspieler (bzw. "Events" kombiniert)
    hasSpectatorTracking ? "3.5rem" : "0px", // Zuschauer
    ...statCols.map(() => statColW),
    ...extraEntries.map(() => statColW),
    ...(showPoints ? ["5rem"] : []),
  ].filter(c => c !== "0px").join(" ");

  const deltaColPresent = hasDelta;

  /* ── Full table ── */
  // Als Funktion aufgerufen ({FullTable()}), nicht als Element (<FullTable />): eine im
  // Elternteil definierte Komponente bekommt bei jedem Elternrender eine neue Identität,
  // React würde den Teilbaum dadurch jedes Mal aus- und wieder einhängen (Flackern,
  // verlorene Scrollposition).
  function FullTable() {
    const headers = [
      { label: "#", cls: "text-center" },
      ...(deltaColPresent ? [{ label: "", cls: "" }] : []),
      { label: "Spieler", cls: "" },
      { label: hasSpectatorTracking ? "Mitspieler" : "Events", cls: "text-center" },
      ...(hasSpectatorTracking ? [{ label: "Zuschauer", cls: "text-center" }] : []),
      ...statCols.map(s => ({ label: s.field, cls: "text-center" })),
      ...extraEntries.map(e => ({ label: e.type === "streak" ? "Streak" : e.field, cls: "text-center" })),
      ...(showPoints ? [{ label: "Punkte", cls: "text-right" }] : []),
    ];

    return (
      <div style={{
        minWidth: `${(deltaColPresent ? 320 : 280)
          + (hasSpectatorTracking ? 56 : 0)
          + (statCols.length + extraEntries.length) * 72 + (showPoints ? 80 : 0)}px`,
      }}>
        {/* Legend */}
        {hasDelta && lastEventTitle && (
          <div className="px-4 py-2 border-b border-line flex items-center gap-1.5">
            <TrendingUp className="w-3 h-3 text-success/70" />
            <span className="text-xs text-subtle">
              Veränderung nach: <span className="text-subtle">{lastEventTitle}</span>
            </span>
          </div>
        )}
        {/* Header */}
        <div className="grid items-center px-4 py-2.5 border-b border-line bg-surface-2"
          style={{ gridTemplateColumns: fullGridCols }}>
          {headers.map((col, i) => (
            <span key={i} className={`text-xs font-bold text-subtle uppercase tracking-[0.06em] truncate ${col.cls}`}>
              {col.label}
            </span>
          ))}
        </div>

        {rows.map((row, idx) => {
          const u = userMap.get(row.userId);
          const name = u ? uname(u) : row.userId.slice(0, 8);
          const isMe = currentUserId === row.userId;
          const rank = idx + 1;
          const delta = lastEventDelta?.[row.userId];
          return (
            <Link key={row.userId}
              href={isMe ? "/profile" : `/profile/${row.userId}`}
              className="grid items-center px-4 py-3 border-b border-line last:border-0 hover:bg-surface-2 transition-colors"
              style={{
                gridTemplateColumns: fullGridCols,
                background: isMe ? "var(--color-primary-soft)" : "",
                borderLeft: isMe ? "3px solid var(--color-primary)" : "3px solid transparent",
              }}>
              <div className="flex items-center justify-center"><RankCell rank={rank} /></div>
              {deltaColPresent && (
                <div className="flex items-center justify-center">
                  {delta && <RankDelta delta={delta} />}
                </div>
              )}
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar u={u} size={7} />
                <span className={`text-sm font-medium truncate flex items-center ${isMe ? "text-primary-fg" : "text-fg"}`}>
                  {name}
                  {isMe && <span className="text-xs text-primary ml-1.5 shrink-0">(du)</span>}
                  {badges?.[row.userId] && <SeasonBadge label={badges[row.userId]} />}
                  {seasonBonus?.[row.userId] && <SeasonBonusChip info={seasonBonus[row.userId]} />}
                  {row.hasLegacy && <span className="text-xs text-subtle ml-1.5 shrink-0" title="Enthält historische Werte">*</span>}
                  {row.disqualifiedEventCount > 0 && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold text-muted bg-surface-3 px-1.5 py-0.5 rounded-full shrink-0 ml-1.5"
                      title={`Bei ${row.disqualifiedEventCount} Event${row.disqualifiedEventCount > 1 ? "s" : ""} disqualifiziert — Stats zählen, aber ohne Tabellenpunkte`}
                    >
                      <Ban className="w-2.5 h-2.5" /> {row.disqualifiedEventCount}
                    </span>
                  )}
                </span>
              </div>
              <div className="text-center">
                <StatDelta
                  value={row.participations}
                  delta={delta?.participated ? 1 : undefined}
                  pointsPer={participationPoints}
                />
              </div>
              {hasSpectatorTracking && (
                <div className="text-center">
                  <span className="text-sm text-fg/90 tabular-nums leading-tight">
                    {row.spectatorParticipations > 0
                      ? row.spectatorParticipations.toLocaleString("de-DE")
                      : <span className="text-subtle/60">–</span>}
                  </span>
                </div>
              )}
              {statCols.map(s => (
                <div key={s.field} className="text-center">
                  <StatDelta
                    value={row.stats[s.field] ?? 0}
                    delta={delta?.statDeltas[s.field]}
                    pointsPer={s.pointsPer}
                  />
                </div>
              ))}
              {extraEntries.map((e, i) => e.type === "streak" ? (
                <div key={`streak-${i}`} className="text-center">
                  {(dominionStreaks?.[row.userId] ?? 0) > 0 ? (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/25 text-xs font-semibold text-orange-400"
                      title={dominionThreshold ? `Noch ${Math.max(dominionThreshold - dominionStreaks![row.userId], 0)}x bis zum Dominion Bonus` : undefined}
                    >
                      <Flame className="w-2.5 h-2.5" /> {dominionStreaks![row.userId]}
                    </span>
                  ) : (
                    <span className="text-subtle/60">–</span>
                  )}
                </div>
              ) : (
                <div key={e.field} className="text-center">
                  <div className="flex flex-col items-center">
                    <span className="text-sm text-purple-300 tabular-nums leading-tight">
                      {(row.stats[e.field] ?? 0) > 0
                        ? row.stats[e.field].toLocaleString("de-DE")
                        : <span className="text-subtle/60">–</span>}
                    </span>
                    {delta?.statDeltas[e.field] != null && delta.statDeltas[e.field] > 0 && (
                      <span className="text-[9px] text-success tabular-nums leading-none">+{delta.statDeltas[e.field]}</span>
                    )}
                  </div>
                </div>
              ))}
              {showPoints && (
                <div className="text-right">
                  <PointsCell value={row.totalPoints} rank={rank} delta={delta?.pointsDelta} />
                </div>
              )}
            </Link>
          );
        })}
      </div>
    );
  }

  /* ── Compact table (mobile) ── */
  function CompactTable() {
    const compactCols = [
      "2.5rem",
      ...(deltaColPresent ? ["2rem"] : []),
      "1fr",
      showPoints ? "5rem" : "3.5rem",
    ].join(" ");

    return (
      <div>
        {hasDelta && lastEventTitle && (
          <div className="px-4 py-2 border-b border-line flex items-center gap-1.5">
            <TrendingUp className="w-3 h-3 text-success/70" />
            <span className="text-xs text-subtle truncate">
              nach: <span className="text-subtle">{lastEventTitle}</span>
            </span>
          </div>
        )}
        <div className="grid items-center px-4 py-2.5 border-b border-line bg-surface-2"
          style={{ gridTemplateColumns: compactCols }}>
          <span className="text-xs font-bold text-subtle uppercase tracking-[0.06em]">#</span>
          {deltaColPresent && <span />}
          <span className="text-xs font-bold text-subtle uppercase tracking-[0.06em]">Spieler</span>
          <span className={`text-xs font-bold text-subtle uppercase tracking-[0.06em] ${showPoints ? "text-right" : "text-center"}`}>
            {showPoints ? "Punkte" : (fallbackStatField ?? "Events")}
          </span>
        </div>
        {rows.map((row, idx) => {
          const u = userMap.get(row.userId);
          const name = u ? uname(u) : row.userId.slice(0, 8);
          const isMe = currentUserId === row.userId;
          const rank = idx + 1;
          const delta = lastEventDelta?.[row.userId];
          return (
            <Link key={row.userId}
              href={isMe ? "/profile" : `/profile/${row.userId}`}
              className="grid min-h-14 items-center px-4 py-2.5 border-b border-line last:border-0 hover:bg-surface-2"
              style={{
                gridTemplateColumns: compactCols,
                background: isMe ? "var(--color-primary-soft)" : "",
                borderLeft: isMe ? "3px solid var(--color-primary)" : "3px solid transparent",
              }}>
              <div className="flex items-center justify-center"><RankCell rank={rank} /></div>
              {deltaColPresent && (
                <div className="flex items-center justify-center">
                  {delta && <RankDelta delta={delta} />}
                </div>
              )}
              <div className="flex items-center gap-2 min-w-0">
                <Avatar u={u} size={6} />
                <span className={`text-sm font-medium truncate flex items-center ${isMe ? "text-primary-fg" : "text-fg"}`}>
                  {name}
                  {isMe && <span className="text-xs text-primary ml-1.5 shrink-0">(du)</span>}
                  {badges?.[row.userId] && <SeasonBadge label={badges[row.userId]} />}
                  {seasonBonus?.[row.userId] && <SeasonBonusChip info={seasonBonus[row.userId]} />}
                  {row.disqualifiedEventCount > 0 && (
                    <span className="ml-1.5 shrink-0" title={`Bei ${row.disqualifiedEventCount} Event${row.disqualifiedEventCount > 1 ? "s" : ""} disqualifiziert`}>
                      <Ban className="w-3 h-3 text-subtle" />
                    </span>
                  )}
                  {(dominionStreaks?.[row.userId] ?? 0) > 0 && (
                    <span
                      className="ml-1.5 shrink-0 inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/25 text-[9px] font-semibold text-orange-400"
                      title={dominionThreshold ? `Dominion-Streak: noch ${Math.max(dominionThreshold - dominionStreaks![row.userId], 0)}x bis zum Bonus` : "Dominion-Streak"}
                    >
                      <Flame className="w-2.5 h-2.5" /> {dominionStreaks![row.userId]}
                    </span>
                  )}
                </span>
              </div>
              {showPoints ? (
                <div className="text-right">
                  <PointsCell value={row.totalPoints} rank={rank} delta={delta?.pointsDelta} />
                </div>
              ) : (
                <div className="text-center">
                  <span className="text-sm text-muted tabular-nums">
                    {fallbackStatField ? (row.stats[fallbackStatField] ?? 0) : row.participations}
                  </span>
                </div>
              )}
            </Link>
          );
        })}
      </div>
    );
  }

  if (mode === "compact") {
    return (
      <div className="rounded-card border border-line bg-surface overflow-hidden">
        {CompactTable()}
      </div>
    );
  }

  if (mode === "full") {
    return (
      <div className="rounded-card border border-line bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          {FullTable()}
        </div>
      </div>
    );
  }

  // mode === "auto": compact on mobile with optional expand, full on desktop
  return (
    <div className="rounded-card border border-line bg-surface overflow-hidden">
      <div className="lg:hidden">
        {expanded && hasExtraData ? (
          <div className="overflow-x-auto">{FullTable()}</div>
        ) : (
          CompactTable()
        )}
        {hasExtraData && (
          <button
            onClick={() => setExpanded(e => !e)}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs text-subtle hover:text-fg/90 border-t border-line transition-colors"
          >
            {expanded
              ? <><ChevronUp className="w-3.5 h-3.5" /> Einfache Ansicht</>
              : <><ChevronDown className="w-3.5 h-3.5" /> Alle Statistiken einblenden</>
            }
          </button>
        )}
      </div>
      <div className="hidden lg:block overflow-x-auto">
        {FullTable()}
      </div>
    </div>
  );
}
