"use client";
import { useEffect, useState } from "react";
import { Glyph, type GlyphName } from "@/components/ui/Glyph";
import { Select } from "@/components/ui/Select";
import { Bell, Moon } from "@/components/icons";
import {
  CATEGORY_GROUPS, CHANNELS, PREF_CATEGORIES,
  type Channel, type PrefCategory, type PrefsView,
} from "@/lib/notification-prefs";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Kleiner Ein/Aus-Schalter (für DM-Hauptschalter und Ruhezeit) */
function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick}
      className={`relative h-6 w-10 shrink-0 rounded-full border transition-colors ${on ? "border-primary/50 bg-primary/30" : "border-line bg-surface-3"}`}>
      <span className={`absolute top-0.5 size-[1.125rem] rounded-full transition-all ${on ? "left-[1.125rem] bg-primary" : "left-0.5 bg-gray-500"}`} />
    </button>
  );
}

/**
 * Benachrichtigungs-Einstellungen im Profil: je Kategorie getrennt nach App, Push und Discord,
 * dazu der Discord-Hauptschalter und eine Ruhezeit (nachts kein Push, keine DM).
 */
export default function NotificationPreferences() {
  const [prefs, setPrefs] = useState<PrefsView | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    fetch("/api/notifications/preferences")
      .then(r => (r.ok ? r.json() : null))
      .then((data: PrefsView | null) => data && setPrefs(data))
      .catch(() => {});
  }, []);

  async function save(change: unknown, optimistic: PrefsView) {
    const before = prefs;
    setPrefs(optimistic);
    setState("saving");
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!res.ok) throw new Error(String(res.status));
      setPrefs((await res.json()) as PrefsView);
      setState("saved");
      setTimeout(() => setState(s => (s === "saved" ? "idle" : s)), 2000);
    } catch {
      setPrefs(before);
      setState("error");
    }
  }

  function toggleChannel(cat: PrefCategory, channel: Channel) {
    if (!prefs) return;
    const on = !prefs.categories[cat][channel];
    save({ category: cat, channel, on }, {
      ...prefs,
      categories: { ...prefs.categories, [cat]: { ...prefs.categories[cat], [channel]: on } },
    });
  }

  if (!prefs) {
    return <div className="h-40 animate-pulse rounded-card border border-line bg-surface" />;
  }

  const q = prefs.quiet;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-bold text-fg">
          <Bell className="size-4 text-primary-fg" /> Was du bekommst
        </span>
        <span className="text-xs" aria-live="polite">
          {state === "saving" && <span className="text-subtle">Wird gespeichert…</span>}
          {state === "saved" && <span className="text-primary-fg">Gespeichert</span>}
          {state === "error" && <span className="text-red-400">Nicht gespeichert – versuch es nochmal</span>}
        </span>
      </div>

      <p className="px-4 pt-3 text-xs text-muted">
        Tippe auf <b className="text-gray-300">App</b>, <b className="text-gray-300">Push</b> oder <b className="text-gray-300">Discord</b>, um einen Weg ein- oder auszuschalten.
        Sind alle drei aus, bekommst du zu diesem Thema nichts mehr.
      </p>

      {CATEGORY_GROUPS.map(group => (
        <section key={group.key} className="pt-3">
          <h3 className="px-4 pb-1 text-[0.6875rem] font-bold uppercase tracking-wider text-subtle">{group.label}</h3>
          <ul className="divide-y divide-line">
            {PREF_CATEGORIES.filter(c => c.group === group.key).map(cat => {
              const ch = prefs.categories[cat.key];
              const off = !ch.app && !ch.push && !ch.dm;
              return (
                <li key={cat.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
                  <div className={`flex min-w-0 flex-1 items-start gap-3 ${off ? "opacity-60" : ""}`}>
                    <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg">
                      <Glyph name={cat.icon as GlyphName} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg">{cat.label}{off && <span className="ml-2 text-xs font-normal text-subtle">aus</span>}</p>
                      <p className="mt-0.5 text-xs text-muted">{cat.desc}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5 pl-12 sm:pl-0" role="group" aria-label={`Kanäle für ${cat.label}`}>
                    {CHANNELS.map(c => {
                      const on = ch[c.key];
                      const muted = c.key === "dm" && !prefs.discordDm;
                      return (
                        <button key={c.key} type="button" aria-pressed={on} onClick={() => toggleChannel(cat.key, c.key)}
                          title={muted ? "Discord-Nachrichten sind unten ganz ausgeschaltet" : undefined}
                          className={`min-h-8 min-w-[4.25rem] rounded-full border px-3 text-xs font-semibold transition-colors ${
                            on && !muted
                              ? "border-primary/40 bg-primary-soft text-primary-fg"
                              : on
                                ? "border-line bg-surface-2 text-gray-400 line-through decoration-gray-500"
                                : "border-line bg-surface text-subtle hover:border-line-strong hover:bg-surface-2"
                          }`}>
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <div className="mt-3 divide-y divide-line border-t border-line">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-muted"><Glyph name="chat" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-fg">Discord-Direktnachrichten</p>
            <p className="mt-0.5 text-xs text-muted">Hauptschalter: aus = gar keine DMs vom OMA-Bot, egal was oben steht.</p>
          </div>
          <Switch on={prefs.discordDm} label="Discord-Direktnachrichten"
            onClick={() => save({ discordDm: !prefs.discordDm }, { ...prefs, discordDm: !prefs.discordDm })} />
        </div>

        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-muted"><Moon className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-fg">Ruhezeit</p>
              <p className="mt-0.5 text-xs text-muted">In dieser Zeit kein Push und keine Discord-DM. In der App findest du alles trotzdem.</p>
            </div>
            <Switch on={q.on} label="Ruhezeit"
              onClick={() => save({ quiet: { on: !q.on } }, { ...prefs, quiet: { ...q, on: !q.on } })} />
          </div>
          {q.on && (
            <div className="mt-3 flex flex-wrap items-center gap-2 pl-12 text-sm text-muted">
              <span>von</span>
              <Select size="md" aria-label="Ruhezeit ab" value={q.from}
                onChange={e => { const from = Number(e.target.value); save({ quiet: { from } }, { ...prefs, quiet: { ...q, from } }); }}>
                {HOURS.map(h => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </Select>
              <span>bis</span>
              <Select size="md" aria-label="Ruhezeit bis" value={q.to}
                onChange={e => { const to = Number(e.target.value); save({ quiet: { to } }, { ...prefs, quiet: { ...q, to } }); }}>
                {HOURS.map(h => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </Select>
              <span>Uhr</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
