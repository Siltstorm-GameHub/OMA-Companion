"use client";
import GenreField from "@/components/GenreField";
import ImageUploadField from "@/components/ImageUploadField";
import GameCoverPresetHint from "@/components/GameCoverPresetHint";
import DiscordChannelSelect from "@/components/DiscordChannelSelect";
import { EVENT_COVER_PRESETS } from "@/lib/event-cover-presets";
import GameNameInput from "@/components/GameNameInput";
import OmaOriginalToggle from "@/components/OmaOriginalToggle";
import { isBlocksGame } from "@/lib/oma-original";
import { PLATFORMS, inputCls, inputStyle, labelCls } from "../shared";
import type { EventWizard } from "../useEventWizard";
import GameVoteFields from "@/components/GameVoteFields";
import IconPicker from "@/components/IconPicker";
import { NumberInput } from "@/components/ui/NumberInput";
import TeamModeFields from "@/components/teams/TeamModeFields";
import RegistrationGateFields from "@/components/events/RegistrationGateFields";

// ── Step 1 (Series): Reihen-Grunddaten ───────────────────────────────────────
export default function StepSeriesData({ w }: { w: EventWizard }) {
  const { squads, forceSquad, seriesName, setSeriesName, seriesDesc, setSeriesDesc, variousGames, setVariousGames, fixedGame, setFixedGame, setFixedGenre, fixedPlatforms, setFixedPlatforms, seriesDiscordId, setSeriesDiscordId, seriesHidden, setSeriesHidden, seriesRegistrationLocked, setSeriesRegistrationLocked, seriesSquadId, setSeriesSquadId } = w;
  return (
    <div className="space-y-4">
      <div className="flex gap-3 items-end">
        <div className="shrink-0">
          <label className={labelCls}>Icon</label>
          <IconPicker value={w.seriesIcon} onChange={w.setSeriesIcon} />
        </div>
        <div className="flex-1 min-w-0">
          <label className={labelCls}>Name der Reihe *</label>
          <input type="text" required value={seriesName} onChange={e => setSeriesName(e.target.value)}
            placeholder="z.B. Friday Fights" className={inputCls} style={inputStyle} />
        </div>
      </div>

      <div>
        <label className={labelCls}>Beschreibung (optional)</label>
        <textarea value={seriesDesc} onChange={e => setSeriesDesc(e.target.value)}
          rows={2} placeholder="Kurze Beschreibung der Reihe"
          className={`${inputCls} resize-none`} style={inputStyle} />
      </div>

      <div>
        <label className={labelCls}>Regelwerk (optional)</label>
        <textarea value={w.seriesRules} onChange={e => w.setSeriesRules(e.target.value)}
          rows={3} placeholder="Gilt für alle Termine, die kein eigenes Regelwerk haben"
          className={`${inputCls} resize-y`} style={inputStyle} />
      </div>

      {w.eventType === "tournament" && !w.isBlocksEvent ? (
        <div>
          <TeamModeFields
            teamMode={w.teamMode} setTeamMode={w.setTeamMode} max={w.seriesMaxPlayers} setMax={w.setSeriesMaxPlayers}
            teamSize={w.teamSize} setTeamSize={w.setTeamSize} teamMaxRoster={w.teamMaxRoster} setTeamMaxRoster={w.setTeamMaxRoster}
            inputCls={inputCls} inputStyle={inputStyle} labelCls={labelCls} />
          <p className="text-xs text-subtle mt-1">Jeder neue Termin übernimmt das (Vorlage für neue Termine). Mit Teams bekommt die Reihe zusätzlich eine Team-Tabelle.</p>
        </div>
      ) : (
        <div>
          <label className={labelCls}>Max. Spieler je Termin</label>
          <NumberInput min="2" value={w.seriesMaxPlayers} onChange={e => w.setSeriesMaxPlayers(e.target.value)}
            placeholder="unbegrenzt" className={inputCls} style={inputStyle} />
          <p className="text-xs text-subtle mt-1">Jeder neue Termin übernimmt das Limit (Vorlage für neue Termine).</p>
        </div>
      )}

      <ImageUploadField
        value={w.seriesCoverUrl}
        onChange={w.setSeriesCoverUrl}
        kind="event-cover"
        presetsOnly={w.isCommunity}
        presets={EVENT_COVER_PRESETS}
        label="Reihen-Bild (optional)"
        hint={w.isCommunity ? "Gilt für alle Termine der Reihe, die kein eigenes Bild haben. Wähle eine Vorlage." : "Gilt für alle Termine der Reihe, die kein eigenes Bild haben. Vorlage wählen, hochladen oder URL einfügen. Empfohlen: 1200×630."}
        previewAspect="1200/630"
      />

      <div>
        <label className={labelCls}>Spiel</label>
        <div className="flex gap-2 mb-2 flex-wrap">
          {(["fixed", "various", ...(w.isCommunity ? [] : ["vote"])] as ("fixed" | "various" | "vote")[]).map(v => {
            const active = v === "fixed" ? !variousGames : v === "vote" ? variousGames && w.gameVoteEnabled : variousGames && (w.isCommunity || !w.gameVoteEnabled);
            return (
              <button key={v} type="button"
                onClick={() => {
                  setVariousGames(v !== "fixed");
                  w.setGameVoteEnabled(v === "vote");
                  if (v !== "fixed") { setFixedGame(""); setFixedGenre(null); }
                }}
                className={`flex-1 rounded-control px-3 py-2 text-xs font-medium border transition-all ${
                  active
                    ? "border-primary/60 bg-primary/10 text-primary-fg"
                    : "border-line-strong bg-line text-muted hover:border-line-strong"
                }`}>
                {v === "fixed" ? "🎮 Festes Spiel" : v === "various" ? "🎲 Verschiedene Spiele" : "🗳️ Per Abstimmung"}
              </button>
            );
          })}
        </div>
        {!variousGames && (
          <>
            <GameNameInput value={fixedGame} onChange={setFixedGame}
              placeholder="z.B. Rocket League" className={inputCls} style={inputStyle} />
            <GameCoverPresetHint game={fixedGame} cover={w.seriesCoverUrl} onPickCover={w.setSeriesCoverUrl} />
          </>
        )}
        {/* Genre = Wanderpokal: festes Spiel → gilt für die ganze Reihe; sonst Community oder je Termin */}
        {(variousGames || !isBlocksGame(fixedGame)) && (
          <GenreField game={variousGames ? "" : fixedGame} value={w.fixedGenre} onChange={setFixedGenre}
            label="Genre (Wanderpokal)" labelCls={labelCls} series />
        )}
        {variousGames && (w.isCommunity || !w.gameVoteEnabled) && (
          <p className="text-xs text-subtle px-1">
            Jedes Event kann ein eigenes Spiel und Format haben. Format-Vorlage für die Reihe entfällt.
          </p>
        )}
        {variousGames && w.gameVoteEnabled && !w.isCommunity && (
          <p className="text-xs text-subtle px-1">
            Mitglieder wählen das Spiel jedes Termins: Jeder neue Termin startet ohne Spiel mit einer Abstimmung über Kandidaten aus
            der Spieleliste. Wer abstimmt, ist automatisch angemeldet. Nach der Wahl legt ein Mod Regeln und Format fest.
            Alles hier lässt sich später in der Reihen-Verwaltung ändern (Reiter „Allgemein“ → Spielwahl).
          </p>
        )}
        {variousGames && w.gameVoteEnabled && !w.isCommunity && (
          <div className="mt-3 rounded-control border border-line bg-surface-2 p-3">
            <GameVoteFields value={w.gameVoteCfg} onChange={w.setGameVoteCfg} />
          </div>
        )}
      </div>


      <div>
        <label className={labelCls}>Plattform</label>
        <div className="flex gap-2 flex-wrap">
          {PLATFORMS.map(p => {
            const active = fixedPlatforms.includes(p.value);
            return (
              <button key={p.value} type="button"
                onClick={() => setFixedPlatforms(prev => active ? prev.filter(x => x !== p.value) : [...prev, p.value])}
                className={`flex items-center gap-1.5 rounded-control px-3 py-2 text-xs border transition-all ${
                  active ? "border-primary/60 bg-primary/10 text-primary-fg" : "border-line-strong bg-line text-muted hover:border-line-strong"
                }`}>
                <span>{p.icon}</span> {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {!w.isCommunity && (
        <div>
          <label className={labelCls}>Discord-Textkanal (optional)</label>
          <DiscordChannelSelect value={seriesDiscordId} onChange={setSeriesDiscordId} emptyLabel="Standard (News-Kanal)" />
        </div>
      )}

      {!w.isCommunity && (
        <OmaOriginalToggle kind="series" checked={w.seriesOmaOriginal} onChange={w.setSeriesOmaOriginal}
          blocksGame={!w.variousGames && isBlocksGame(w.fixedGame)} />
      )}

      <div className="rounded-control p-4 border border-line bg-surface-2">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input type="checkbox" checked={seriesHidden} onChange={e => setSeriesHidden(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded accent-primary shrink-0" />
          <div>
            <p className="text-sm text-fg">Unsichtbar erstellen</p>
            <p className="text-xs text-subtle mt-0.5">
              Die Reihe wird angelegt, aber noch nicht veröffentlicht. Sichtbarkeit kann jederzeit in den Reihen-Einstellungen geändert werden.
            </p>
          </div>
        </label>
      </div>

      <div className="rounded-control p-4 border border-line bg-surface-2">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input type="checkbox" checked={seriesRegistrationLocked} onChange={e => setSeriesRegistrationLocked(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded accent-primary shrink-0" />
          <div>
            <p className="text-sm text-fg">Selbst-Anmeldung deaktivieren</p>
            <p className="text-xs text-subtle mt-0.5">
              User können sich für kein Event dieser Reihe selbst anmelden — nur Admins/Moderatoren
              tragen Teilnehmer ein. Gilt automatisch auch für später generierte Termine der Reihe.
              Praktisch für Team-interne Reihen (z.B. Trainingsserien).
            </p>
          </div>
        </label>
        {w.seriesGateAvail && (
          <div className="mt-4">
            <RegistrationGateFields value={w.seriesGate} onChange={w.setSeriesGate} series />
          </div>
        )}
      </div>

      {squads.length > 0 && (
        <div className="rounded-control p-4 border border-line bg-surface-2">
          <label className={labelCls}>{forceSquad ? "Team" : "Nur für Team (optional)"}</label>
          <select value={seriesSquadId} onChange={e => setSeriesSquadId(e.target.value)}
            className={inputCls} style={inputStyle}>
            {!forceSquad && <option value="">– Für alle offen –</option>}
            {squads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <p className="text-xs text-subtle mt-1.5">
            Gilt für alle Events der Reihe (auch später generierte) — bleiben für alle sichtbar,
            aber nur Mitglieder dieses Teams können sich als Spieler anmelden.
          </p>
        </div>
      )}
    </div>
  );
}
