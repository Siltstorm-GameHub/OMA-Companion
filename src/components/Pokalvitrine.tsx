"use client";

import { useState } from "react";
import Link from "next/link";
import RankedAvatar from "@/components/RankedAvatar";
import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import ShareCardButton from "@/components/share/ShareCardButton";
import { getWanderpokal } from "@/lib/wanderpocal";
import type { VitrineTrophy, VitrinePlaque } from "@/lib/wanderpokal-vitrine";
import type { WanderpokalPerson } from "@/lib/wanderpokal-event";

const DAY_MS = 24 * 3600_000;
const TZ = "Europe/Berlin";

function daysLabel(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  return d < 1 ? "< 1 Tag" : d === 1 ? "1 Tag" : `${d} Tage`;
}
function sinceLabel(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  return d < 1 ? "seit heute" : d === 1 ? "seit 1 Tag" : `seit ${d} Tagen`;
}
function date(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ });
}
function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: TZ });
}
function names(people: WanderpokalPerson[]): string {
  return people.length <= 1 ? (people[0]?.name ?? "") : `${people.slice(0, -1).map(p => p.name).join(", ")} & ${people[people.length - 1].name}`;
}

function current(t: VitrineTrophy): VitrinePlaque | null {
  return t.plaques[0] && !t.plaques[0].endedAt ? t.plaques[0] : null;
}

/** Gravurplatte: Namen, Zeitraum, Verteidigungen — die laufende glänzt. */
function Plaque({ plaque, nowMs }: { plaque: VitrinePlaque; nowMs: number }) {
  const live = !plaque.endedAt;
  const held = (plaque.endedAt ? new Date(plaque.endedAt).getTime() : nowMs) - new Date(plaque.startedAt).getTime();
  return (
    <li className={`rounded-lg border px-3 py-2 ${live
      ? "border-amber-400/60 bg-gradient-to-r from-amber-300/25 via-amber-500/15 to-amber-300/10 shadow-[0_0_14px_rgba(251,191,36,0.18)]"
      : "border-amber-700/40 bg-gradient-to-r from-amber-900/30 to-amber-950/20"}`}>
      <div className="flex items-center gap-2">
        <span className={`min-w-0 flex-1 truncate font-serif text-sm font-semibold tracking-wide ${live ? "text-amber-100" : "text-amber-200/80"}`}
          style={{ fontVariant: "small-caps" }}>
          {plaque.holders.map((p, i) => (
            <span key={p.id}>{i > 0 && " & "}<Link href={`/profile/${p.id}`} className="hover:underline">{p.name}</Link></span>
          ))}
        </span>
        {live && <span className="shrink-0 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">aktuell</span>}
      </div>
      <p className="mt-0.5 text-[11px] text-amber-200/55 tabular-nums">
        {date(plaque.startedAt)} – {plaque.endedAt ? date(plaque.endedAt) : "heute"} · {daysLabel(held)}
        {plaque.defenses > 0 && ` · ${plaque.defenses}× verteidigt`}
      </p>
    </li>
  );
}

/**
 * Pokalvitrine auf der Rangliste: alle 7 Wanderpokale im Regal (Emblem, Halter, seit wann), darunter
 * der angewählte Pokal mit seiner Historie als Gravurplatten, Rekorden und der nächsten Chance.
 * Daten: lib/wanderpokal-vitrine.ts. `nowMs` kommt vom Server, damit "seit …" beim Hydrieren gleich bleibt.
 */
export default function Pokalvitrine({ trophies, viewerId, nowMs }: { trophies: VitrineTrophy[]; viewerId: string | null; nowMs: number }) {
  const mineFirst = trophies.find(t => current(t)?.holders.some(h => h.id === viewerId));
  const [selected, setSelected] = useState(mineFirst?.key ?? trophies.find(t => current(t))?.key ?? trophies[0]?.key);
  const sel = trophies.find(t => t.key === selected) ?? trophies[0];
  if (!sel) return null;
  const selDef = getWanderpokal(sel.key);
  const selCur = current(sel);
  const heldCount = trophies.filter(t => current(t)).length;

  return (
    <section id="pokalvitrine" aria-label="Pokalvitrine" className="scroll-mt-36 overflow-hidden rounded-card border border-amber-500/20 bg-surface shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-4 sm:px-5">
        <h2 className="text-base font-extrabold text-fg">🏆 Pokalvitrine</h2>
        <p className="text-xs text-muted">
          {heldCount} von {trophies.length} Wanderpokalen vergeben · Wer das letzte Event einer Spielart gewinnt, nimmt den Pokal mit.
        </p>
      </div>

      {/* Regal */}
      <div role="tablist" aria-label="Wanderpokale"
        className="mt-3 flex snap-x gap-1 overflow-x-auto px-3 pb-3 sm:grid sm:grid-cols-7 sm:overflow-visible sm:px-4">
        {trophies.map(t => {
          const def = getWanderpokal(t.key);
          if (!def) return null;
          const cur = current(t);
          const mine = !!cur?.holders.some(h => h.id === viewerId);
          const active = t.key === sel.key;
          return (
            <button key={t.key} type="button" role="tab" aria-selected={active} onClick={() => setSelected(t.key)}
              className={`flex w-[6.5rem] shrink-0 snap-start flex-col items-center gap-1.5 rounded-xl px-1 pb-2 pt-3 transition-colors sm:w-auto ${
                active ? "bg-amber-500/10 ring-1 ring-amber-500/40" : "hover:bg-surface-2"}`}>
              <WanderpokalEmblem trophy={t.key} size="lg" vacant={!cur} glow={mine} />
              {cur ? (
                <>
                  <span className="flex -space-x-1.5">
                    {cur.holders.slice(0, 3).map(h => (
                      <RankedAvatar key={h.id} userId={h.id} src={h.image} alt={h.name} rankPoints={h.rankPoints} size={22} variant="flat" />
                    ))}
                  </span>
                  <span className={`w-full truncate text-center text-xs font-semibold ${mine ? "text-amber-200" : "text-fg"}`}>{mine ? "Du" : names(cur.holders)}</span>
                  <span className="text-[10px] text-subtle tabular-nums">
                    {sinceLabel(nowMs - new Date(cur.startedAt).getTime())}{cur.defenses > 0 ? ` · 🛡 ${cur.defenses}` : ""}
                  </span>
                </>
              ) : (
                <span className="text-center text-[11px] leading-tight text-subtle">noch nie<br />vergeben</span>
              )}
            </button>
          );
        })}
      </div>
      {/* Regalbrett */}
      <div aria-hidden className="mx-3 h-1.5 rounded-full bg-gradient-to-r from-amber-900/0 via-amber-700/60 to-amber-900/0 sm:mx-4" />

      {/* Angewählter Pokal */}
      <div role="tabpanel" className="grid gap-5 p-4 sm:grid-cols-[auto_1fr] sm:p-5">
        <div className="flex flex-col items-center gap-3 sm:w-48">
          <WanderpokalEmblem trophy={sel.key} size="xl" vacant={!selCur} glow={!!selCur} />
          <div className="space-y-1 text-center text-xs text-muted">
            {selDef && selDef.genres.length > 1 && <p>zählt für {selDef.genres.length} Genres</p>}
            {sel.longestReignMs !== null && <p>Längste Amtszeit: <span className="font-semibold text-fg">{daysLabel(sel.longestReignMs)}</span></p>}
            {sel.mostDefenses > 0 && <p>Meiste Verteidigungen: <span className="font-semibold text-fg">{sel.mostDefenses}</span></p>}
          </div>
          {selCur && (
            <ShareCardButton kind="wanderpokal" id={sel.key} size="sm" label="Pokal teilen"
              text={`${names(selCur.holders)} – Wanderpokal ${selDef?.title ?? ""}:`} />
          )}
        </div>
        <div className="min-w-0 space-y-3">
          {sel.next ? (
            <Link href={`/tournament/${sel.next.id}`}
              className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft/40 px-3 py-2.5 hover:border-primary/60">
              <span className="text-lg">⚔️</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary-fg">
                  {selCur?.holders.some(h => h.id === viewerId) ? "Nächste Titelverteidigung" : "Deine nächste Chance"}
                </span>
                <span className="block truncate text-sm font-semibold text-fg">{sel.next.title}</span>
              </span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{dateTime(sel.next.startAt)}</span>
            </Link>
          ) : (
            <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-subtle">
              Gerade ist kein Event angesetzt, das für {selDef?.title ?? "diesen Pokal"} zählt.
            </p>
          )}

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-subtle">Gravurplatten</h3>
            {sel.plaques.length > 0 ? (
              <ol className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {sel.plaques.map(p => <Plaque key={p.startedAt} plaque={p} nowMs={nowMs} />)}
              </ol>
            ) : (
              <p className="text-sm text-muted">Noch keine Namen eingraviert – wer das nächste passende Event gewinnt, steht hier als Erstes.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
