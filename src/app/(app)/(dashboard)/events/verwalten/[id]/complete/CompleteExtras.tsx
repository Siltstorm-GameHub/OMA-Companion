"use client";
import { formatDecimal } from "@/lib/format-number";
import TablePointsIcon from "@/components/TablePointsIcon";
import { Trophy, Flame } from "@/components/icons";
import { statDisplayName } from "@/lib/series-event-points";
import { userName, Avatar } from "./complete-shared";
import type { EventComplete } from "./useEventComplete";

/** Abschnitt "Extras": MVP, Dominion Bonus, Zuschauer. */
export default function CompleteExtras({ ctx }: { ctx: EventComplete }) {
  const { spectatorActivity, registeredUsers, spectatorUsers, userStats, seriesStatConfig, spectatorRewardJson, isFinishedSummary, winnerStatField, mvpUserId, setMvpUserId, spectatorAttended, setSpectatorAttended, dominionCfg, dominionTriggerLabel, dominionChanges, dominionAwarded, effectiveSpectatorCoins, stepNo } = ctx;
  return (
    <section id="schritt-extras" aria-label="Extras" className="space-y-3 scroll-mt-20">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
            <span className="w-5 h-5 rounded-full bg-primary/15 text-primary-fg text-xs flex items-center justify-center">{stepNo("Extras")}</span>
            Extras
          </h2>
          <div className="grid gap-3 lg:grid-cols-2 items-start">
          {/* MVP */}
          {seriesStatConfig?.mvpStatField && (
            <div className="rounded-control p-4 space-y-3" style={{ background: "color-mix(in srgb, var(--color-primary) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-primary) 15%, transparent)" }}>
              <div className="flex items-center gap-2">
                <TablePointsIcon size={14} />
                <span className="text-xs font-semibold text-primary-fg">
                  MVP{" "}
                  <span className="font-normal text-subtle">(+1 auf „{seriesStatConfig.mvpStatField}“ in der Reihen-Tabelle)</span>
                </span>
              </div>
              {isFinishedSummary ? (
                mvpUserId ? (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-control bg-primary/10 border border-primary/20">
                    <Avatar u={registeredUsers.find(u => u.id === mvpUserId) ?? { id: mvpUserId, name: mvpUserId, username: null, image: null }} size={6} />
                    <span className="text-sm text-fg flex-1 truncate">{userName(registeredUsers.find(u => u.id === mvpUserId) ?? { id: mvpUserId, name: mvpUserId, username: null, image: null })}</span>
                  </div>
                ) : (
                  <p className="text-sm text-subtle italic">Kein MVP</p>
                )
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  <label className="flex items-center gap-3 px-3 py-2 rounded-control hover:bg-surface-2 cursor-pointer transition-colors">
                    <input type="radio" name="mvp" value="" checked={mvpUserId === ""} onChange={() => setMvpUserId("")} className="accent-primary" />
                    <span className="text-sm text-subtle italic">Kein MVP</span>
                  </label>
                  {registeredUsers.map(u => (
                    <label key={u.id} className={`flex items-center gap-3 px-3 py-2 rounded-control cursor-pointer transition-colors ${
                      mvpUserId === u.id ? "bg-primary/10 border border-primary/20" : "hover:bg-surface-2"
                    }`}>
                      <input type="radio" name="mvp" value={u.id} checked={mvpUserId === u.id} onChange={() => setMvpUserId(u.id)} className="accent-primary shrink-0" />
                      <Avatar u={u} size={6} />
                      <span className="text-sm text-fg flex-1 truncate">{userName(u)}</span>
                      {winnerStatField && userStats[u.id]?.[winnerStatField] != null && (
                        <span className="text-xs text-subtle tabular-nums shrink-0">
                          {formatDecimal(userStats[u.id][winnerStatField] ?? 0)} {statDisplayName(winnerStatField, seriesStatConfig?.tableScoring)}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dominion Bonus */}
          {dominionCfg?.enabled && (
            <div className="rounded-control p-4 space-y-2" style={{ background: "rgba(249,115,22,0.05)", border: "1px solid rgba(249,115,22,0.15)" }}>
              <div className="flex items-center gap-2">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-xs font-semibold text-orange-300">Dominion Bonus</span>
              </div>
              <p className="text-xs text-subtle">
                Bei {dominionCfg.threshold}x in Folge „{dominionTriggerLabel}&quot; gibt es
                {dominionCfg.coins > 0 ? ` ${dominionCfg.coins} Münzen` : ""}
                {dominionCfg.coins > 0 && dominionCfg.seriesPoints > 0 ? " + " : ""}
                {dominionCfg.seriesPoints > 0 ? ` ${dominionCfg.seriesPoints} Punkte` : ""}
                . Der Streak-Stand wird server-seitig geführt und ist vor dem Speichern nicht vorschaubar.
              </p>
              {dominionChanges ? (
                dominionAwarded.length > 0 ? (
                  <div className="space-y-1">
                    {dominionAwarded.map(([uid, c]) => {
                      const u = registeredUsers.find(x => x.id === uid) ?? spectatorUsers.find(x => x.id === uid);
                      return (
                        <div key={uid} className="flex items-center gap-2 text-sm text-fg">
                          <Trophy className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                          <span className="flex-1 truncate">{u ? userName(u) : uid}</span>
                          <span className="text-xs text-subtle shrink-0">
                            {c.coins > 0 ? `+${c.coins} Münzen` : ""}
                            {c.coins > 0 && c.seriesPoints > 0 ? " + " : ""}
                            {c.seriesPoints > 0 ? `+${c.seriesPoints} Punkte` : ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-subtle italic">Bei diesem Abschluss hat niemand den Bonus erreicht.</p>
                )
              ) : (
                <p className="text-xs text-subtle italic">Wird beim Speichern berechnet.</p>
              )}
            </div>
          )}

          {/* Zuschauer-Anwesenheit */}
          {spectatorUsers.length > 0 && spectatorRewardJson && (
            <div className="rounded-control p-4 space-y-3" style={{ background: "color-mix(in srgb, var(--color-primary) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-primary) 15%, transparent)" }}>
              <p className="text-xs font-semibold text-primary-fg">
                👁️ Zuschauer-Anwesenheit
                <span className="font-normal text-subtle ml-1">({effectiveSpectatorCoins} Münzen{spectatorRewardJson.rankPoints > 0 ? ` + ${spectatorRewardJson.rankPoints} RP` : ""} für Anwesende)</span>
              </p>
              {isFinishedSummary ? (
                <div className="space-y-1">
                  {spectatorUsers.filter(u => spectatorAttended.has(u.id)).map(u => (
                    <div key={u.id} className="flex items-center gap-3 px-3 py-2 rounded-control bg-primary/10 border border-primary/20">
                      <Avatar u={u} size={5} />
                      <span className="text-sm text-fg flex-1 truncate">{userName(u)}</span>
                    </div>
                  ))}
                  {spectatorUsers.every(u => !spectatorAttended.has(u.id)) && (
                    <p className="text-sm text-subtle italic">Niemand anwesend.</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Punkt 5: Bulk-Aktionen statt jeden Zuschauer einzeln anklicken zu müssen */}
                  <div className="flex items-center gap-2">
                    <button type="button"
                      onClick={() => setSpectatorAttended(new Set(spectatorUsers.map(u => u.id)))}
                      className="text-xs text-primary hover:text-primary-fg transition-colors">
                      Alle anwesend
                    </button>
                    <span className="text-subtle/60">·</span>
                    <button type="button"
                      onClick={() => setSpectatorAttended(new Set())}
                      className="text-xs text-subtle hover:text-fg transition-colors">
                      Keiner anwesend
                    </button>
                    <button type="button"
                      onClick={() => setSpectatorAttended(new Set(spectatorUsers.filter(u => spectatorActivity[u.id]?.length).map(u => u.id)))}
                      className="text-xs text-muted hover:text-fg transition-colors">
                      Nur Aktive
                    </button>
                    <span className="text-xs text-subtle ml-auto">
                      {spectatorAttended.size}/{spectatorUsers.length} anwesend
                    </span>
                  </div>
                  {spectatorUsers.map(u => (
                    <label key={u.id} className={`flex items-center gap-3 px-3 py-2 rounded-control cursor-pointer transition-colors ${
                      spectatorAttended.has(u.id) ? "bg-primary/10 border border-primary/20" : "bg-surface-2 border border-transparent hover:border-line"
                    }`}>
                      <input type="checkbox" checked={spectatorAttended.has(u.id)}
                        onChange={e => setSpectatorAttended(prev => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(u.id); else next.delete(u.id);
                          return next;
                        })}
                        className="accent-primary shrink-0" />
                      <Avatar u={u} size={5} />
                      <span className="text-sm text-fg flex-1 truncate">{userName(u)}</span>
                      {/* Aktivität beim Event als Entscheidungshilfe */}
                      <span className={`text-xs shrink-0 ${spectatorActivity[u.id]?.length ? "text-primary-fg/80" : "text-subtle"}`}>
                        {spectatorActivity[u.id]?.length ? spectatorActivity[u.id].join(" · ") : "keine Aktivität"}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          </div>
        </section>
  );
}
