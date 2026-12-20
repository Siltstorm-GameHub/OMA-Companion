"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { BookOpen, CalendarDays, ChevronRight, Newspaper } from "@/components/icons";
import type { BoardStory, BoardStoryKind } from "@/lib/board-news";

/**
 * Stories-Leiste unter der Begrüßung: je neuem Eintrag im Community-Board ein rundes Profilbild. Farbiger Ring =
 * noch nicht angetippt, grau = schon gesehen (im Browser gemerkt). Wer das Board öffnet, setzt alles zurück
 * (User.boardSeenAt) — dann verschwindet die Leiste, bis wieder etwas Neues kommt.
 */

const SEEN_KEY = "oma-board-stories-seen";
const SEEN_MAX = 200;
const SEEN_EVENT = "oma-board-stories-seen";

const RING: Record<BoardStoryKind, string> = {
  report: "from-primary via-teal-300 to-sky-400",
  proposal: "from-success via-lime-300 to-primary",
  guide: "from-violet-400 via-fuchsia-400 to-sky-400",
};
const KIND: Record<BoardStoryKind, { label: string; icon: typeof Newspaper; tone: string }> = {
  report: { label: "Beitrag", icon: Newspaper, tone: "bg-primary text-primary-ink" },
  proposal: { label: "Eventvorschlag", icon: CalendarDays, tone: "bg-success text-canvas" },
  guide: { label: "Anleitung", icon: BookOpen, tone: "bg-violet-400 text-canvas" },
};

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SEEN_EVENT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(SEEN_EVENT, cb); };
}
const readSeen = () => { try { return localStorage.getItem(SEEN_KEY) ?? ""; } catch { return ""; } };

function markSeen(key: string) {
  try {
    const list = readSeen().split(",").filter(Boolean).filter(k => k !== key);
    localStorage.setItem(SEEN_KEY, [...list, key].slice(-SEEN_MAX).join(","));
    window.dispatchEvent(new Event(SEEN_EVENT));
  } catch { /* privater Modus: dann bleibt der Ring eben farbig */ }
}

const initial = (name: string) => name.trim().charAt(0).toUpperCase() || "?";

export default function BoardStories({ stories }: { stories: BoardStory[] }) {
  const raw = useSyncExternalStore(subscribe, readSeen, () => "");
  if (stories.length === 0) return null;
  const seen = new Set(raw.split(",").filter(Boolean));
  const keyOf = (s: BoardStory) => `${s.kind}-${s.id}`;
  // Ungesehene vorn, sonst neueste zuerst (so kommen sie vom Server)
  const sorted = [...stories.filter(s => !seen.has(keyOf(s))), ...stories.filter(s => seen.has(keyOf(s)))];

  return (
    <section aria-label="Neu im Community-Board" className="-mx-4 sm:mx-0">
      <ul className="flex gap-3 overflow-x-auto px-4 pb-1 pt-0.5 [scrollbar-width:none] sm:px-0">
        {sorted.map(s => {
          const isSeen = seen.has(keyOf(s));
          const kind = KIND[s.kind];
          const special = s.reason === "favorite" ? `Zu deinem Lieblingsspiel ${s.game}` : s.reason === "event" ? `Zu deinem Event ${s.eventTitle}` : null;
          return (
            <li key={keyOf(s)} className="shrink-0">
              <Link href={s.href} onClick={() => markSeen(keyOf(s))}
                title={`${kind.label} von ${s.authorName}: ${s.title}${special ? ` · ${special}` : ""}`}
                className="group flex w-[4.5rem] flex-col items-center gap-1.5 text-center">
                <span className={`relative grid size-16 place-items-center rounded-full p-[3px] transition-transform group-hover:scale-105 group-active:scale-95 ${
                  isSeen ? "bg-line-strong" : `bg-gradient-to-tr ${RING[s.kind]}`}`}>
                  <span className="grid size-full place-items-center overflow-hidden rounded-full border-2 border-canvas bg-surface-2">
                    {s.authorImage
                      // eslint-disable-next-line @next/next/no-img-element -- Profilbilder von Discord & Co.
                      ? <img src={s.authorImage} alt="" className={`size-full object-cover ${isSeen ? "opacity-60" : ""}`} />
                      : <span className="text-lg font-bold text-muted">{initial(s.authorName)}</span>}
                  </span>
                  <span className={`absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-2 border-canvas ${isSeen ? "bg-surface-2 text-subtle" : kind.tone}`}>
                    <kind.icon className="size-3" aria-hidden />
                  </span>
                  {special && !isSeen && (
                    <span aria-hidden className="absolute -left-0.5 -top-0.5 grid size-5 place-items-center rounded-full border-2 border-canvas bg-coin text-[0.625rem]">★</span>
                  )}
                </span>
                <span className={`w-full truncate text-xs ${isSeen ? "text-subtle" : "font-semibold text-fg"}`}>{s.authorName}</span>
                <span className="sr-only">{kind.label}: {s.title}{special ? ` (${special})` : ""}{isSeen ? " — schon gesehen" : ""}</span>
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <Link href="/community-board" className="group flex w-[4.5rem] flex-col items-center gap-1.5 text-center">
            <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-line-strong text-muted transition-colors group-hover:border-primary group-hover:text-primary-fg">
              <ChevronRight className="size-6" aria-hidden />
            </span>
            <span className="w-full truncate text-xs text-muted">Zum Board</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
