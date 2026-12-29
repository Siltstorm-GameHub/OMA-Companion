"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import TrophyCup from "@/components/TrophyCup";
import { formatBerlinDate } from "@/lib/time";
import type { PermanentTrophy, TrophyPerson, WanderTrophy } from "@/lib/trophy-shelf";

const DAY_MS = 86_400_000;
/** So viele dauerhafte Trophäen stehen im Regal, bevor "Alle zeigen" kommt */
const FIRST = 10;

const longDate = (iso: string) => formatBerlinDate(iso, { day: "2-digit", month: "long", year: "numeric" });
const shortDate = (iso: string) => formatBerlinDate(iso, { day: "2-digit", month: "short", year: "numeric" });

/** Viele Reihen tragen die Saison schon im Namen */
const seasonOf = (t: PermanentTrophy) => t.seasonNumber && !/saison|season/i.test(t.title) ? t.seasonNumber : null;

function daysLabel(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  return d < 1 ? "unter 1 Tag" : d === 1 ? "1 Tag" : `${d} Tage`;
}

function People({ people }: { people: TrophyPerson[] }) {
  return <>{people.map((p, i) => (
    <span key={p.userId}>
      {i > 0 && (i === people.length - 1 ? " und " : ", ")}
      <Link href={`/profile/${p.userId}`} className="font-semibold text-fg hover:text-primary-fg">{p.name}</Link>
    </span>
  ))}</>;
}

function Spot({ active, onSelect, cup, title, sub, tone = "text-muted" }: {
  active: boolean; onSelect: () => void; cup: ReactNode; title: string; sub: string; tone?: string;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onSelect}
      className={`flex w-[7rem] flex-col items-center justify-end gap-1.5 rounded-xl px-1 pb-2 pt-3 text-center transition-colors ${
        active ? "bg-amber-500/10 ring-1 ring-amber-500/40" : "hover:bg-surface-2"}`}>
      {cup}
      {/* feste Höhe, damit alle Pokale auf einer Linie stehen */}
      <span className="flex min-h-[3.25rem] w-full flex-col gap-1">
        <span className="line-clamp-2 break-words text-xs font-semibold leading-tight text-fg">{title}</span>
        <span className={`text-[11px] leading-tight ${tone}`}>{sub}</span>
      </span>
    </button>
  );
}

function Board({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold text-muted">{label}</h3>
      <div className="flex flex-wrap items-stretch gap-1">{children}</div>
      {/* Regalbrett */}
      <div aria-hidden className="mt-1 h-1.5 rounded-full bg-gradient-to-r from-amber-900/70 via-amber-700/70 to-amber-900/70" />
    </div>
  );
}

function PermanentStory({ t }: { t: PermanentTrophy }) {
  const season = t.kind === "season";
  return (
    <>
      <p className="text-sm font-bold text-fg">{t.title}{seasonOf(t) ? ` · Saison ${seasonOf(t)}` : ""}</p>
      <p className="mt-0.5 text-sm text-muted">
        {season ? "Gesamtsieg der Saison" : "Turniersieg"}
        {t.at && <> am {longDate(t.at)}</>}
        {t.total && t.total > 1 && <>, Platz 1 von {t.total}</>}.
      </p>
      <Link href={t.href} className="mt-1.5 inline-block text-xs font-semibold text-primary-fg hover:underline">
        {season ? "Zur Reihe" : "Zum Event"} →
      </Link>
    </>
  );
}

function WanderStory({ t, isOwn }: { t: WanderTrophy; isOwn: boolean }) {
  const facts = [
    t.current && t.since ? `gehalten seit ${longDate(t.since)}` : `insgesamt ${daysLabel(t.heldMs)} gehalten`,
    t.reigns > 1 ? `${t.reigns}× geholt` : null,
    t.defenses > 0 ? `${t.defenses}× verteidigt` : null,
    t.wins > 0 ? `${t.wins} ${t.wins === 1 ? "Sieg" : "Siege"}${t.rank ? ` (Platz ${t.rank} bei diesem Pokal)` : ""}` : null,
  ].filter(Boolean);
  return (
    <>
      <p className="text-sm font-bold text-fg">Wanderpokal {t.title}</p>
      <p className="mt-0.5 text-sm text-muted">{facts.join(" · ")}</p>
      {t.others.length > 0 && (
        <p className="mt-0.5 text-sm text-muted">{t.current ? "Zusammen mit " : "Jetzt bei "}<People people={t.others} /></p>
      )}
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-primary-fg">
        {t.next && (
          <Link href={`/tournament/${t.next.id}`} className="hover:underline">
            {!isOwn ? "Nächstes Event" : t.current ? "Nächste Verteidigung" : "Hol ihn dir zurück"}: {t.next.title}, {shortDate(t.next.startAt)} →
          </Link>
        )}
        <Link href="/leaderboard#pokalvitrine" className="hover:underline">Zur Pokalvitrine →</Link>
      </div>
    </>
  );
}

/**
 * Trophäenregal im Profil (Reiter "Erfolge"): oben, was für immer bleibt (Saison- und Turniersiege),
 * darunter gehaltene und frühere Wanderpokale. Antippen zeigt die Geschichte dazu.
 * Fremde Profile ohne Trophäen: kein Regal. Daten: lib/trophy-shelf.ts.
 */
export default function TrophyShelf({ permanent, wander, isOwn, nextChance }: {
  permanent: PermanentTrophy[];
  wander: WanderTrophy[];
  isOwn: boolean;
  /** Nächstes Event, bei dem es einen Pokal zu holen gibt (für das leere Regal) */
  nextChance: { id: string; title: string; startAt: string; motif: string } | null;
}) {
  const [selected, setSelected] = useState<string | null>(permanent[0]?.id ?? wander[0]?.key ?? null);
  const [all, setAll] = useState(false);
  const empty = permanent.length === 0 && wander.length === 0;
  if (empty && !isOwn) return null;

  const selPermanent = permanent.find(t => t.id === selected);
  const selWander = wander.find(t => t.key === selected);
  const shown = all ? permanent : permanent.slice(0, FIRST);

  return (
    <section aria-label="Trophäenregal" className="rounded-card border border-amber-500/20 bg-surface p-4 shadow-card sm:p-5">
      <h2 className="text-base font-extrabold text-fg">Trophäenregal</h2>

      {empty ? (
        <div className="mt-3 flex items-center gap-4">
          <TrophyCup motif={nextChance?.motif ?? null} kind="wander" size={100} faded />
          <div className="min-w-0">
            <p className="text-sm text-muted">Hier ist noch Platz für deinen ersten Pokal.</p>
            <Link href={nextChance ? `/tournament/${nextChance.id}` : "/events"} className="mt-1.5 inline-block text-sm font-semibold text-primary-fg hover:underline">
              {nextChance ? <>Deine nächste Chance: {nextChance.title}, {shortDate(nextChance.startAt)} →</> : "Zu den Events →"}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {permanent.length > 0 && (
            <Board label={isOwn ? "Für immer deine" : "Für immer"}>
              {shown.map(t => (
                <Spot key={t.id} active={t.id === selected} onSelect={() => setSelected(t.id)}
                  cup={<TrophyCup motif={t.motif} kind={t.kind} size={t.kind === "season" ? 104 : 88} />}
                  title={t.title} sub={t.kind === "season" ? `Saisonsieg${seasonOf(t) ? ` · S${seasonOf(t)}` : ""}` : "Turniersieg"}
                  tone={t.kind === "season" ? "font-semibold text-amber-300" : undefined} />
              ))}
            </Board>
          )}
          {permanent.length > FIRST && !all && (
            <button type="button" onClick={() => setAll(true)} className="text-xs font-semibold text-primary-fg hover:underline">
              Alle {permanent.length} zeigen
            </button>
          )}
          {wander.length > 0 && (
            <Board label="Wanderpokale">
              {wander.map(t => (
                <Spot key={t.key} active={t.key === selected} onSelect={() => setSelected(t.key)}
                  cup={<TrophyCup motif={t.key} kind="wander" size={88} faded={!t.current} />}
                  title={t.title} sub={t.current ? (isOwn ? "hältst du gerade" : "hält ihn gerade") : `${daysLabel(t.heldMs)} gehalten`}
                  tone={t.current ? "font-semibold text-amber-300" : undefined} />
              ))}
            </Board>
          )}
          <div aria-live="polite" className="rounded-xl bg-surface-2 px-3.5 py-3">
            {selPermanent && <PermanentStory t={selPermanent} />}
            {selWander && <WanderStory t={selWander} isOwn={isOwn} />}
          </div>
        </div>
      )}
    </section>
  );
}
