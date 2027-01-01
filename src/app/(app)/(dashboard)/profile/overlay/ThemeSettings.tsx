"use client";

import { useState } from "react";
import { Gamepad2, Pencil, Plus, Repeat, Trash2 } from "@/components/icons";
import { EVENT_LOOK_PREFS, EVENT_LOOK_PREF_LABELS, type EventLookPref } from "@/components/overlay/eventLook";
import { THEME_RULES_MAX, type ThemeRule, type ThemeRuleKind } from "@/components/overlay/themeRules";
import { THEME_PRESETS } from "@/components/overlay/theme";

export type SeriesOption = { id: string; name: string };

/** Liste der eigenen Regeln samt Anlegen. */
export function ThemeRulesList({ rules, scope, onEdit: editRule, onRemove: removeRule, onAdd, gameOptions, seriesOptions }: {
  rules: ThemeRule[]; /** Regel, die gerade bearbeitet wird */ scope: string | null;
  onEdit: (id: string) => void; onRemove: (id: string) => void; onAdd: (kind: ThemeRuleKind, key: string, label: string) => void;
  gameOptions: string[]; seriesOptions: SeriesOption[];
}) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      {rules.length > 0 && (
        <ul className="space-y-1.5 mb-3">
          {rules.map(r => (
            <li key={r.id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${scope === r.id ? "border-teal-500/50 bg-teal-500/10" : "border-white/[0.08]"}`}>
              {r.kind === "game" ? <Gamepad2 className="w-3.5 h-3.5 text-gray-400" /> : <Repeat className="w-3.5 h-3.5 text-gray-400" />}
              <span className="text-sm text-gray-200 grow truncate">{r.label}</span>
              <span className="text-xs text-gray-500">{THEME_PRESETS[r.theme.preset].label}</span>
              <button type="button" onClick={() => editRule(r.id)} className="p-1.5 text-gray-400 hover:text-teal-300" aria-label={`Regel ${r.label} bearbeiten`}>
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => removeRule(r.id)} className="p-1.5 text-gray-400 hover:text-red-300" aria-label={`Regel ${r.label} löschen`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <AddRuleForm gameOptions={gameOptions} seriesOptions={seriesOptions} onAdd={(...a) => { onAdd(...a); setAdding(false); }} onCancel={() => setAdding(false)} />
      ) : rules.length < THEME_RULES_MAX && (
        <button
          type="button" onClick={() => setAdding(true)}
          className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-dashed border-white/15 text-gray-300 hover:border-white/30"
        >
          <Plus className="w-3.5 h-3.5" /> Regel anlegen
        </button>
      )}
    </>
  );
}

/** Was das Overlay bei Events mit eigenem Look macht. */
export function EventLookPicker({ value: eventLook, onChange: setEventLook }: { value: EventLookPref; onChange: (v: EventLookPref) => void }) {
  return (
    <div className="grid sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Look von Events">
      {EVENT_LOOK_PREFS.map(p => {
        const active = eventLook === p;
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setEventLook(p)}
            className={`text-left rounded-xl px-3 py-2.5 border transition-all ${
              active ? "bg-teal-500/10 border-teal-500/50" : "border-white/[0.08] hover:border-white/20"
            }`}
          >
            <span className={`block text-sm font-medium ${active ? "text-teal-200" : "text-gray-200"}`}>{EVENT_LOOK_PREF_LABELS[p].label}</span>
            <span className="block text-[11px] text-gray-500 leading-snug mt-0.5">{EVENT_LOOK_PREF_LABELS[p].hint}</span>
          </button>
        );
      })}
    </div>
  );
}

function AddRuleForm({
  gameOptions, seriesOptions, onAdd, onCancel,
}: {
  gameOptions: string[]; seriesOptions: SeriesOption[];
  onAdd: (kind: ThemeRuleKind, key: string, label: string) => void; onCancel: () => void;
}) {
  const [kind, setKind] = useState<ThemeRuleKind>("game");
  const [game, setGame] = useState("");
  const [seriesId, setSeriesId] = useState("");
  const [error, setError] = useState("");

  function submit() {
    if (kind === "game") {
      const name = game.trim();
      if (!name) { setError("Gib ein Spiel ein."); return; }
      onAdd("game", name, name);
    } else {
      const s = seriesOptions.find(x => x.id === seriesId);
      if (!s) { setError("Wähle eine Eventreihe."); return; }
      onAdd("series", s.id, s.name);
    }
  }

  const tab = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-1.5 text-xs ${active ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`;
  const field = "w-full rounded-lg bg-black/30 border border-white/10 px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-teal-500/50";

  return (
    <div className="rounded-xl border border-white/[0.08] p-3 space-y-3">
      <div className="flex rounded-lg border border-white/[0.08] overflow-hidden w-fit">
        <button type="button" className={tab(kind === "game")} onClick={() => { setKind("game"); setError(""); }}>
          <Gamepad2 className="w-3.5 h-3.5" /> Spiel
        </button>
        <button type="button" className={tab(kind === "series")} onClick={() => { setKind("series"); setError(""); }}>
          <Repeat className="w-3.5 h-3.5" /> Eventreihe
        </button>
      </div>

      {kind === "game" ? (
        <>
          <input
            list="theme-rule-games" value={game} onChange={e => { setGame(e.target.value); setError(""); }}
            onKeyDown={e => { if (e.key === "Enter") submit(); }}
            placeholder="Rocket League" className={field} aria-label="Spiel" maxLength={80}
          />
          <datalist id="theme-rule-games">
            {gameOptions.map(g => <option key={g} value={g} />)}
          </datalist>
        </>
      ) : (
        <select value={seriesId} onChange={e => { setSeriesId(e.target.value); setError(""); }} className={field} aria-label="Eventreihe">
          <option value="">Eventreihe wählen …</option>
          {seriesOptions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}

      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={submit} className="text-sm px-3 py-1.5 rounded-lg bg-teal-500/20 border border-teal-500/50 text-teal-100 hover:bg-teal-500/30">
          Regel anlegen
        </button>
        <button type="button" onClick={onCancel} className="text-sm px-3 py-1.5 text-gray-400 hover:text-gray-200">Abbrechen</button>
      </div>
    </div>
  );
}
