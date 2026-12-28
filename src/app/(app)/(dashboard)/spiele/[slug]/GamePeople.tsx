"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PersonFace from "@/components/games/PersonFace";
import { PersonAvatar } from "@/components/games/SwipeCard";
import { Users } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";

export interface GamePerson { id: string; name: string; image: string | null; online: boolean; /** Am Start */ ready: boolean; /** „Zockt gerade“ im Profil */ playing: boolean }

const SHOWN = 7;
/** „Was zocken wir?“ nimmt 16 Leute, einer davon ist man selbst */
const MAX_PICK = 15;

/** Wer das Spiel spielt: Gesichter antippen und mit ihnen „Was zocken wir?“ öffnen; „Alle“ führt zu den Profilen */
export default function GamePeople({ people, meId, readyCount, playingCount }: { people: GamePerson[]; meId: string | null; readyCount: number; playingCount: number }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const others = people.filter(p => p.id !== meId);
  const shown = others.slice(0, SHOWN);
  const names = picked.map(id => others.find(p => p.id === id)?.name).filter(Boolean);
  const rest = others.length - shown.length;

  return (
    <section aria-label="Wer spielt mit?" className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-lg font-bold text-fg">Wer spielt mit?</h2>
        <p className="text-xs text-muted">{[readyCount > 0 && `${readyCount} am Start`, playingCount > 0 && `${playingCount} ${playingCount === 1 ? "zockt" : "zocken"} es gerade`].filter(Boolean).join(", ")}</p>
      </div>
      <div className="grid grid-cols-4 gap-x-1 gap-y-2 sm:max-xl:grid-cols-8">
        {shown.map(p => (
          <PersonFace key={p.id} person={p} on={picked.includes(p.id)}
            onClick={() => (meId ? setPicked(s => (s.includes(p.id) ? s.filter(x => x !== p.id) : [...s, p.id].slice(0, MAX_PICK))) : router.push(`/profile/${p.id}`))} />
        ))}
        <button type="button" onClick={() => setAll(true)} className="flex min-w-0 flex-col items-center gap-1.5 rounded-control py-1 text-xs font-bold text-fg">
          <span className="grid size-14 place-items-center rounded-full bg-surface-3 text-sm text-fg/85 hover:bg-line">{rest > 0 ? `+${rest}` : <Users className="size-5" />}</span>Alle
        </button>
      </div>
      {meId && (picked.length > 0 ? (
        <Link href={`/spiele/gruppe?mit=${[meId, ...picked].join(",")}`} className="flex min-h-11 items-center justify-center gap-2 rounded-control bg-rose-400 px-3 text-center text-sm font-extrabold text-canvas hover:bg-rose-300">
          <Users className="size-4.5 shrink-0" /> <span className="line-clamp-2">Mit {names.length > 2 ? `${names.length} Leuten` : names.join(" und ")} Spiele suchen</span>
        </Link>
      ) : <p className="text-xs text-muted">Tippe Leute an und seht nach, was ihr zusammen spielen könnt.</p>)}

      <Modal open={all} onClose={() => setAll(false)} title="Wer spielt mit?" size="sm">
        <ul className="max-h-[60dvh] space-y-1 overflow-y-auto">
          {people.map(p => (
            <li key={p.id}>
              <Link href={`/profile/${p.id}`} className="flex min-h-12 items-center gap-3 rounded-control px-2 hover:bg-line">
                <span className="relative"><PersonAvatar name={p.name} image={p.image} className="size-9 text-sm" />{p.online && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-success ring-2 ring-surface" aria-hidden />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-fg">{p.id === meId ? "Du" : p.name}{p.online && <span className="sr-only"> (online)</span>}</span>
                  <span className="block text-xs text-muted">{[p.ready && "Am Start", p.playing && "Zockt es gerade"].filter(Boolean).join(", ")}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    </section>
  );
}
