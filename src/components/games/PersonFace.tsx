"use client";

import { PersonAvatar } from "@/components/games/SwipeCard";
import { Check } from "@/components/icons";

/** Gesicht zum Antippen („Was zocken wir?“, Spieleseite): Ring und Haken = ausgewählt, grüner Punkt = online */
export default function PersonFace({ person, label = person.name, on, onClick }: {
  person: { name: string; image: string | null; online: boolean }; label?: string; on: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="group flex min-w-0 flex-col items-center gap-1.5 rounded-control py-1 text-xs font-bold text-fg">
      <span className="relative">
        <PersonAvatar name={person.name} image={person.image} className={`size-14 text-lg ring-[3px] transition ${on ? "ring-rose-400" : "ring-transparent opacity-80 group-hover:opacity-100 group-hover:ring-line-strong"}`} />
        {person.online && <span className="absolute right-0 top-0 size-3.5 rounded-full bg-success ring-[3px] ring-surface" aria-hidden />}
        {on && <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-rose-400 text-canvas" aria-hidden><Check className="size-3" /></span>}
      </span>
      <span className="w-full truncate text-center">{label}{person.online && <span className="sr-only"> (online)</span>}</span>
    </button>
  );
}
