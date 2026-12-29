"use client";
// OMA Blocks — Turnierseite: eigener Stand, Warteraum mit Countdown, Tabellen, Siegerehrung

import { Eye, Loader2, LogOut, Play } from "@/components/icons";
import type { RoomState } from "@/lib/blocks/protocol";
import { groupLabel, lastRound, myStanding, type TournamentState } from "@/lib/blocks/tournament-shared";
import TournamentStandings, { Ceremony, TournamentPath } from "./TournamentStandings";
import { CARD, Face, GO, SEC, SOFT, TITLE } from "./ui";
import { Stage, StageHeader } from "./VersusHome";
import { names, WatchCount } from "./VersusScreens";

/** Warteraum: wer da ist, wer fehlt und wann es losgeht */
function WaitingRoom({ room, state, viewerId, now }: { room: RoomState; state: TournamentState | null; viewerId: string | null; now: number }) {
  const tour = room.tour!, here = new Map(room.players.map((p) => [p.id, p])), playing = !!viewerId && here.has(viewerId);
  const known = new Map([...(state?.groups.flatMap((g) => g.rows) ?? []), ...(state?.final?.rows ?? [])].map((r) => [r.userId, r]));
  const roster = tour.roster.map((id) => ({ id, name: here.get(id)?.name ?? known.get(id)?.name ?? "Spieler", image: here.get(id)?.image ?? known.get(id)?.image ?? null, here: here.has(id) }));
  const missing = roster.filter((p) => !p.here).map((p) => (p.id === viewerId ? "du" : p.name)), secs = tour.startsAt ? Math.max(0, Math.ceil((tour.startsAt - now) / 1000)) : null;
  return (
    <section className={`${CARD} space-y-5 px-4 py-6 text-center`}>
      <div>
        <h2 className="text-lg font-extrabold">{tour.stage === "final" ? "Finale" : groupLabel(tour.group)}{!tour.done && `, Runde ${room.round + 1} von ${tour.rounds}`}</h2>
        {tour.done ? <p className="mt-2 font-semibold text-balance">{tour.stage === "final" ? "Das Finale ist gespielt. Gleich steht der Endstand fest." : `Alle Runden sind gespielt.${playing ? " Kommst du weiter, wechselst du automatisch ins Finale." : ""}`}</p>
          : secs !== null ? <><p role="timer" className={`${TITLE} mt-3 text-8xl tabular-nums`}>{secs}</p><p className="mt-2 text-sm font-semibold">{secs === 1 ? "Sekunde" : "Sekunden"} bis zum Start</p></>
          : <p className={`${TITLE} mt-3 text-3xl text-balance`}>Warten auf Mitspieler</p>}
      </div>
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-4">
        {roster.map((p) => (
          <li key={p.id} className="w-18">
            <Face src={p.image} name={p.name} size={56} className={`mx-auto border-2 ${p.here ? "border-white" : "border-dashed border-white/60 opacity-45 grayscale"} ${p.id === viewerId ? "ring-3 ring-primary" : ""}`} />
            <span className="mt-1 block truncate text-sm font-bold">{p.id === viewerId ? "Du" : p.name}</span>{!p.here && <span className={`block text-xs ${SOFT}`}>fehlt noch</span>}
          </li>
        ))}
      </ul>
      {!tour.done && missing.length > 0 && <p className={`text-sm text-balance ${SOFT}`}>{secs !== null ? `Es ${missing.length === 1 ? "fehlt" : "fehlen"} noch ${names(missing)}. Sind alle da, geht es sofort los.` : "Sobald zwei da sind, läuft die Zeit: Dann geht es nach höchstens 90 Sekunden los."}</p>}
      <WatchCount list={room.watchers} />
    </section>
  );
}

export default function TournamentPage({ eventId, state, room, viewerId, now, error, joining, canWatch, waitingFor, onJoin, onWatch, onLeave, onSettings }: {
  eventId: string; state: TournamentState | null; room: RoomState | null; viewerId: string | null; now: number; error: string | null; joining: boolean; canWatch: boolean;
  /** Gruppe, auf deren Raum man als Zuschauer wartet */ waitingFor: number | null;
  onJoin: () => void; onWatch: (phase: string, group: number) => void; onLeave: () => void; onSettings: () => void;
}) {
  const done = state?.phase === "done", mine = state && myStanding(state, viewerId), watching = !!room && !room.players.some((p) => p.id === viewerId);
  const stage = state?.phase === "final" ? state.final : state?.phase === "groups" && state.me.group !== null ? state.groups[state.me.group] : null;
  const at = stage?.rows.findIndex((r) => r.userId === viewerId) ?? -1, change = stage && at >= 0 ? lastRound(stage.rows[at], at + 1) : null;
  const canPick = canWatch && state && !state.me.canPlay && !room;
  return (
    <Stage className="space-y-5">
      <StageHeader title={state?.title ?? "Turnier"} sub="OMA Blocks Turnier" back={`/tournament/${eventId}`} backLabel="Zum Event" onSettings={onSettings}>
        {room && !done && <button type="button" onClick={onLeave} className={`${SEC} min-h-11! max-sm:size-11 max-sm:px-0!`}><LogOut className="size-4.5 sm:hidden" /><span className="max-sm:sr-only">{watching ? "Nicht mehr zuschauen" : "Raum verlassen"}</span></button>}
      </StageHeader>
      {!state || !mine ? <p role="status" className="flex items-center justify-center gap-2 py-10 font-bold"><Loader2 className="size-5 animate-spin" /> Turnierstand wird geladen …</p> : <>
        <TournamentPath state={state} />
        {done ? <><Ceremony state={state} viewerId={viewerId} />{mine.line && state.ranking[0]?.userId !== viewerId && <p className="text-center text-lg font-extrabold">{mine.line}</p>}</> : (
          <section className="text-center">
            <h2 className="text-2xl font-extrabold text-balance sm:text-3xl">{mine.line}</h2>
            {mine.more && <p className="mt-1 text-balance">{mine.more}</p>}
            {change && <p className="mt-1 text-sm font-bold text-primary">{change}</p>}
            {error && <p role="alert" className="mt-2 font-bold text-[#ffc2ca]">{error}</p>}
            {state.me.canPlay && !room && <button type="button" data-pad-default disabled={joining} onClick={onJoin} className={`${GO} mt-4 px-8!`}><Play className="size-5" /> Turnier-Raum betreten</button>}
            {canPick && (state.phase === "final" || state.phase === "groups") && waitingFor !== null && <p role="status" className="mt-3 flex items-center justify-center gap-2 text-sm font-bold"><Loader2 className="size-4 animate-spin" /> Sobald {state.phase === "final" ? "im Finale" : `in ${groupLabel(waitingFor)}`} jemand da ist, schaust du zu.</p>}
            {canPick && <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {state.phase === "final" && waitingFor === null && <button type="button" data-pad-default onClick={() => onWatch("final", 0)} className={`${GO} px-8!`}><Eye className="size-5" /> Beim Finale zuschauen</button>}
              {state.phase === "groups" && state.groups.map((g, i) => i !== waitingFor && <button key={g.label} type="button" onClick={() => onWatch("groups", i)} className={SEC}><Eye className="size-4.5" /> {g.label} zuschauen</button>)}
            </div>}
          </section>
        )}
      </>}
      {room?.tour && !done && <WaitingRoom room={room} state={state} viewerId={viewerId} now={now} />}
      {state && state.phase !== "pending" && <TournamentStandings state={state} viewerId={viewerId} />}
    </Stage>
  );
}
