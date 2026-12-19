"use client";

import { useState } from "react";
import { Crown } from "@/components/icons";
import { useOverlayAutoSave, SaveStatusBar } from "@/components/overlay/useOverlayAutoSave";
import { ThemeEditor } from "@/components/overlay/ThemeEditor";
import { EVENT_LOOK_PREFS, EVENT_LOOK_PREF_LABELS, type EventLookPref } from "@/components/overlay/eventLook";
import type { OverlayTheme } from "@/components/overlay/theme";

/**
 * Reiter "Design" der Overlay-Einstellungen: eigener Stil (Vorlage plus Regler) und was bei Events mit
 * deren Look passiert. Gespeichert wird automatisch, offene OBS-Quellen übernehmen es nach 1–2 s.
 */
export default function ThemeSettings({ initialTheme, initialEventLook }: { initialTheme: OverlayTheme; initialEventLook: EventLookPref }) {
  const [theme, setTheme] = useState<OverlayTheme>(initialTheme);
  const [eventLook, setEventLook] = useState<EventLookPref>(initialEventLook);
  const status = useOverlayAutoSave({ theme, eventLook });

  return (
    <>
      <ThemeEditor value={theme} onChange={setTheme} />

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
