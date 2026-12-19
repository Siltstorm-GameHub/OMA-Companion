"use client";

import { useState } from "react";
import { Crown, Gamepad2, Plus, Repeat, Trash2, User } from "@/components/icons";
import { useOverlayAutoSave, SaveStatusBar } from "@/components/overlay/useOverlayAutoSave";
import { ThemeEditor } from "@/components/overlay/ThemeEditor";
import { EVENT_LOOK_PREFS, EVENT_LOOK_PREF_LABELS, type EventLookPref } from "@/components/overlay/eventLook";
import { THEME_RULES_MAX, type ThemeRule, type ThemeRuleKind } from "@/components/overlay/themeRules";
import { THEME_PRESETS, type OverlayTheme } from "@/components/overlay/theme";

export type SeriesOption = { id: string; name: string };

/**
 * Reiter "Design" der Overlay-Einstellungen: Grundstil, eigene Regeln je Spiel/Eventreihe (themeRules.ts)
 * und was bei Events mit deren Look passiert. Ein Editor für alles — oben wählt man, was man bearbeitet.
 * Gespeichert wird automatisch, offene OBS-Quellen übernehmen es nach 1–2 s.
 */
export default function ThemeSettings({
  initialTheme, initialEventLook, initialThemeRules, gameOptions, seriesOptions,
}: {
  initialTheme: OverlayTheme; initialEventLook: EventLookPref; initialThemeRules: ThemeRule[];
  gameOptions: string[]; seriesOptions: SeriesOption[];
}) {
  const [theme, setTheme] = useState<OverlayTheme>(initialTheme);
  const [eventLook, setEventLook] = useState<EventLookPref>(initialEventLook);
  const [rules, setRules] = useState<ThemeRule[]>(initialThemeRules);
  /** Was gerade bearbeitet wird: null = Grundstil, sonst die ID einer Regel. */
  const [scope, setScope] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const status = useOverlayAutoSave({ theme, eventLook, themeRules: rules });

  const rule = rules.find(r => r.id === scope) ?? null;
  const editing = rule ? rule.theme : theme;
  const setEditing = (t: OverlayTheme) => {
    if (rule) setRules(rs => rs.map(r => (r.id === rule.id ? { ...r, theme: t } : r)));
    else setTheme(t);
  };

  function addRule(kind: ThemeRuleKind, key: string, label: string) {
    const exists = rules.find(r => r.kind === kind && r.key.toLowerCase() === key.toLowerCase());
    if (exists) { setScope(exists.id); setAdding(false); return; }
    const id = `${kind}-${Date.now().toString(36)}`;
    // Startet mit dem Grundstil — dann gezielt umstellen.
    setRules(rs => [...rs, { id, kind, key, label, theme }]);
    setScope(id);
    setAdding(false);
  }
  function removeRule(id: string) {
    setRules(rs => rs.filter(r => r.id !== id));
    setScope(null);
  }

  const chip = (active: boolean) =>
    `flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border transition-all ${
      active ? "bg-teal-500/15 border-teal-500/50 text-teal-200" : "border-white/[0.08] text-gray-300 hover:border-white/20"
    }`;

  return (
    <>
      <div className="glass rounded-2xl p-5">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Was bearbeitest du?</h2>
        <p className="text-xs text-gray-500 mt-1 mb-3">
          Dein Grundstil gilt immer. Mit eigenen Regeln bekommt ein Spiel oder eine Eventreihe einen anderen Stil.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(scope === null)} onClick={() => setScope(null)} aria-pressed={scope === null}>
            <User className="w-3.5 h-3.5" /> Grundstil
          </button>
          {rules.map(r => (
            <button key={r.id} type="button" className={chip(scope === r.id)} onClick={() => setScope(r.id)} aria-pressed={scope === r.id}>
              {r.kind === "game" ? <Gamepad2 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              {r.label}
              <span className="text-[11px] text-gray-500">· {THEME_PRESETS[r.theme.preset].label}</span>
            </button>
          ))}
          {rules.length < THEME_RULES_MAX && !adding && (
            <button type="button" className={`${chip(false)} border-dashed`} onClick={() => setAdding(true)}>
              <Plus className="w-3.5 h-3.5" /> Regel
            </button>
          )}
        </div>

        {adding && (
          <AddRuleForm
            gameOptions={gameOptions} seriesOptions={seriesOptions}
            onAdd={addRule} onCancel={() => setAdding(false)}
          />
        )}

        {rule && (
          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-white/[0.06]">
            <p className="text-xs text-gray-400 grow basis-64">
              {rule.kind === "game"
                ? <>Gilt, wenn du <span className="text-gray-200">{rule.label}</span> streamst – bei Events mit diesem Spiel oder wenn deine Twitch-Kategorie passt.</>
                : <>Gilt, wenn du ein Event der Reihe <span className="text-gray-200">{rule.label}</span> streamst.</>}
              {" "}Gibt ein Event einen eigenen Look vor, gilt deine Wahl unter „Bei Events“.
            </p>
            <button
              type="button" onClick={() => removeRule(rule.id)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" /> Regel löschen
            </button>
          </div>
        )}
      </div>

      <ThemeEditor
        key={scope ?? "base"}
        value={editing}
        onChange={setEditing}
        previewHint={rule ? `So sieht dein Overlay bei ${rule.label} aus` : undefined}
      />

      <div className="glass rounded-2xl p-5">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Bei Events</h2>
        <p className="text-xs text-gray-500 mt-1 mb-3">
          Manche Events und Eventreihen geben einen eigenen Look vor. Solange du so ein Event streamst, entscheidest du hier, was dein Overlay damit macht.
        </p>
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
        <p className="flex items-start gap-1.5 text-xs text-gray-500 mt-3">
          <Crown className="w-3.5 h-3.5 mt-px shrink-0 text-amber-300" />
          Bei OMA Originals gilt immer der Look des Events, damit alle Streams einheitlich aussehen. Kamera-Rahmen, Namensbanner und Socials bleiben dabei an ihrem Platz.
        </p>
      </div>

      <SaveStatusBar status={status} />
    </>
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
    <div className="mt-3 rounded-xl border border-white/[0.08] p-3 space-y-3">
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
