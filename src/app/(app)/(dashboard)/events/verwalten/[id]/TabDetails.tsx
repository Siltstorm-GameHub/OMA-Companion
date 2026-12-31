"use client";
import { ruleCategory } from "@/lib/event-rules-guard";
import GenreField from "@/components/GenreField";
import Image from "next/image";
import Link from "next/link";
import { Repeat } from "@/components/icons";
import { Trophy, AlertTriangle, Tv2, Clapperboard } from "@/components/icons";
import { EventCategory } from "@prisma/client";
import GameNameInput from "@/components/GameNameInput";
import DiscordChannelSelect, { useDiscordChannelName } from "@/components/DiscordChannelSelect";
import SeriesOverrideField from "@/components/SeriesOverrideField";
import { useState } from "react";
import ImageUploadField from "@/components/ImageUploadField";
import GameCoverPresetHint from "@/components/GameCoverPresetHint";
import OmaOriginalToggle from "@/components/OmaOriginalToggle";
import { isBlocksGame, isOmaOriginalSeries } from "@/lib/oma-original";
import { EVENT_COVER_PRESETS } from "@/lib/event-cover-presets";
import PublishStatusPanel from "./PublishStatusPanel";
import BlocksEventSettings from "@/components/blocks/BlocksEventSettings";
import { fromDatetimeLocalBerlin, formatBerlinDate } from "@/lib/time";
import GameCover from "@/components/GameCover";
import { EVENT_KIND_LABEL, type EventKind } from "@/lib/event-placement";
import { NumberInput } from "@/components/ui/NumberInput";
import { parseTermTemplate } from "@/lib/series-term-template";
import FormatPicker from "@/components/FormatPicker";
import { CATEGORIES, STATUS_OPTIONS, STATUS_STYLES, inputCls, labelCls, STATUS_LABELS_DE, Panel, Switch, SeriesValueHint } from "./edit-shared";
import type { EventEdit } from "./useEventEdit";
import TeamModeFields from "@/components/teams/TeamModeFields";
import RegistrationGateFields from "@/components/events/RegistrationGateFields";
import AutoCompleteField from "@/components/events/AutoCompleteField";
import ReportGraceField from "@/components/events/ReportGraceField";
import { canAutoComplete, isChallenge } from "@/lib/challenge";
import { parseSchedule } from "@/lib/series-schedule";
import { parseGate } from "@/lib/registration-gate";

/** Eingabe eines datetime-local-Felds als Datum, null bei leerer oder unvollständiger Eingabe */
function localDate(v: string): Date | null {
  if (!v) return null;
  try { const d = fromDatetimeLocalBerlin(v); return isNaN(d.getTime()) ? null : d; } catch { return null; }
}

function ChannelName({ id }: { id: string }) {
  return <>{useDiscordChannelName(id) ?? "Kanal der Reihe"}</>;
}

/** Reiter "Details": Grunddaten, Zeit und Teilnahme, Darstellung, Vorschau, Sichtbarkeit, Erweitert. */
export default function TabDetails({ ctx }: { ctx: EventEdit }) {
  const { registrationClosesAt, setRegistrationClosesAt, event, squads, isModerator, status, loading, undoCompletion, title, setTitle, description, setDescription, rules, setRules, game, setGame, genre, setGenre, category, setCategory, startAt, setStartAt, endAt, setEndAt, maxPlayers, setMaxPlayers, discordChannelId, setDiscordChannelId, propagateTitleDesc, setPropagateTitleDesc, isBlocksEvent, blocks, setBlocks, blocksKindLocked, blocksLockedReason, titleDescChanged, previewParticipationCoins, eventKind, setEventKind, kindLocked, tmtFormat, setTmtFormat, tmtPlayHomeAway, setTmtPlayHomeAway, tmtLoading, hasTournament, hidden, setHidden, registrationLocked, setRegistrationLocked, spectatorMode, setSpectatorMode, omaOriginal, setOmaOriginal, squadId, setSquadId, twitchClipUrl, setTwitchClipUrl, coverImageUrl, setCoverImageUrl, allPartners, selectedPartnerIds, setSelectedPartnerIds, partnersLoaded, partnersOpen, setPartnersOpen, seriesGame, seriesDiscord, pickStatus, saveTmtSettings, isUpcoming, isSeriesEvent, playerCount, selectedPartners, backHref } = ctx;
  // Feste Regeln (lib/event-rules-guard.ts): Eventtyp = Kategorie, Team-Events immer Training,
  // Turnier immer mit Sieger, Zuschauer nur bei Special
  const startDate = localDate(startAt);
  const challengeInput = startDate && {
    startAt: startDate, endAt: localDate(endAt), format: event.format, game: game || null, teamMode: ctx.teamMode, series: event.series ?? null,
  };
  const challenge = !!challengeInput && isChallenge(challengeInput);
  const autoCapable = !!challengeInput && canAutoComplete(challengeInput);
  const teamBound = !!(squadId || event.series?.squadId);
  const ruleCat = ruleCategory(category, teamBound);
  // Mitglieder: von einem Mod ausgeblendet → nicht selbst einblendbar; wartet auf Freigabe → keine Ankündigung
  const lockedByMod = !isModerator && !!(event.hiddenByModAt || event.series?.hiddenByModAt);
  const awaitingApproval = event.approvalStatus === "pending" || event.series?.approvalStatus === "pending";
  // Reihen-Termin: Regelwerk, Spielerzahl und Kanal kommen aus der Reihe — Eingabe nur als Abweichung
  const seriesRules = event.series?.rules?.trim() || null;
  const [rulesOpenState, setRulesOpen] = useState(false);
  const rulesOpen = rulesOpenState || !!rules.trim();
  const seriesTplMax = (() => {
    const t = event.series ? parseTermTemplate(event.series.termTemplateJson) : null;
    return t && !t.team ? (t.maxPlayers?.toString() ?? "") : null;
  })();
  const [playersOpenState, setPlayersOpen] = useState(false);
  const playersOpen = playersOpenState || (seriesTplMax !== null && maxPlayers !== seriesTplMax);
  const [discordOpenState, setDiscordOpen] = useState(false);
  const discordOpen = discordOpenState || (!!discordChannelId && discordChannelId !== seriesDiscord);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
          <div className="space-y-4 min-w-0">
            {/* Reihen-Termin ohne Turnier (z.B. versehentlich gelöscht) — sonst gäbe es keinen Weg zurück */}
            {isSeriesEvent && !hasTournament && (
              <div className="rounded-control p-4 border border-danger/30 bg-danger-soft space-y-3">
                <p className="text-sm font-medium text-danger flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Kein Turnier vorhanden
                </p>
                <p className="text-xs text-subtle">
                  Dieser Termin hat kein Format, deshalb fehlt der Reiter „Spielplan“. Format wählen und erstellen,
                  um ihn wiederherzustellen. Vorherige Matches und Ergebnisse lassen sich dabei nicht wiederherstellen.
                </p>
                <FormatPicker value={tmtFormat} onChange={setTmtFormat} homeAway={{ checked: tmtPlayHomeAway, onChange: setTmtPlayHomeAway }} />
                <button onClick={() => saveTmtSettings()} disabled={tmtLoading}
                  className="w-full flex items-center justify-center gap-2 rounded-control py-2.5 text-sm font-semibold text-fg bg-red-700 hover:bg-red-600 transition-colors disabled:opacity-50">
                  <Trophy className="w-4 h-4" />
                  {tmtLoading ? "Wird erstellt…" : "Format anlegen und Reiter wiederherstellen"}
                </button>
              </div>
            )}

            {/* ── Grunddaten ── */}
            <Panel title="Grunddaten">
              {isSeriesEvent ? (
                <p className="text-xs text-subtle">
                  Titel, Spiel, Regeln und Belohnungen kommen aus der Eventreihe{" "}
                  <Link href={backHref} className="text-primary hover:text-primary-fg">{event.series.name}</Link>.
                </p>
              ) : (
                <>
                  <div>
                    <label className={labelCls}>Titel</label>
                    <input type="text" value={title} onChange={e => setTitle(e.target.value)} className={inputCls} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={`${labelCls} flex items-center justify-between`}>
                        <span>Spiel</span>
                        {event.series && seriesGame && (
                          <SeriesValueHint seriesId={event.series.id} tab="general" differs={!!game && seriesGame !== game}
                            seriesLabel={seriesGame} onReset={() => setGame(seriesGame)} />
                        )}
                      </label>
                      <GameNameInput value={game} onChange={setGame} placeholder="z.B. Valorant" className={inputCls} />
                      {!isBlocksEvent && <GameCoverPresetHint game={game} cover={coverImageUrl} onPickCover={setCoverImageUrl} />}
                    </div>
                    <div>
                      <label className={`${labelCls} flex items-center justify-between`}>
                        <span>Eventtyp</span>
                      </label>
                      {teamBound ? (
                        <p className="py-1.5 text-sm text-fg">🎓 Training <span className="text-xs text-subtle">— Team-Events sind immer Training</span></p>
                      ) : event.series ? (
                        // Reihen-Termine haben immer den Eventtyp der Reihe (serverseitig erzwungen)
                        <p className="py-1.5 text-sm text-fg">
                          {(() => { const c = CATEGORIES.find(x => x.value === ruleCategory(event.series!.category, false)); return c ? `${c.emoji} ${c.label}` : "—"; })()}
                          <span className="text-xs text-subtle"> — wird in der Reihe eingestellt · </span>
                          <Link href={`/events/verwalten/reihen/${event.series.id}?tab=general`} className="text-xs text-primary hover:text-primary-fg">Reihe bearbeiten →</Link>
                        </p>
                      ) : (
                        <select value={ruleCat} disabled={kindLocked}
                          onChange={e => { const c = e.target.value as EventCategory; setCategory(c); if (c === "competitive") setEventKind("tournament"); if (c !== "special") setSpectatorMode(false); }}
                          className={`${inputCls} disabled:opacity-60`}>
                          {CATEGORIES.filter(c => c.value !== "special" || isModerator || ruleCat === "special").map(cat => (
                            <option key={cat.value} value={cat.value} disabled={cat.value === "special" && !isModerator}>{cat.emoji} {cat.label}</option>
                          ))}
                        </select>
                      )}
                    </div>
                    {ruleCat !== "competitive" && (
                    <div>
                      <label className={labelCls}>Gibt es Sieger?</label>
                      <select value={eventKind} disabled={kindLocked} onChange={e => setEventKind(e.target.value as EventKind)}
                        title={kindLocked ? "Nach dem Abschluss nicht mehr änderbar" : undefined}
                        className={`${inputCls} disabled:opacity-60`}>
                        {(["community", "tournament"] as const).map(k => (
                          <option key={k} value={k}>{EVENT_KIND_LABEL[k].emoji} {EVENT_KIND_LABEL[k].label}</option>
                        ))}
                      </select>
                      {eventKind === "community" && !kindLocked && (
                        <p className="mt-1 text-xs text-violet-300/80">Keine Platzierung — alle bekommen 20 Münzen und 1 Rang-Punkt fürs Mitmachen.</p>
                      )}
                      {kindLocked && <p className="mt-1 text-xs text-subtle">Nach dem Abschluss nicht mehr änderbar.</p>}
                    </div>
                    )}
                  </div>
                  {isBlocksEvent && (
                    <BlocksEventSettings value={blocks} onChange={setBlocks} kindLocked={blocksKindLocked}
                      lockedReason={blocksLockedReason} inputCls={inputCls} labelCls={labelCls} />
                  )}
                  <GenreField game={game} value={genre} onChange={setGenre} label="Genre (Wanderpokal)" labelCls={labelCls} />
                  <div>
                    <label className={labelCls}>Beschreibung</label>
                    <textarea value={description} onChange={e => setDescription(e.target.value)}
                      rows={3} placeholder="Wird auch im Discord angezeigt" className={`${inputCls} resize-none`} />
                  </div>
                  {seriesRules ? (
                    <SeriesOverrideField label="Regelwerk" labelCls={labelCls} seriesValue={seriesRules.split("\n")[0].slice(0, 80)}
                      open={rulesOpen} onOpen={() => { setRulesOpen(true); if (!rules.trim()) setRules(seriesRules); }}
                      onReset={() => { setRulesOpen(false); setRules(""); }}>
                      <textarea value={rules} onChange={e => setRules(e.target.value)}
                        rows={4} placeholder="Regelwerk nur für diesen Termin" className={`${inputCls} resize-none`} />
                    </SeriesOverrideField>
                  ) : (
                  <div>
                    <label className={labelCls}>Regelwerk</label>
                    <textarea value={rules} onChange={e => setRules(e.target.value)}
                      rows={4} placeholder="Wird über dem Punktesystem angezeigt" className={`${inputCls} resize-none`} />
                  </div>
                  )}
                  {event.series && titleDescChanged && (
                    <label className="flex items-center gap-2 cursor-pointer text-sm">
                      <input type="checkbox" checked={propagateTitleDesc} onChange={e => setPropagateTitleDesc(e.target.checked)}
                        className="rounded accent-primary" />
                      <span className="text-primary text-xs flex items-center gap-1">
                        <Repeat className="w-3 h-3" />
                        Titel und Beschreibung auf alle Events von „{event.series.name}“ anwenden
                      </span>
                    </label>
                  )}
                </>
              )}
            </Panel>

            {/* ── Zeit und Teilnahme ── */}
            <Panel title="Zeit und Teilnahme">
              <div className={`grid gap-3 ${isSeriesEvent ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                <div>
                  <label className={labelCls}>Start</label>
                  <input type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Ende (optional)</label>
                  <input type="datetime-local" value={endAt} onChange={e => setEndAt(e.target.value)} className={inputCls} />
                </div>
                {!isSeriesEvent && !(event.type === "tournament" && !isBlocksEvent) && (
                  seriesTplMax !== null ? (
                    <SeriesOverrideField label="Max. Spieler" labelCls={labelCls} seriesValue={seriesTplMax ? `max. ${seriesTplMax} Spieler` : "unbegrenzt"}
                      open={playersOpen} onOpen={() => setPlayersOpen(true)} onReset={() => { setPlayersOpen(false); setMaxPlayers(seriesTplMax); }}>
                      <NumberInput min={2} value={maxPlayers} onChange={e => setMaxPlayers(e.target.value)} placeholder="unbegrenzt" className={inputCls} />
                    </SeriesOverrideField>
                  ) : (
                  <div>
                    <label className={labelCls}>Max. Spieler</label>
                    <NumberInput min={2} value={maxPlayers} onChange={e => setMaxPlayers(e.target.value)} placeholder="unbegrenzt" className={inputCls} />
                  </div>
                  )
                )}
              </div>
              {(event.type === "tournament" && !isBlocksEvent) && (
                <TeamModeFields
                  teamMode={ctx.teamMode} setTeamMode={ctx.setTeamMode} max={maxPlayers} setMax={setMaxPlayers}
                  teamSize={ctx.teamSize} setTeamSize={ctx.setTeamSize} teamMaxRoster={ctx.teamMaxRoster} setTeamMaxRoster={ctx.setTeamMaxRoster}
                  locked={ctx.teamModeLocked} inputCls={inputCls} labelCls={labelCls} />
              )}
              <DateHints scheduleMode={event.series?.scheduleMode ?? null} slotIndex={event.slotIndex ?? null} startAt={startAt} endAt={endAt} challenge={challenge} />
              {challenge && (
                <ReportGraceField value={ctx.reportGraceHours} onChange={ctx.setReportGraceHours} endAt={localDate(endAt)}
                  inherited={event.series?.scheduleMode === "runden" ? parseSchedule(event.series.scheduleJson)?.reportGraceHours ?? null : undefined} />
              )}
              {isModerator && autoCapable && (
                <AutoCompleteField value={ctx.autoComplete} onChange={ctx.setAutoComplete}
                  inherited={event.series?.scheduleMode === "runden" ? parseSchedule(event.series.scheduleJson)?.autoComplete === true : undefined} />
              )}
              {isSeriesEvent && event.series?.scheduleMode && (
                <p className="text-xs text-subtle">Spieler-Limit legst du in der Reihe fest (<Link href={`/events/verwalten/reihen/${event.series!.id}?tab=schedule`} className="text-primary-fg hover:underline">Reiter „Termine“ → Vorlage</Link>).</p>
              )}
              {!registrationLocked && ctx.checkInEnabled && event.type === "tournament" && !registrationClosesAt && (
                <p className="text-xs text-subtle">Anmeldeschluss: Mit Check-in läuft die Anmeldung bis zum Start, die Spieler checken vorher ein.</p>
              )}
              {!registrationLocked && !(ctx.checkInEnabled && event.type === "tournament" && !registrationClosesAt) && (
                <div>
                  <label className={labelCls}>Anmeldeschluss (optional)</label>
                  <input type="datetime-local" value={registrationClosesAt} onChange={e => setRegistrationClosesAt(e.target.value)} className={inputCls} />
                  <p className="text-xs text-subtle mt-1">Leer = Anmeldung bis zum Start. Praktisch bei Turnieren, damit vor der Auslosung niemand mehr dazukommt.</p>
                  {registrationClosesAt && startAt && registrationClosesAt > startAt && (
                    <p className="text-xs text-amber-300 mt-1">Liegt nach dem Start, die Anmeldung schließt trotzdem schon beim Start.</p>
                  )}
                </div>
              )}
              <Switch checked={!registrationLocked} onChange={v => setRegistrationLocked(!v)}
                label="Selbst anmelden erlaubt"
                hint={registrationLocked ? "Nur du trägst Teilnehmer ein (Reiter Teilnehmer)" : "Mitglieder melden sich selbst an"} />
              {!registrationLocked && ctx.gateAvail && (
                <RegistrationGateFields value={ctx.registrationGate} onChange={ctx.setRegistrationGate}
                  inherited={event.series ? parseGate(event.series.registrationGateJson) : undefined} />
              )}
              {ruleCat === "special" && (
              <Switch checked={spectatorMode} onChange={setSpectatorMode}
                label="Zuschauer erlauben"
                hint={spectatorMode ? "Mitglieder können sich bis zum Abschluss als Zuschauer anmelden (40 Münzen + 2 Rang-Punkte)" : "Nur Spieler"} />
              )}
              {(() => {
                // Reihe mit Vorlage für neue Termine: Zuschauer kommen von dort
                const tpl = event.series ? parseTermTemplate(event.series.termTemplateJson ?? null) : null;
                return tpl && event.series ? (
                  <div className="-mt-1 flex justify-end">
                    <SeriesValueHint seriesId={event.series.id} tab="schedule" differs={tpl.spectatorMode !== spectatorMode}
                      seriesLabel={tpl.spectatorMode ? "Zuschauer an" : "Zuschauer aus"} onReset={() => setSpectatorMode(tpl.spectatorMode)} />
                  </div>
                ) : null;
              })()}
              {squads.length > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-fg/90">Nur für ein Team</span>
                  <select value={squadId} onChange={e => setSquadId(e.target.value)}
                    className="rounded-control px-2.5 py-1.5 text-xs text-fg outline-none bg-surface-2 border border-line max-w-[55%]">
                    <option value="">Für alle offen</option>
                    {squads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
            </Panel>

            {/* ── Darstellung und Stream ── */}
            <Panel title="Darstellung und Stream">
              <ImageUploadField
                value={coverImageUrl}
                onChange={setCoverImageUrl}
                kind="event-cover"
                presetsOnly={!isModerator}
                presets={EVENT_COVER_PRESETS}
                label="Eigenes Event-Bild"
                hint="Optional. Ohne eigenes Bild greift das Spiel-Cover, sonst das Standard-Motiv. Empfohlen: 1200×630."
                previewAspect="1200/630"
              />
              <div>
                <label className={`${labelCls} flex items-center gap-1.5`}>
                  <Clapperboard className="w-3.5 h-3.5 text-[#9146ff]" /> Twitch-Clip (Highlight des Events)
                </label>
                <input type="url" value={twitchClipUrl} onChange={e => setTwitchClipUrl(e.target.value)}
                  placeholder="https://www.twitch.tv/clips/..." className={inputCls} />
              </div>
              {/* Streaming-Partner speichert nur ein Mod (PUT /api/admin/events/[id]/partners) — sonst Fehler beim Speichern */}
              {isModerator && <div className="rounded-control border border-line bg-surface-2">
                <button type="button" onClick={() => setPartnersOpen(o => !o)} aria-expanded={partnersOpen}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left">
                  <Tv2 className="w-4 h-4 text-[#9146ff]" />
                  <span className="text-sm text-fg/90">Streaming-Partner</span>
                  <span className="ml-auto truncate text-xs text-subtle">
                    {selectedPartnerIds.length === 0 ? "keine" : selectedPartners.length > 0 ? selectedPartners.map(p => p.name).join(", ") : `${selectedPartnerIds.length} ausgewählt`}
                  </span>
                </button>
                {partnersOpen && (
                  <div className="border-t border-line px-3 py-2 space-y-1.5">
                    {!partnersLoaded ? (
                      <p className="text-xs text-subtle">Lädt…</p>
                    ) : allPartners.length === 0 ? (
                      <p className="text-xs text-subtle">Keine Partner eingetragen. Im Admin-Bereich unter Twitch &amp; Clips → Partner anlegen.</p>
                    ) : allPartners.map(p => (
                      <label key={p.id} className="flex items-center gap-2.5 cursor-pointer group">
                        <input type="checkbox" checked={selectedPartnerIds.includes(p.id)}
                          onChange={e => setSelectedPartnerIds(ids => e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id))}
                          className="rounded accent-primary" />
                        <Image src={p.logoUrl} alt={p.name} width={20} height={20} className="rounded-full" />
                        <span className="text-sm text-fg/90 group-hover:text-fg transition-colors">{p.name}</span>
                        <span className="text-xs text-subtle">twitch.tv/{p.twitchLogin}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>}
              {isModerator && (
                <OmaOriginalToggle
                  kind="event"
                  checked={omaOriginal}
                  onChange={setOmaOriginal}
                  inheritedFromSeries={isOmaOriginalSeries(event.series)}
                  blocksGame={isBlocksGame(event.game)}
                />
              )}
            </Panel>
          </div>

          {/* ── Rechte Spalte: Vorschau, Sichtbarkeit, Erweitert ── */}
          <aside className="space-y-4 min-w-0">
            <Panel title="So sieht es aus">
              <div className="overflow-hidden rounded-control border border-line bg-surface-2">
                <div className="relative">
                  <GameCover game={game || title} coverUrl={coverImageUrl || null} className="w-full aspect-[1200/630]" rounded="rounded-none" fallbackVariant="plain" />
                  <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-8" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)" }}>
                    <p className="truncate text-sm font-semibold text-fg">{title || "Ohne Titel"}</p>
                  </div>
                </div>
                <p className="px-2.5 py-2 text-xs text-muted">
                  {startAt ? formatBerlinDate(fromDatetimeLocalBerlin(startAt), { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "kein Termin"}
                  {" · "}{playerCount}{maxPlayers ? `/${maxPlayers}` : ""} Spieler
                  {previewParticipationCoins > 0 && <> · +{previewParticipationCoins} Münzen</>}
                </p>
              </div>
              {!coverImageUrl && <p className="text-xs text-subtle">Ohne eigenes Bild zeigt die App das Spiel-Cover.</p>}
            </Panel>

            <Panel title="Sichtbarkeit">
              {lockedByMod ? (
                // Von einem Mod ausgeblendet: nur ein Mod kann es wieder einblenden (api/admin/events)
                <p className="rounded-control border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-rose-200">
                  Ein Mod hat dieses Event ausgeblendet. Nur ein Mod kann es wieder einblenden.
                </p>
              ) : (
                <Switch checked={!hidden} onChange={v => setHidden(!v)} label="Für alle sichtbar"
                  hint={hidden
                    ? (awaitingApproval ? "Nur in der Verwaltung sichtbar. Discord-Post und Push folgen erst nach der Freigabe durch einen Mod." : "Nur in der Verwaltung sichtbar. Beim Einblenden gehen Discord-Post und Push raus.")
                    : (awaitingApproval ? "In der App sichtbar. Discord-Post und Push folgen nach der Freigabe durch einen Mod." : "In der App, im Discord und per Push angekündigt")} />
              )}
              <PublishStatusPanel
                eventId={event.id}
                hidden={event.hidden}
                publishAt={event.publishAt ?? null}
                publishStateJson={event.publishStateJson ?? null}
                startAt={event.startAt}
              />
            </Panel>

            <Panel title="Erweitert">
              {event.completionData ? (
                // Abgeschlossen: der Status kommt aus dem Abschluss — zurück geht es nur über "Abschluss aufheben"
                <div className="space-y-1.5">
                  <p className="text-xs text-subtle">Abschluss aufheben</p>
                  <p className="text-xs text-subtle">
                    Bucht alle Belohnungen dieses Abschlusses zurück (Teilnahme, Platzierung, Zuschauer, Umfragen, Reihentabelle).
                    Danach kannst du das Event neu abschließen.
                  </p>
                  <button type="button" onClick={undoCompletion} disabled={loading}
                    className="text-xs font-semibold px-3 py-1.5 rounded-control border border-danger/30 text-danger hover:bg-danger-soft disabled:opacity-50">
                    Abschluss aufheben
                  </button>
                </div>
              ) : isModerator && (
              <div className="space-y-1.5">
                <p className="text-xs text-subtle">Status von Hand setzen</p>
                <div className="flex gap-1.5 flex-wrap">
                  {STATUS_OPTIONS.map(s => (
                    <button key={s} type="button" onClick={() => pickStatus(s)}
                      className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                        status === s ? STATUS_STYLES[s] : "text-subtle border-line hover:text-muted"
                      }`}>
                      {STATUS_LABELS_DE[s]}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-subtle">Normalerweise nicht nötig: Der Ablauf oben ergibt sich aus Startzeit und Abschluss. Beendet wird ein Event über „Event abschließen“.</p>
              </div>
              )}
              {isModerator && !isSeriesEvent && (
                seriesDiscord ? (
                  <SeriesOverrideField label="Discord-Kanal" labelCls={labelCls} seriesValue={<ChannelName id={seriesDiscord} />}
                    open={discordOpen} onOpen={() => setDiscordOpen(true)} onReset={() => { setDiscordOpen(false); setDiscordChannelId(""); }}>
                    <DiscordChannelSelect value={discordChannelId} onChange={setDiscordChannelId} emptyLabel="Wie Eventreihe" />
                  </SeriesOverrideField>
                ) : (
                <div>
                  <label className={labelCls}>Discord-Kanal</label>
                  <DiscordChannelSelect value={discordChannelId} onChange={setDiscordChannelId} emptyLabel="Standard (News-Kanal)" />
                </div>
                )
              )}
              <p className="text-xs text-subtle">Duplizieren und {isUpcoming ? "Absagen" : "Löschen"} findest du oben im ⋯-Menü.</p>
            </Panel>
          </aside>
        </div>
  );
}

/**
 * Was eine Datumsänderung hier bewirkt — sonst passiert es still: Runden ziehen die Nachbar-Runde mit,
 * feste Termine behalten ihren Platz in der Regel, Termine über 24 Std. gelten als Zeitraum-Event.
 */
function DateHints({ scheduleMode, slotIndex, startAt, endAt, challenge }: { scheduleMode: string | null; slotIndex: number | null; startAt: string; endAt: string; challenge: boolean }) {
  let longerThanDay = false;
  try {
    longerThanDay = !!startAt && !!endAt && fromDatetimeLocalBerlin(endAt).getTime() - fromDatetimeLocalBerlin(startAt).getTime() > 24 * 60 * 60 * 1000;
  } catch { /* unvollständige Eingabe */ }
  const hints: string[] = [];
  if (scheduleMode === "runden" && slotIndex != null) {
    hints.push(`Runde ${slotIndex + 1} einer Challenge-Reihe: Änderst du das Ende, beginnt die nächste Runde automatisch direkt danach. Änderst du den Start, endet die vorige direkt davor.`);
  } else if (scheduleMode === "termine" && slotIndex != null) {
    hints.push(`Termin ${slotIndex + 1} der Regel: Verschiebst du ihn, behält er seinen Platz — der nächste Termin kommt wieder regulär.`);
  } else if (scheduleMode === "termine") {
    hints.push("Sondertermin außerhalb der Regel — die übrigen Termine bleiben unberührt.");
  }
  if (longerThanDay && scheduleMode !== "runden") {
    hints.push(challenge
      ? "Länger als 24 Std. mit Wertungsformat: Das ist eine Challenge — jeder spielt, wann er will, und meldet sein Ergebnis selbst."
      : "Länger als 24 Std.: Das ist ein Zeitraum-Event — Anmeldung bis zum Ende offen, Anzeige mit Restlaufzeit statt „Live“.");
  }
  if (hints.length === 0) return null;
  return (
    <div className="space-y-1">
      {hints.map(h => <p key={h} className="text-xs text-primary-fg/90">ℹ️ {h}</p>)}
    </div>
  );
}
