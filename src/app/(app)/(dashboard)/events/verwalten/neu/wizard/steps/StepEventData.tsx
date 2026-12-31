"use client";
import GenreField from "@/components/GenreField";
import { genreMeta } from "@/lib/app-icons";
import { useState } from "react";
import { CHECK_IN_MINUTES } from "@/lib/checkin";
import ImageUploadField from "@/components/ImageUploadField";
import { EVENT_COVER_PRESETS } from "@/lib/event-cover-presets";
import GameNameInput from "@/components/GameNameInput";
import GameCoverPresetHint from "@/components/GameCoverPresetHint";
import DiscordChannelSelect, { useDiscordChannelName } from "@/components/DiscordChannelSelect";
import SeriesOverrideField from "@/components/SeriesOverrideField";
import { seriesTermDefaults } from "@/lib/series-term-template";
import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import BlocksEventSettings from "@/components/blocks/BlocksEventSettings";
import OmaOriginalToggle from "@/components/OmaOriginalToggle";
import StreamingPartnerPicker from "@/components/StreamingPartnerPicker";
import { inputCls, inputStyle, labelCls } from "../shared";
import type { EventWizard } from "../useEventWizard";
import { NumberInput } from "@/components/ui/NumberInput";
import TeamModeFields from "@/components/teams/TeamModeFields";
import RegistrationGateFields from "@/components/events/RegistrationGateFields";

// Anzeige der Spielerzahl aus der Termin-Vorlage der Reihe
function playersLabel(d: ReturnType<typeof seriesTermDefaults>): string {
  if (d.teamMode) return `${d.teamSize}er-Teams${d.maxPlayers ? `, max. ${d.maxPlayers} Teams` : ""}`;
  return d.maxPlayers ? `max. ${d.maxPlayers} Spieler` : "unbegrenzt";
}
function shorten(text: string, max = 80): string {
  const line = text.trim().split("\n")[0];
  return line.length > max ? `${line.slice(0, max)}…` : line;
}
function SeriesChannelName({ id }: { id: string }) {
  const name = useDiscordChannelName(id);
  return <>{name ?? "Kanal der Reihe"}</>;
}

// ── Step 1 (Event): Grunddaten ────────────────────────────────────────────────
export default function StepEventData({ w }: { w: EventWizard }) {
  const { series, squads, forceSquad, setEventType, title, setTitle, startAt, setStartAt, endAt, setEndAt, game, setGame, maxPlayers, setMaxPlayers, description, setDescription, discordChannelId, setDiscordChannelId, seriesMode, setSeriesMode, selectedSeriesId, setSelectedSeriesId, newSeriesName, setNewSeriesName, newSeriesDesc, setNewSeriesDesc, publishMode, setPublishMode, publishAt, setPublishAt, startInPast, eventRegistrationLocked, setEventRegistrationLocked, eventSquadId, setEventSquadId, eventDataProblem, inSeries, seriesProvides, seriesOverrides, openSeriesOverride, resetSeriesOverride, selectedSeries } = w;
  // Turnier mit Check-in: der Anmeldeschluss ergibt sich von selbst (bis zum Start, Check-in davor)
  const checkInAuto = w.eventType === "tournament" && !w.isBlocksEvent && w.checkInEnabled;
  const squadName = squads.find(s => s.id === eventSquadId)?.name;
  const publishSummary = [
    publishMode === "now" ? "Sofort veröffentlichen" : publishMode === "hidden" ? "Unsichtbar erstellen" : "Zu einem Zeitpunkt veröffentlichen",
    eventRegistrationLocked ? "Teilnehmer trägst du selbst ein"
      : w.registrationClosesAt && !checkInAuto ? "Anmeldung bis zum Anmeldeschluss" : "Anmeldung offen bis zum Start",
    ...(!forceSquad && squadName ? [`nur Team ${squadName}`] : []),
  ].join(" · ");
  // Offen, wenn schon etwas vom Standard abweicht (Vorlage, Entwurf)
  const [publishOpen, setPublishOpen] = useState(() => publishMode !== "now" || eventRegistrationLocked || !!w.registrationClosesAt || (!forceSquad && !!eventSquadId));
  return (
    <div className="space-y-4">
      <div className="rounded-control p-3 space-y-3" style={{ background: "var(--color-surface-2)", border: "1px solid color-mix(in srgb, var(--color-primary) 10%, transparent)" }}>
        <p className="text-xs text-muted font-semibold uppercase tracking-wider">Eventreihe</p>
        <div className="flex gap-2 flex-wrap">
          {(["none", "existing", "new"] as const).map(m => (
            <button key={m} type="button" onClick={() => setSeriesMode(m)}
              className="text-xs px-3 py-1.5 rounded-control transition-colors"
              style={seriesMode === m
                ? { background: "color-mix(in srgb, var(--color-primary) 18%, transparent)", border: "1px solid color-mix(in srgb, var(--color-primary) 35%, transparent)", color: "#2dd4bf" }
                : { background: "transparent", border: "1px solid var(--color-line)", color: "#6b7280" }}>
              {m === "none" ? "Einzelevent" : m === "existing" ? "Bestehende Reihe" : "Neue Reihe"}
            </button>
          ))}
        </div>
        {seriesMode === "existing" && (
          <select value={selectedSeriesId} onChange={e => setSelectedSeriesId(e.target.value)}
            className={inputCls} style={inputStyle}>
            <option value="">– Reihe auswählen –</option>
            {series.map(s => <option key={s.id} value={s.id}>{s.name} ({s._count.events} Events)</option>)}
          </select>
        )}
        {seriesMode === "new" && (
          <div className="space-y-2">
            <input type="text" value={newSeriesName} onChange={e => setNewSeriesName(e.target.value)}
              placeholder="Name der Reihe" className={inputCls} style={inputStyle} />
            <input type="text" value={newSeriesDesc} onChange={e => setNewSeriesDesc(e.target.value)}
              placeholder="Kurze Beschreibung (optional)" className={inputCls} style={inputStyle} />
          </div>
        )}
        {inSeries && (
          <p className="text-xs text-subtle">Spiel, Spielerzahl, Regelwerk und Discord-Kanal kommen aus der Reihe. Abweichen kannst du direkt am jeweiligen Feld.</p>
        )}
      </div>

      <div>
        <label className={labelCls}>Titel *</label>
        <input type="text" required value={title} onChange={e => setTitle(e.target.value)}
          placeholder="z.B. OMA Turnier Night" className={inputCls} style={inputStyle} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Datum & Uhrzeit (Start) *</label>
          <input type="datetime-local" required value={startAt} onChange={e => setStartAt(e.target.value)}
            className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label className={labelCls}>Ende (optional)</label>
          <input type="datetime-local" value={endAt} onChange={e => setEndAt(e.target.value)}
            className={inputCls} style={inputStyle} />
        </div>
      </div>
      {w.isPeriod && w.eventType === "tournament" && !w.isBlocksEvent && !w.teamMode && (
        <p className="text-xs text-subtle -mt-2">
          Länger als 24 Stunden: Mit den Formaten „Skill-Index-Modus“ und „Durchschnittswerte“ wird daraus eine
          Challenge. Bis wann Ergebnisse gemeldet werden können, legst du beim Format fest.
        </p>
      )}
      {startInPast && (
        <p className="text-xs text-amber-400 -mt-2">
          ⚠️ Der Start liegt in der Vergangenheit — die Selbst-Anmeldung ist dann sofort geschlossen und eine
          Ankündigung käme zu spät. Bitte Datum prüfen.
        </p>
      )}

      {(() => {
        const playerFields = w.eventType === "tournament" && !w.isBlocksEvent ? (
        <TeamModeFields
          teamMode={w.teamMode} setTeamMode={w.setTeamMode} max={maxPlayers} setMax={setMaxPlayers}
          teamSize={w.teamSize} setTeamSize={w.setTeamSize} teamMaxRoster={w.teamMaxRoster} setTeamMaxRoster={w.setTeamMaxRoster}
          inputCls={inputCls} inputStyle={inputStyle} labelCls={labelCls} />
      ) : (
        <div>
          <label className={labelCls}>Max. Spieler</label>
          <NumberInput min="2" value={maxPlayers} onChange={e => setMaxPlayers(e.target.value)}
            placeholder="unbegrenzt" className={inputCls} style={inputStyle} />
        </div>
      );
        return seriesProvides.players ? (
          <SeriesOverrideField label="Spielerzahl" labelCls={labelCls} seriesValue={playersLabel(seriesTermDefaults(selectedSeries!))}
            open={seriesOverrides.players} onOpen={() => openSeriesOverride("players")} onReset={() => resetSeriesOverride("players")}>
            {playerFields}
          </SeriesOverrideField>
        ) : playerFields;
      })()}

      {seriesProvides.game ? (
        <SeriesOverrideField label="Spiel" labelCls={labelCls} seriesValue={selectedSeries!.fixedGame}
          open={seriesOverrides.game} onOpen={() => openSeriesOverride("game")} onReset={() => resetSeriesOverride("game")}>
      <div>
        <GameNameInput value={game} onChange={(v) => { setGame(v); if (v === BLOCKS_GAME) setEventType("tournament"); }}
          placeholder="z.B. Rocket League, R6 Siege …" className={inputCls} style={inputStyle} />
        {game !== BLOCKS_GAME && (
          <GameCoverPresetHint game={game} cover={w.eventCoverUrl} onPickCover={w.setEventCoverUrl} />
        )}
        {game !== BLOCKS_GAME && (
          <button type="button" onClick={() => { setGame(BLOCKS_GAME); setEventType("tournament"); }}
            className="mt-1.5 inline-flex items-center gap-1 text-xs text-primary-fg hover:text-fg">
            🧱 Event für unser App-Spiel OMA Blocks (Versus-Turnier oder Challenge)
          </button>
        )}
      </div>
        </SeriesOverrideField>
      ) : (
      <div>
        <label className={labelCls}>Spiel</label>
        <GameNameInput value={game} onChange={(v) => { setGame(v); if (v === BLOCKS_GAME) setEventType("tournament"); }}
          placeholder="z.B. Rocket League, R6 Siege …" className={inputCls} style={inputStyle} />
        {game !== BLOCKS_GAME && (
          <GameCoverPresetHint game={game} cover={w.eventCoverUrl} onPickCover={w.setEventCoverUrl} />
        )}
        {game !== BLOCKS_GAME && (
          <button type="button" onClick={() => { setGame(BLOCKS_GAME); setEventType("tournament"); }}
            className="mt-1.5 inline-flex items-center gap-1 text-xs text-primary-fg hover:text-fg">
            🧱 Event für unser App-Spiel OMA Blocks (Versus-Turnier oder Challenge)
          </button>
        )}
      </div>
      )}

      {/* Genre = Wanderpokal, für den das Event zählt. Termine einer Reihe mit Genre übernehmen das der Reihe */}
      {inSeries && selectedSeries?.genre ? (
        <p className="text-xs text-subtle">Wanderpokal: kommt aus der Reihe ({genreMeta(selectedSeries.genre)?.label ?? selectedSeries.genre}).</p>
      ) : game !== BLOCKS_GAME && (
        <GenreField game={game} value={w.genre} onChange={w.setGenre} label="Genre (Wanderpokal)" labelCls={labelCls} />
      )}

      {w.isBlocksEvent && (
        <BlocksEventSettings
          value={w.blocks}
          onChange={w.setBlocks}
          checkIn={{ enabled: w.checkInEnabled, setEnabled: w.setCheckInEnabled }}
          inputCls={inputCls}
          labelCls={labelCls}
          inputStyle={inputStyle}
        />
      )}


      <div>
        <label className={labelCls}>Beschreibung (optional)</label>
        <textarea value={description} onChange={e => setDescription(e.target.value)}
          rows={2} placeholder="Wird in Discord angezeigt"
          className={`${inputCls} resize-none`} style={inputStyle} />
      </div>

      {seriesProvides.rules ? (
        <SeriesOverrideField label="Regelwerk" labelCls={labelCls} seriesValue={shorten(selectedSeries!.rules!)}
          open={seriesOverrides.rules} onOpen={() => openSeriesOverride("rules")} onReset={() => resetSeriesOverride("rules")}>
          <textarea value={w.eventRules} onChange={e => w.setEventRules(e.target.value)}
            rows={4} placeholder="Regelwerk nur für diesen Termin" className={`${inputCls} resize-y`} style={inputStyle} />
        </SeriesOverrideField>
      ) : (
      <div>
        <label className={labelCls}>Regelwerk (optional)</label>
        <textarea value={w.eventRules} onChange={e => w.setEventRules(e.target.value)}
          rows={3} placeholder="Wird auf der Eventseite über dem Punktesystem angezeigt"
          className={`${inputCls} resize-y`} style={inputStyle} />
      </div>
      )}

      <ImageUploadField
        value={w.eventCoverUrl}
        onChange={w.setEventCoverUrl}
        kind="event-cover"
        presetsOnly={w.isCommunity}
        presets={EVENT_COVER_PRESETS}
        label="Event-Bild (optional)"
        hint={w.isCommunity ? "Wähle eine Vorlage. Ohne Bild greift das Spiel-Cover, sonst das Standard-Motiv." : "Vorlage wählen, Bild hochladen oder URL einfügen. Ohne Bild greift das Spiel-Cover, sonst das Standard-Motiv. Empfohlen: 1200×630."}
        previewAspect="1200/630"
      />

      {!w.isCommunity && (seriesProvides.discord ? (
        <SeriesOverrideField label="Discord-Textkanal" labelCls={labelCls} seriesValue={<SeriesChannelName id={selectedSeries!.discordChannelId!} />}
          open={seriesOverrides.discord} onOpen={() => openSeriesOverride("discord")} onReset={() => resetSeriesOverride("discord")}>
          <DiscordChannelSelect value={discordChannelId} onChange={setDiscordChannelId} emptyLabel="Kanal der Reihe" />
        </SeriesOverrideField>
      ) : (
        <div>
          <label className={labelCls}>Discord-Textkanal (optional)</label>
          <DiscordChannelSelect value={discordChannelId} onChange={setDiscordChannelId} emptyLabel="Standard (News-Kanal)" />
        </div>
      ))}

      {!w.isCommunity && <StreamingPartnerPicker value={w.partnerIds} onChange={w.setPartnerIds} />}

      {!w.isCommunity && (
        <OmaOriginalToggle
          kind="event"
          checked={w.eventOmaOriginal}
          onChange={w.setEventOmaOriginal}
          inheritedFromSeries={seriesMode === "existing" && !!w.selectedSeries?.omaOriginal}
          blocksGame={w.isBlocksEvent}
        />
      )}

      {forceSquad && squads.length > 0 && (
        <div className="rounded-control p-4 border border-line bg-surface-2">
          <label className={labelCls}>{forceSquad ? "Team" : "Nur für Team (optional)"}</label>
          <select value={eventSquadId} onChange={e => setEventSquadId(e.target.value)}
            className={inputCls} style={inputStyle}>
            {!forceSquad && <option value="">– Für alle offen –</option>}
            {squads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <p className="text-xs text-subtle mt-1.5">
            Event bleibt für alle sichtbar, aber nur Mitglieder dieses Teams können sich als
            Spieler anmelden (Zuschauer-Anmeldung bleibt offen).
          </p>
        </div>
      )}

      {/* Veröffentlichung und Anmeldung: Standard ist "sofort, offene Anmeldung bis zum Start" */}
      <div className="rounded-control border border-line bg-surface-2">
        <button type="button" onClick={() => setPublishOpen(o => !o)} aria-expanded={publishOpen}
          className="flex w-full items-center justify-between gap-3 p-4 text-left">
          <span>
            <span className="block text-sm text-fg">Veröffentlichung und Anmeldung</span>
            <span className="block text-xs text-subtle mt-0.5">{publishSummary}</span>
          </span>
          <span className="text-xs text-primary shrink-0">{publishOpen ? "Schließen" : "Ändern"}</span>
        </button>
        {publishOpen && (
        <div className="space-y-4 border-t border-line p-4">
        <div className="space-y-2">
        <p className="text-sm text-fg">Veröffentlichung</p>
        {(w.isCommunity ? [
          // Mitglieder: angekündigt wird erst nach der Mod-Freigabe (lib/community-events.ts)
          ["now", "Sofort veröffentlichen", "Direkt in der App sichtbar. Discord-Ankündigung und Push folgen, sobald ein Mod es freigegeben hat."],
          ["hidden", "Unsichtbar erstellen", "Noch nicht veröffentlicht. Du schaltest es später in den Event-Einstellungen sichtbar."],
          ["scheduled", "Zu einem Zeitpunkt veröffentlichen", "Bleibt bis dahin unsichtbar und wird dann automatisch sichtbar. Angekündigt wird nach der Freigabe."],
        ] as const : [
          ["now", "Sofort veröffentlichen", "Event ist direkt sichtbar und wird auf Discord und per Push angekündigt."],
          ["hidden", "Unsichtbar erstellen", "Noch nicht veröffentlicht. Erst beim Sichtbarschalten in den Event-Einstellungen angekündigt."],
          ["scheduled", "Zu einem Zeitpunkt veröffentlichen", "Bleibt bis dahin unsichtbar und wird dann automatisch sichtbar geschaltet und angekündigt."],
        ] as const).map(([value, label, hint]) => (
          <label key={value} className="flex items-start gap-3 cursor-pointer select-none">
            <input type="radio" name="publishMode" checked={publishMode === value} onChange={() => setPublishMode(value)}
              className="w-4 h-4 mt-0.5 accent-primary shrink-0" />
            <div>
              <p className="text-sm text-fg/90">{label}</p>
              <p className="text-xs text-subtle mt-0.5">{hint}</p>
            </div>
          </label>
        ))}
        {publishMode === "scheduled" && (
          <input type="datetime-local" value={publishAt} onChange={e => setPublishAt(e.target.value)}
            className={inputCls} style={inputStyle} />
        )}
      </div>
        <div>
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input type="checkbox" checked={eventRegistrationLocked} onChange={e => setEventRegistrationLocked(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded accent-primary shrink-0" />
          <div>
            <p className="text-sm text-fg">Selbst-Anmeldung deaktivieren</p>
            <p className="text-xs text-subtle mt-0.5">
              User können sich nicht selbst anmelden — nur Admins/Moderatoren tragen Teilnehmer im
              Tab „Teilnehmer“ ein. Praktisch für Team-interne Events (z.B. Trainingsreihen).
            </p>
          </div>
        </label>
        {!eventRegistrationLocked && checkInAuto && (
          <p className="mt-3 text-xs text-subtle">Anmeldeschluss: Mit Check-in läuft die Anmeldung bis zum Start, ab {CHECK_IN_MINUTES} Minuten vorher checken die Spieler ein. Ein eigener Schluss ist nicht nötig.</p>
        )}
        {!eventRegistrationLocked && !checkInAuto && (
          <div className="mt-3">
            <label className={labelCls}>Anmeldeschluss (optional)</label>
            <input type="datetime-local" value={w.registrationClosesAt} onChange={e => w.setRegistrationClosesAt(e.target.value)}
              className={inputCls} style={inputStyle} />
            <p className="text-xs text-subtle mt-1">Leer = Anmeldung bis zum Start. Praktisch bei Turnieren, damit vor der Auslosung niemand mehr dazukommt.</p>
          </div>
        )}
        {w.eventGateAvail && (
          <div className="mt-4">
            <RegistrationGateFields value={w.eventGate} onChange={w.setEventGate} series={w.seriesMode === "new"} inherited={w.inheritedGate} />
          </div>
        )}
      </div>
      {!forceSquad && squads.length > 0 && (
        <div>
          <label className={labelCls}>{forceSquad ? "Team" : "Nur für Team (optional)"}</label>
          <select value={eventSquadId} onChange={e => setEventSquadId(e.target.value)}
            className={inputCls} style={inputStyle}>
            {!forceSquad && <option value="">– Für alle offen –</option>}
            {squads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <p className="text-xs text-subtle mt-1.5">
            Event bleibt für alle sichtbar, aber nur Mitglieder dieses Teams können sich als
            Spieler anmelden (Zuschauer-Anmeldung bleibt offen).
          </p>
        </div>
      )}
        </div>
        )}
      </div>

      {eventDataProblem() && (title || startAt) && (
        <p className="text-xs text-amber-400">{eventDataProblem()}</p>
      )}
    </div>
  );
}
