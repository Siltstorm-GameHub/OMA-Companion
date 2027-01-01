"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Crown, Gamepad2, Pencil, Plus, Repeat, Trash2, Wand2 } from "@/components/icons";
import { useOverlayAutoSave, SaveStatusBar, type SaveStatus } from "@/components/overlay/useOverlayAutoSave";
import { ThemeEditor, type FinetuneSection, type PreviewExtras } from "@/components/overlay/ThemeEditor";
import { EVENT_LOOK_PREFS, EVENT_LOOK_PREF_LABELS, type EventLookPref } from "@/components/overlay/eventLook";
import { THEME_RULES_MAX, type ThemeRule, type ThemeRuleKind } from "@/components/overlay/themeRules";
import { THEME_PRESETS, type OverlayTheme, type ThemePresetKey } from "@/components/overlay/theme";

export type SeriesOption = { id: string; name: string };

/**
 * Bereich „Aussehen“ der Overlay-Einstellungen, Kern: der Stil (Vorschau, Vorlagen, eingeklappter Feinschliff).
 * Der Stil ist ein Komplett-Look: Die Seite gibt per `look` den Feinschliff für Hintergrund, Kamera und Alerts,
 * die Vorschau-Zugaben und „Wie anordnen?“ dazu; `children` steht darunter (Leicht-Modus) und ganz unten eingeklappt „Automatisch wechseln“: eigene Regeln je Spiel/Eventreihe
 * (themeRules.ts) und was bei Events mit deren Look passiert. Gespeichert wird automatisch.
 */
export default function ThemeSettings({
  initialTheme, initialEventLook, initialThemeRules, gameOptions, seriesOptions, look, children, otherStatus = "saved", onThemeChange, focus,
}: {
  initialTheme: OverlayTheme; initialEventLook: EventLookPref; initialThemeRules: ThemeRule[];
  gameOptions: string[]; seriesOptions: SeriesOption[];
  /** Weitere Look-Einstellungen unter dem Stil — bekommen den gewählten Stil (z. B. für „Passend zum Stil“). */
  look?: (preset: ThemePresetKey) => { finetune: FinetuneSection[]; previewExtras: PreviewExtras; afterPresets?: React.ReactNode };
  children?: React.ReactNode;
  /** Meldet den Grundstil nach oben (Alerts-Vorschau und Ton „Wie Stil“). */
  onThemeChange?: (theme: OverlayTheme) => void;
  /** Feinschliff bei diesem Abschnitt öffnen (z. B. „Alerts“ aus einem alten Link). */
  focus?: { key: string; n: number } | null;
  /** Speicherstand der übrigen Einstellungen im Bereich — eine gemeinsame Statuszeile. */
  otherStatus?: SaveStatus;
}) {
  const [theme, setTheme] = useState<OverlayTheme>(initialTheme);
  const [eventLook, setEventLook] = useState<EventLookPref>(initialEventLook);
  const [rules, setRules] = useState<ThemeRule[]>(initialThemeRules);
  /** Was gerade bearbeitet wird: null = Grundstil, sonst die ID einer Regel. */
  const [scope, setScope] = useState<string | null>(null);
  const ownStatus = useOverlayAutoSave({ theme, eventLook, themeRules: rules });
  useEffect(() => { onThemeChange?.(theme); }, [theme, onThemeChange]);
  const status: SaveStatus = ownStatus === "failed" || otherStatus === "failed" ? "failed"
    : ownStatus === "saving" || otherStatus === "saving" ? "saving" : "saved";

  const rule = rules.find(r => r.id === scope) ?? null;
  const editing = rule ? rule.theme : theme;
  const lookNow = look?.(theme.preset);
  const setEditing = (t: OverlayTheme) => {
    if (rule) setRules(rs => rs.map(r => (r.id === rule.id ? { ...r, theme: t } : r)));
    else setTheme(t);
  };
  const editRule = (id: string | null) => {
    setScope(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function addRule(kind: ThemeRuleKind, key: string, label: string) {
    const exists = rules.find(r => r.kind === kind && r.key.toLowerCase() === key.toLowerCase());
    if (exists) { editRule(exists.id); return; }
    const id = `${kind}-${Date.now().toString(36)}`;
    // Startet mit dem Grundstil — dann gezielt umstellen.
    setRules(rs => [...rs, { id, kind, key, label, theme }]);
    editRule(id);
  }
  function removeRule(id: string) {
    setRules(rs => rs.filter(r => r.id !== id));
    if (scope === id) setScope(null);
  }

  const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide";

  return (
    <>
      {rule && (
        <div className="rounded-2xl p-4 border border-teal-500/40 bg-teal-500/10 flex flex-wrap items-center gap-3">
          {rule.kind === "game" ? <Gamepad2 className="w-4 h-4 text-teal-300" /> : <Repeat className="w-4 h-4 text-teal-300" />}
          <p className="text-sm text-teal-100 grow basis-60">
            Du bearbeitest die Regel <span className="font-semibold">„{rule.label}“</span> –{" "}
            {rule.kind === "game" ? "gilt, wenn du dieses Spiel streamst." : "gilt bei Events dieser Reihe."}
          </p>
          <button type="button" onClick={() => setScope(null)} className="text-sm px-3 py-1.5 rounded-lg border border-white/15 text-gray-200 hover:border-white/30">
            Zurück zum Grundstil
          </button>
        </div>
      )}

      <ThemeEditor
        key={scope ?? "base"}
        value={editing}
        onChange={setEditing}
        previewHint={rule ? `So sieht dein Overlay bei ${rule.label} aus` : undefined}
        // Bei einer Regel gilt nur deren Stil — Hintergrund, Kamera und Alerts sind für alle Regeln gleich.
        previewExtras={look?.(editing.preset).previewExtras}
        finetune={rule ? undefined : lookNow?.finetune}
        afterPresets={rule ? undefined : lookNow?.afterPresets}
        focus={rule ? null : focus}
      />

      {!rule && children}

      <details className="glass rounded-2xl group">
        <summary className="flex items-center gap-2 p-5 cursor-pointer list-none">
          <Wand2 className="w-4 h-4 text-teal-300" />
          <span className="grow">
            <span className="block text-sm font-medium text-gray-100">Automatisch wechseln</span>
            <span className="block text-xs text-gray-500">
              Anderer Stil je Spiel oder Eventreihe · Verhalten bei Events mit eigenem Look
              {rules.length > 0 && <> · <span className="text-teal-300">{rules.length} {rules.length === 1 ? "Regel" : "Regeln"}</span></>}
            </span>
          </span>
          <ChevronDown className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-180" />
        </summary>

        <div className="px-5 pb-5 space-y-5">
          <div>
            <h2 className={sectionTitle}>Eigene Regeln</h2>
            <p className="text-xs text-gray-500 mt-1 mb-3">
              Ein Spiel oder eine Eventreihe bekommt automatisch einen anderen Stil – beim Spiel auch ohne Event, sobald deine Twitch-Kategorie passt.
            </p>
            <ThemeRulesList rules={rules} scope={scope} onEdit={editRule} onRemove={removeRule} onAdd={addRule} gameOptions={gameOptions} seriesOptions={seriesOptions} />
          </div>

          <div className="border-t border-white/[0.06] pt-4">
            <h2 className={sectionTitle}>Bei Events</h2>
            <p className="text-xs text-gray-500 mt-1 mb-3">
              Manche Events und Eventreihen geben einen eigenen Look vor. Solange du so ein Event streamst, entscheidest du hier, was dein Overlay damit macht.
            </p>
            <EventLookPicker value={eventLook} onChange={setEventLook} />
            <p className="flex items-start gap-1.5 text-xs text-gray-500 mt-3">
              <Crown className="w-3.5 h-3.5 mt-px shrink-0 text-amber-300" />
              Bei OMA Originals gilt immer der Look des Events, damit alle Streams einheitlich aussehen. Kamera-Rahmen, Namensbanner und Socials bleiben dabei an ihrem Platz.
            </p>
          </div>
        </div>
      </details>

      <SaveStatusBar status={status} />
    </>
  );
}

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
