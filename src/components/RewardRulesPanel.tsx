"use client";
// Belohnungsvorschau nach den festen Regeln (lib/reward-rules.ts) — statt Eingabefeldern. Bei Specials
// stellen Mods die Umfrage-Belohnungen ein, Admins zusätzlich die Podium-Münzen und (bei Reihen) den
// Saisonbonus. Alles andere ist fest; der Server setzt dieselben Werte durch (lib/event-rules-guard.ts).
import PlaceMedal from "@/components/PlaceMedal";
import CoinIcon from "@/components/CoinIcon";
import RankPointsIcon from "@/components/RankPointsIcon";
import { NumberInput } from "@/components/ui/NumberInput";
import {
  MAX_POLLS_PER_EVENT, RANK_POINTS_MIN_HINT, participationCoinsFor, participationRankPointsFor, rewardsPlacement, PLACEMENT_RANK_PLACES,
  REWARD_EVENT_TYPE_LABEL, SPECIAL_BONUS_FACTOR, SPECIAL_LIMITS,
  hasWinnerFor, placementRewardFor, pollWinnerRewardFor, rewardEventTypeOf, seasonBonusAllowed, seasonBonusPayout, spectatorRewardFor, voteRewardFor,
  POLL_WINNER_COINS, POLL_WINNER_RANK_POINTS,
  type Reward, type SeasonBonus, type SpecialRewards,
} from "@/lib/reward-rules";

const inputCls = "w-full rounded-control border border-line bg-surface px-2.5 py-1.5 text-sm text-fg";

export type RewardRulesPanelProps = {
  category: string | null | undefined;
  /** Team-Event (immer Training) */
  teamBound?: boolean;
  /** Antwort auf "Gibt es Sieger?" (Turnier: immer ja) */
  hasWinner: boolean;
  spectatorMode?: boolean;
  /** Reihe (zeigt den Saisonbonus bei Turnier- und Special-Reihen) */
  isSeries?: boolean;
  /** Mods/Admins: Umfrage-Belohnungen bei Specials und Turnier-Reihen */
  canEditPolls?: boolean;
  /** Admins: Podium-Münzen bei Specials, Saisonbonus bei Turnier- und Special-Reihen */
  canEditPodium?: boolean;
  special?: SpecialRewards;
  onSpecialChange?: (next: SpecialRewards) => void;
  seasonBonus?: SeasonBonus;
  onSeasonBonusChange?: (next: SeasonBonus) => void;
  /** Turnier: Belohnung je Umfragesieger — nur bei Reihen änderbar (onPollWinnerChange) */
  pollWinner?: Reward;
  onPollWinnerChange?: (next: Reward) => void;
};

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-fg text-right">{value}</span>
    </div>
  );
}

const fmt = (coins: number, rp: number) =>
  [coins > 0 ? `${coins} Münzen` : null, rp > 0 ? `${rp} Rang-Punkt${rp === 1 ? "" : "e"}` : null].filter(Boolean).join(" + ") || "—";

export default function RewardRulesPanel(p: RewardRulesPanelProps) {
  const type = rewardEventTypeOf({ category: p.category, teamBound: p.teamBound });
  const hasWinner = hasWinnerFor(type, p.hasWinner);
  const isSpecial = type === "special";
  const special = p.special;
  const pollWinner = pollWinnerRewardFor(type, hasWinner, special, p.pollWinner);
  const editPollWinner = type === "turnier" && p.isSeries && p.canEditPolls && p.pollWinner && p.onPollWinnerChange;
  const vote = voteRewardFor(type, special);
  const showPlacement = hasWinner && rewardsPlacement(type);
  const participationRp = participationRankPointsFor(type, hasWinner);
  // Ausgezahlte Werte (bei Specials bereits ×2)
  const rpList = Array.from({ length: PLACEMENT_RANK_PLACES }, (_, i) => placementRewardFor(type, i + 1, special).rankPoints);
  const spectator = spectatorRewardFor(type);

  const setSpecial = (patch: Partial<SpecialRewards>) => special && p.onSpecialChange?.({ ...special, ...patch });
  const setPolls = (patch: Partial<SpecialRewards["polls"]>) => special && setSpecial({ polls: { ...special.polls, ...patch } });

  return (
    <div className="space-y-4">
      <div className="rounded-control border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-fg/90">
        <p className="font-medium text-fg">Feste Belohnungen · {REWARD_EVENT_TYPE_LABEL[type]}{p.teamBound ? " (Team-Event)" : ""}</p>
        <p className="mt-1 text-xs text-subtle">
          Die Werte gelten für alle Events dieses Typs und werden beim Abschluss automatisch ausgezahlt.
          {isSpecial ? " Bei Specials sind einzelne Werte einstellbar (siehe unten)." : editPollWinner ? " Bei Turnier-Reihen kannst du die Belohnung für Umfragesieger senken (siehe unten)." : " Sie lassen sich nicht ändern."}
        </p>
        <p className="mt-1 text-xs text-subtle">{RANK_POINTS_MIN_HINT}</p>
        {isSpecial && (
          <p className="mt-1.5 text-xs font-semibold text-amber-300">
            ⭐ Special-Bonus: Alle Münzen und Rang-Punkte werden beim Auszahlen ×{SPECIAL_BONUS_FACTOR} genommen — auch die eingestellten Werte.
            Die Zahlen unten zeigen, was ausgezahlt wird; Eingabefelder zeigen den Wert vor dem Bonus.
          </p>
        )}
      </div>

      <div className="rounded-control border border-line bg-surface-2 px-4 py-3">
        <p className="mb-1 text-sm font-semibold text-fg">Mitmachen</p>
        <Row label="Jeder Spieler" value={fmt(participationCoinsFor(type), participationRp)} />
        {isSpecial && p.spectatorMode && <Row label="Jeder Zuschauer" value={fmt(spectator.coins, spectator.rankPoints)} />}
        {participationRp > 0 && (
          <p className="mt-1 text-xs text-subtle">
            {hasWinner ? `${REWARD_EVENT_TYPE_LABEL[type]}: 1 Rang-Punkt fürs Mitmachen, keine Platzierungsbelohnung.` : "Ohne Sieger: 1 Rang-Punkt fürs Mitmachen."}
          </p>
        )}
      </div>

      {showPlacement && (
        <div className="rounded-control border border-line bg-surface-2 px-4 py-3 space-y-2">
          <p className="text-sm font-semibold text-fg">Platzierung</p>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map(i => {
              const coins = isSpecial && special ? special.podiumCoins[i] : [150, 100, 50][i];
              const paid = placementRewardFor(type, i + 1, special);
              return (
                <div key={i} className="rounded-control border border-line bg-surface px-2.5 py-2">
                  <div className="flex items-center gap-1.5 text-xs text-subtle"><PlaceMedal place={i + 1} /> Platz {i + 1}</div>
                  {isSpecial && p.canEditPodium && special ? (
                    <NumberInput min="0" max={SPECIAL_LIMITS.placementCoins} value={coins} aria-label={`Münzen Platz ${i + 1}`}
                      onChange={e => {
                        const next = [...special.podiumCoins] as [number, number, number];
                        next[i] = Math.min(SPECIAL_LIMITS.placementCoins, Math.max(0, Math.round(Number(e.target.value) || 0)));
                        setSpecial({ podiumCoins: next });
                      }}
                      className={`${inputCls} mt-1`} />
                  ) : null}
                  {isSpecial && p.canEditPodium && special
                    ? <p className="mt-0.5 text-xs text-subtle">ausgezahlt: {paid.coins} Münzen</p>
                    : <p className="mt-0.5 text-sm font-medium text-fg">{paid.coins} Münzen</p>}
                  <p className="text-xs text-subtle">+ {paid.rankPoints} Rang-Punkte</p>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-subtle">
            Rang-Punkte nach Platz: {rpList.map((rp, i) => `${i + 1}. ${rp}`).join(" · ")} · ab Platz {PLACEMENT_RANK_PLACES + 1}: 0.
            Geteilte Plätze bekommen alle den Wert des besseren Platzes. Bei Team-Duellen bekommt jeder gemeldete Spieler den Platz seines Teams.
          </p>
          {isSpecial && !p.canEditPodium && <p className="text-xs text-subtle">Die Podium-Münzen von Specials stellen Admins ein.</p>}
        </div>
      )}
      {hasWinner && !rewardsPlacement(type) && (
        <p className="px-1 text-xs text-subtle">{REWARD_EVENT_TYPE_LABEL[type]} mit Sieger: Die Platzierung wird eingetragen und angezeigt, bringt aber keine Münzen und keine Rang-Punkte — auch Umfrage-Sieger bekommen nichts.</p>
      )}

      <div className="rounded-control border border-line bg-surface-2 px-4 py-3 space-y-1">
        <p className="mb-1 text-sm font-semibold text-fg">Umfragen <span className="font-normal text-subtle">(höchstens {MAX_POLLS_PER_EVENT})</span></p>
        <Row label="Abstimmen (einmal pro Event)" value={fmt(vote.coins, vote.rankPoints)} />
        <Row label="Sieger jeder Umfrage" value={pollWinner.coins + pollWinner.rankPoints > 0 ? fmt(pollWinner.coins, pollWinner.rankPoints) : "keine Belohnung"} />
        <p className="text-xs text-subtle">Bei Gleichstand bekommen alle Sieger den vollen Betrag. Umfragen mit eigenen Antworten haben keinen Sieger.</p>

        {editPollWinner && p.pollWinner && (
          <div className="mt-3 space-y-2 rounded-control border border-violet-500/25 bg-violet-500/5 p-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-subtle">Sieger: Münzen (0–{POLL_WINNER_COINS})
                <NumberInput min="0" max={POLL_WINNER_COINS} value={p.pollWinner.coins}
                  onChange={e => p.onPollWinnerChange?.({ ...p.pollWinner!, coins: Math.min(POLL_WINNER_COINS, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
                  className={`${inputCls} mt-1`} />
              </label>
              <label className="text-xs text-subtle">Sieger: Rang-Punkte (0–{POLL_WINNER_RANK_POINTS})
                <NumberInput min="0" max={POLL_WINNER_RANK_POINTS} value={p.pollWinner.rankPoints}
                  onChange={e => p.onPollWinnerChange?.({ ...p.pollWinner!, rankPoints: Math.min(POLL_WINNER_RANK_POINTS, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
                  className={`${inputCls} mt-1`} />
              </label>
            </div>
            <p className="text-xs text-subtle">
              Gibt es zusätzlich zu den Tabellenpunkten der Umfrage. Beides auf 0: Sieger bekommen nur Tabellenpunkte.
              Gilt für offene und neue Termine und die Abstimmung zum Saisonabschluss. Abgeschlossene Termine behalten ihre Belohnungen, auch beim Neuberechnen.
            </p>
          </div>
        )}

        {isSpecial && special && p.canEditPolls && (
          <div className="mt-3 space-y-3 rounded-control border border-violet-500/25 bg-violet-500/5 p-3">
            <label className="flex items-center gap-2 text-sm text-fg cursor-pointer select-none">
              <input type="checkbox" checked={special.polls.enabled} onChange={e => setPolls({ enabled: e.target.checked })} className="w-4 h-4 accent-primary" />
              Umfragen belohnen (Sieger und Abstimmen)
            </label>
            <p className="text-xs text-subtle">Werte vor dem Special-Bonus — ausgezahlt wird ×{SPECIAL_BONUS_FACTOR}.</p>
            {special.polls.enabled && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-subtle">Sieger: Münzen (0–{SPECIAL_LIMITS.pollWinnerCoins})</label>
                  <NumberInput min="0" max={SPECIAL_LIMITS.pollWinnerCoins} value={special.polls.winnerCoins}
                    onChange={e => setPolls({ winnerCoins: Math.min(SPECIAL_LIMITS.pollWinnerCoins, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
                    className={inputCls} />
                </div>
                <div>
                  <label className="text-xs text-subtle">Sieger: Rang-Punkte (0–{SPECIAL_LIMITS.pollWinnerRankPoints})</label>
                  <NumberInput min="0" max={SPECIAL_LIMITS.pollWinnerRankPoints} value={special.polls.winnerRankPoints}
                    onChange={e => setPolls({ winnerRankPoints: Math.min(SPECIAL_LIMITS.pollWinnerRankPoints, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
                    className={inputCls} />
                </div>
                <div>
                  <label className="text-xs text-subtle">Abstimmen: Rang-Punkte</label>
                  <select value={special.polls.voteRankPoints} onChange={e => setPolls({ voteRankPoints: Number(e.target.value) })} className={inputCls}>
                    {[0, 1, 2].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {seasonBonusAllowed(type) && p.isSeries && p.seasonBonus && (
        <div className="rounded-control border border-amber-500/25 bg-amber-500/5 px-4 py-3 space-y-2">
          <p className="text-sm font-semibold text-fg">Saisonbonus <span className="font-normal text-subtle">(optional, für Platz 1–3 der Endtabelle{isSpecial && p.canEditPodium ? `, Eingabe vor dem Bonus — ausgezahlt ×${SPECIAL_BONUS_FACTOR}` : ""})</span></p>
          {p.canEditPodium && <p className="text-xs text-subtle">Wird beim Abschluss der Reihe ausgezahlt. Alles auf 0 lassen = kein Saisonbonus.</p>}
          {p.canEditPodium ? (
            <div className="grid grid-cols-3 gap-2">
              {p.seasonBonus.map((b, i) => (
                <div key={b.place} className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-subtle"><PlaceMedal place={b.place} /> Platz {b.place}</div>
                  <div className="flex items-center gap-1.5" title="Münzen">
                    <span className="shrink-0"><CoinIcon size={16} /></span>
                    <NumberInput min="0" max={SPECIAL_LIMITS.seasonBonusCoins} value={b.coins} aria-label={`Saisonbonus Münzen Platz ${b.place}`}
                      onChange={e => p.onSeasonBonusChange?.(p.seasonBonus!.map((x, j) => j === i ? { ...x, coins: Math.min(SPECIAL_LIMITS.seasonBonusCoins, Math.max(0, Math.round(Number(e.target.value) || 0))) } : x))}
                      className={inputCls} />
                  </div>
                  <div className="flex items-center gap-1.5" title="Rang-Punkte">
                    <span className="shrink-0"><RankPointsIcon size={16} /></span>
                    <NumberInput min="0" max={SPECIAL_LIMITS.seasonBonusRankPoints} value={b.rankPoints} aria-label={`Saisonbonus Rang-Punkte Platz ${b.place}`}
                      onChange={e => p.onSeasonBonusChange?.(p.seasonBonus!.map((x, j) => j === i ? { ...x, rankPoints: Math.min(SPECIAL_LIMITS.seasonBonusRankPoints, Math.max(0, Math.round(Number(e.target.value) || 0))) } : x))}
                      className={inputCls} />
                  </div>
                  <p className="text-[11px] text-subtle">ausgezahlt: {seasonBonusPayout([b], type)[0].coins} Münzen · {seasonBonusPayout([b], type)[0].rankPoints} RP</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {p.seasonBonus.some(b => b.coins + b.rankPoints > 0)
                ? seasonBonusPayout(p.seasonBonus, type).map(b => `Platz ${b.place}: ${fmt(b.coins, b.rankPoints)}`).join(" · ")
                : "Kein Saisonbonus"} <span className="text-xs text-subtle">— stellen Admins ein.</span>
            </p>
          )}
        </div>
      )}
      {!seasonBonusAllowed(type) && p.isSeries && (
        <p className="px-1 text-xs text-subtle">Reihen: Jeder Termin zählt wie ein eigenes Event, es gibt keinen Saisonbonus.</p>
      )}
    </div>
  );
}
