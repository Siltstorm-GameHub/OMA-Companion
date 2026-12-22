"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import ShareCardButton from "@/components/share/ShareCardButton";
import { getWanderpokal } from "@/lib/wanderpocal";
import type { WanderpokalMomentData } from "@/lib/wanderpokal-moment";

const SEEN_KEY = "wp-moments-seen";
const DAY_MS = 24 * 3600_000;

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
function markSeen(key: string) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen().filter(k => k !== key), key].slice(-50))); } catch { /* privater Modus */ }
}

function join(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}
function days(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  return d < 1 ? "weniger als einen Tag" : d === 1 ? "einen Tag" : `${d} Tage`;
}
function times(n: number): string {
  return n === 1 ? "einmal" : `${n}‑mal`;
}
function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
}

function Text({ m, title }: { m: WanderpokalMomentData; title: string }) {
  const pokal = <strong className="text-amber-200">{title}</strong>;
  if (m.kind === "won") {
    const team = m.partners.length > 0;
    const subject = team ? <>Du und {join(m.partners)} habt</> : <>Du hast</>;
    if (m.others.length === 0) {
      return <p>{subject} {team ? "euch" : "dir"} den Wanderpokal {pokal} geholt – er war bisher noch nie vergeben.</p>;
    }
    const plural = m.others.length > 1;
    return (
      <p>
        {subject} {join(m.others)} den Wanderpokal {pokal} abgenommen.
        {m.endedHeldMs !== null && <>
          {" "}{join(m.others)} {plural ? "hielten" : "hielt"} ihn {days(m.endedHeldMs)}
          {m.endedDefenses > 0 && <> und {plural ? "verteidigten" : "verteidigte"} ihn {times(m.endedDefenses)}</>}.
        </>}
      </p>
    );
  }
  return (
    <p>
      {join(m.others)} {m.others.length > 1 ? "haben" : "hat"} dir den Wanderpokal {pokal} abgenommen.
      {m.endedHeldMs !== null && <>
        {" "}Du hattest ihn {days(m.endedHeldMs)}
        {m.endedDefenses > 0 && <> und hast ihn {times(m.endedDefenses)} verteidigt</>}.
      </>}
    </p>
  );
}

/**
 * Übergabe-Moment beim App-Start: einmaliges Overlay für gewonnene ("Wanderpokal gewonnen!") und
 * verlorene Wanderpokale ("Dein Wanderpokal ist weg" + Revanche-Event). Mehrere werden nacheinander
 * gezeigt. Daten: lib/wanderpokal-moment.ts, eingebunden im Dashboard-Layout.
 */
export default function WanderpokalMoment({ moments }: { moments: WanderpokalMomentData[] }) {
  const [queue, setQueue] = useState<WanderpokalMomentData[]>([]);

  useEffect(() => {
    const seen = new Set(readSeen());
    const open = moments.filter(m => !seen.has(m.key));
    if (open.length === 0) return;
    // Kurz warten, damit die Seite erst steht, bevor das Overlay aufgeht.
    const t = setTimeout(() => setQueue(open), 700);
    return () => clearTimeout(t);
  }, [moments]);

  const m = queue[0];
  const close = () => {
    if (m) markSeen(m.key);
    setQueue(q => q.slice(1));
  };
  if (!m || !getWanderpokal(m.trophy)) return null;
  const won = m.kind === "won";

  return (
    <Modal open onClose={close} size="sm"
      panelClassName={`relative overflow-hidden rounded-3xl border ${won ? "border-amber-400/50 bg-gradient-to-b from-amber-500/20 via-surface to-surface" : "border-line bg-surface"} shadow-2xl`}>
      <MomentCard key={m.key} m={m} more={queue.length > 1} onClose={close} />
    </Modal>
  );
}

/** Inhalt des Overlays (einzeln exportiert für die Vorschau). */
export function MomentCard({ m, more, onClose: close }: { m: WanderpokalMomentData; more: boolean; onClose: () => void }) {
  const def = getWanderpokal(m.trophy);
  if (!def) return null;
  const won = m.kind === "won";

  return (
    <div className="relative flex flex-col items-center gap-4 text-center" aria-live="polite">
      {won && <div aria-hidden className="wp-moment-rays pointer-events-none absolute left-1/2 -ml-40 size-80" style={{ top: -86 }} />}
      <div className={`relative ${won ? "wp-moment-pop" : "wp-moment-fade"}`}>
        <WanderpokalEmblem trophy={def.key} size="xl" glow={won} vacant={!won} />
      </div>

      <div className="relative space-y-2">
        <p className={`text-xs font-semibold uppercase tracking-widest ${won ? "text-amber-300" : "text-muted"}`}>
          {won ? "🏆 Wanderpokal gewonnen!" : "Dein Wanderpokal ist weg"}
        </p>
        <div className="text-sm leading-relaxed text-gray-300"><Text m={m} title={def.title} /></div>
        {won && <p className="text-xs text-muted">Wer das nächste passende Event gewinnt, nimmt ihn dir wieder ab – verteidige ihn!</p>}
      </div>

      <div className="relative flex w-full flex-col gap-2">
        {won && (
          <ShareCardButton kind="wanderpokal" id={def.key} params={{ e: m.eventId }} variant="accent" className="w-full justify-center"
            label="Sieg teilen" text={`Ich habe den Wanderpokal ${def.title} geholt!`} />
        )}
        {won && (
          <Link href={`/hub/wallpaper?win=trophy:${def.key}`} onClick={close}
            className="rounded-control border border-line px-3 py-2 text-sm font-semibold text-fg hover:bg-surface-2">
            Sieger-Wallpaper gestalten
          </Link>
        )}
        {!won && (m.revanche ? (
          <Link href={`/tournament/${m.revanche.id}`} onClick={close}
            className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary-soft/40 px-3 py-2.5 text-left hover:border-primary/70">
            <span className="text-lg">⚔️</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary-fg">Revanche</span>
              <span className="block truncate text-sm font-semibold text-fg">{m.revanche.title}</span>
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">{dateTime(m.revanche.startAt)}</span>
          </Link>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-subtle">
            Noch ist kein Event angesetzt, das für {def.title} zählt – die Revanche kommt.
          </p>
        ))}
        <div className="flex gap-2">
          <Link href="/leaderboard#pokalvitrine" onClick={close}
            className="flex-1 rounded-control border border-line px-3 py-2 text-sm font-semibold text-fg hover:bg-surface-2">
            Zur Pokalvitrine
          </Link>
          <button type="button" onClick={close} autoFocus
            className={`flex-1 rounded-control px-3 py-2 text-sm font-bold ${won ? "bg-amber-400 text-amber-950 hover:bg-amber-300" : "bg-surface-2 text-fg hover:bg-surface-3"}`}>
            {more ? "Weiter" : won ? "Juhu!" : "Okay"}
          </button>
        </div>
      </div>
    </div>
  );
}
