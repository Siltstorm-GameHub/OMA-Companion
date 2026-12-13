"use client";
import { useEffect, useState, type ReactNode } from "react";
import { LayoutGrid, Briefcase, Settings, Award, BarChart2 } from "@/components/icons";

export type ProfileTabKey = "overview" | "achievements" | "activity" | "settings";

const TAB_META: Record<ProfileTabKey, { label: string; icon: typeof LayoutGrid }> = {
  overview: { label: "Übersicht", icon: LayoutGrid },
  achievements: { label: "Erfolge", icon: Award },
  activity: { label: "Aktivität", icon: BarChart2 },
  settings: { label: "Einstellungen", icon: Settings },
};

/** Andere Komponenten (z.B. Profil-Vervollständigung) können per Event einen Reiter öffnen. */
export const PROFILE_SHOW_TAB_EVENT = "profile-show-tab";

/**
 * Reiter der Profilseite — EIN responsives Layout für Desktop und Handy. Alle Panels kommen
 * als bereits server-gerenderte Bäume rein; alle bleiben gemountet und werden nur versteckt,
 * damit Formulare beim Wechseln ihren Zustand behalten. (Das Büro der Community-Jobs liegt
 * seit 2026-11 im Community-Board.)
 */
export default function ProfileTabs({ panels, initialTab }: {
  panels: Partial<Record<ProfileTabKey, ReactNode>>;
  initialTab: ProfileTabKey;
}) {
  const keys = (Object.keys(TAB_META) as ProfileTabKey[]).filter(k => panels[k] !== undefined);
  const [tab, setTab] = useState<ProfileTabKey>(keys.includes(initialTab) ? initialTab : keys[0]);
  const [visited, setVisited] = useState<Set<ProfileTabKey>>(() => new Set([tab]));

  function select(key: ProfileTabKey) {
    setTab(key);
    setVisited(v => (v.has(key) ? v : new Set(v).add(key)));
  }

  useEffect(() => {
    const onShow = (e: Event) => {
      const key = (e as CustomEvent<ProfileTabKey>).detail;
      if (key && TAB_META[key]) select(key);
    };
    window.addEventListener(PROFILE_SHOW_TAB_EVENT, onShow);
    return () => window.removeEventListener(PROFILE_SHOW_TAB_EVENT, onShow);
  }, []);

  return (
    <div className="space-y-5">
      {keys.length > 1 && (
        <div role="tablist" aria-label="Profilbereiche"
          className="flex gap-1 overflow-x-auto scrollbar-none bg-gray-900 border border-line rounded-xl p-1 sm:w-fit">
          {keys.map(key => {
            const active = tab === key;
            const { label, icon: Icon } = TAB_META[key];
            return (
              <button key={key} role="tab" aria-selected={active} onClick={() => select(key)}
                className={`shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  active ? "bg-primary/20 text-primary-fg shadow-[inset_0_0_0_1px_rgba(45,212,191,0.25)]" : "text-gray-500 hover:text-gray-200 hover:bg-line"
                }`}>
                <Icon className={`w-4 h-4 ${active ? "text-primary" : "text-gray-600"}`} />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {keys.map(key => (
        <div key={key} role="tabpanel" hidden={tab !== key}>
          {panels[key]}
        </div>
      ))}
    </div>
  );
}

/** Link-Knopf, der einen anderen Reiter der Profilseite öffnet (z.B. "Alle Platzierungen →") */
export function ProfileTabLink({ tab, children, className }: { tab: ProfileTabKey; children: ReactNode; className?: string }) {
  return (
    <button type="button" className={className}
      onClick={() => {
        window.dispatchEvent(new CustomEvent(PROFILE_SHOW_TAB_EVENT, { detail: tab }));
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}>
      {children}
    </button>
  );
}
