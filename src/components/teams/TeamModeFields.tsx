"use client";
import { NumberInput } from "@/components/ui/NumberInput";

/**
 * Feld "Max. Spieler" mit dem Schalter "In Teams antreten" (Team-Modus, lib/team-entries.ts).
 * Im Team-Modus wird aus dem Feld "Max. Teams"; dazu Spieler je Team und Lineup-Größe inkl. Ersatz.
 * Genutzt im Event-Assistenten und in der Event-Bearbeitung.
 */
export default function TeamModeFields({
  teamMode, setTeamMode, max, setMax, teamSize, setTeamSize, teamMaxRoster, setTeamMaxRoster,
  locked, inputCls, inputStyle, labelCls,
}: {
  teamMode: boolean; setTeamMode: (v: boolean) => void;
  max: string; setMax: (v: string) => void;
  teamSize: string; setTeamSize: (v: string) => void;
  teamMaxRoster: string; setTeamMaxRoster: (v: string) => void;
  /** Schalter gesperrt (z. B. schon Anmeldungen da): Grund als Text */
  locked?: string | null;
  inputCls: string; inputStyle?: React.CSSProperties; labelCls: string;
}) {
  return (
    <div className="space-y-3">
      <div>
        <label className={labelCls}>{teamMode ? "Max. Teams" : "Max. Spieler"}</label>
        <NumberInput min="2" value={max} onChange={e => setMax(e.target.value)}
          placeholder="unbegrenzt" className={inputCls} style={inputStyle} />
      </div>
      <label className={`flex items-center gap-3 select-none ${locked ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}>
        <input type="checkbox" checked={teamMode} disabled={!!locked}
          onChange={e => { setTeamMode(e.target.checked); if (e.target.checked && !teamSize) setTeamSize("2"); }}
          className="peer sr-only" />
        <span aria-hidden
          className={`relative w-10 h-5 rounded-full transition-colors shrink-0 peer-focus-visible:ring-2 peer-focus-visible:ring-primary ${teamMode ? "bg-primary" : "bg-gray-700"}`}>
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${teamMode ? "translate-x-5" : ""}`} />
        </span>
        <span>
          <span className="block text-sm font-medium text-fg">Spieler treten in Teams an</span>
          <span className="block text-xs text-subtle">
            {locked ?? "Captains melden ihr Team mit Lineup und Ersatzspielern an. Alle im Lineup dürfen spielen und bekommen die Belohnungen."}
          </span>
        </span>
      </label>
      {teamMode && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Spieler je Team</label>
            <NumberInput min="1" value={teamSize} onChange={e => setTeamSize(e.target.value)}
              placeholder="z. B. 3" className={inputCls} style={inputStyle} />
          </div>
          <div>
            <label className={labelCls}>Lineup inkl. Ersatz</label>
            <NumberInput min="1" value={teamMaxRoster} onChange={e => setTeamMaxRoster(e.target.value)}
              placeholder="beliebig" className={inputCls} style={inputStyle} />
          </div>
        </div>
      )}
    </div>
  );
}
