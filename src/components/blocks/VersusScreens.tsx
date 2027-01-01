"use client";
// OMA Blocks Versus — Raum (Lobby) und Siegerpodest

import Link from "next/link";
import { shareText } from "@/components/games/share-text";
import { ArrowLeft, Check, Crown, Eye, Play, Plus, Send, Settings } from "@/components/icons";
import { RotateCcw } from "lucide-react";
import { MAX_ROOM_PLAYERS, type RoomPlayer, type RoomState } from "@/lib/blocks/protocol";
import { pointsForPlace } from "@/lib/blocks/tournament-shared";
import { CARD, Face, Facts, GO, ROUND, SEC, SOFT, TITLE } from "./ui";

export function invite(code: string): void {
  void shareText("Spiel mit mir OMA Blocks! Hier geht es in meinen Raum:", `${window.location.origin}/games/blocks/versus?raum=${code}`, "Einladungslink kopiert");
}

export const names = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} und ${list.at(-1)}`);

/** Knopf „Bereit“ bzw. „Nochmal“ und wer schon dabei ist. Kennt der Server das noch nicht, startet wie früher der Host. */
function ReadyButton({ room, me, again = false, onReady, onStart }: { room: RoomState; me: RoomPlayer; again?: boolean; onReady: (on: boolean) => void; onStart: () => void }) {
  const others = room.players.filter((p) => p.id !== me.id), waiting = others.filter((p) => !p.ready), alone = others.length === 0;
  const host = room.players.find((p) => p.host)?.name ?? "Der Host", ready = others.filter((p) => p.ready);
  if (me.ready === undefined) {
    if (!me.host) return <p className="text-center font-bold">{host} startet die nächste Runde.</p>;
    return <button type="button" data-pad-default disabled={alone || room.phase !== "lobby"} className={`${GO} w-full`} onClick={onStart}><Play className="size-5" /> {alone ? "Warte auf Mitspieler" : "Runde starten"}</button>;
  }
  return (
    <div className="space-y-2.5 text-center">
      <button type="button" data-pad-default aria-pressed={me.ready} className={`${me.ready ? `${SEC} min-h-14! text-xl!` : GO} w-full`} onClick={() => onReady(!me.ready)}>
        {me.ready ? <><Check className="size-5" /> Du bist dabei</> : again ? <><RotateCcw className="size-5" /> Nochmal</> : <><Play className="size-5" /> Bereit</>}
      </button>
      {again && ready.length > 0 && <p className="flex items-center justify-center gap-2 text-sm font-semibold"><span className="flex -space-x-2">{ready.slice(0, 3).map((p) => <Face key={p.id} src={p.image} name={p.name} size={26} className="border-2 border-white" />)}</span>{names(ready.map((p) => p.name))} {ready.length === 1 ? "ist" : "sind"} schon dabei</p>}
      <p role="status" className="text-[13px] text-balance">
        {alone ? "Außer dir ist niemand im Raum. Lade jemanden ein." : !me.ready ? "Es geht los, sobald alle bereit sind." : waiting.length ? `Es fehlt noch: ${names(waiting.map((p) => p.name))}` : "Gleich geht es los …"}
      </p>
      {me.host && !alone && waiting.length > 0 && room.phase === "lobby" && <button type="button" onClick={onStart} className="min-h-11 px-3 text-sm font-bold underline underline-offset-4">Jetzt starten, ohne zu warten</button>}
    </div>
  );
}

type Watcher = NonNullable<RoomState["watchers"]>[number];

/** „3 schauen zu“ für die Spieler während der Runde */
export function WatchCount({ list }: { list: Watcher[] | undefined }) {
  if (!list?.length) return null;
  return <p title={names(list.map((w) => w.name))} className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold whitespace-nowrap text-[#cbbff2]"><Eye aria-hidden className="size-4" /> {list.length === 1 ? "1 schaut zu" : `${list.length} schauen zu`}</p>;
}

/** Zuschauer: jederzeit einsteigen, solange ein Platz frei ist */
export function PlayButton({ room, onPlay }: { room: RoomState; onPlay: () => void }) {
  const full = room.players.length >= MAX_ROOM_PLAYERS;
  return (
    <div className="space-y-2.5 text-center">
      <button type="button" data-pad-default disabled={full} className={`${GO} w-full`} onClick={onPlay}><Play className="size-5" /> {full ? "Alle Plätze sind belegt" : "Mitspielen"}</button>
      <p className="text-[13px] text-balance">Du schaust zu. Sobald die Runde startet, siehst du alle Felder.</p>
    </div>
  );
}

interface RoomProps { room: RoomState; /** null = schaut nur zu */ me: RoomPlayer | null; onPlay: () => void; onReady: (on: boolean) => void; onStart: () => void }

export function Lobby({ room, me, onPlay, onReady, onStart, onWatch, viewerId, onLeave, onSettings }: RoomProps & { onWatch: () => void; viewerId: string | null; onLeave: () => void; onSettings: () => void }) {
  const host = room.players.find((p) => p.host), free = MAX_ROOM_PLAYERS - room.players.length;
  const winners = room.players.filter((p) => p.wins > 0).sort((a, b) => b.wins - a.wins);
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-3.5 px-4 py-1 lg:max-w-4xl short:max-w-3xl">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Raum verlassen" title="Raum verlassen" className={ROUND} onClick={onLeave}><ArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1"><h1 className="truncate text-2xl font-extrabold leading-tight">{me && host?.id === me.id ? "Dein Raum" : `Raum von ${host?.name ?? "Unbekannt"}`}</h1><p className={`text-[13px] ${SOFT}`}>{room.players.length} von {MAX_ROOM_PLAYERS} Plätzen, {room.isPublic ? "offen für alle" : "nur mit Einladung"}</p></div>
        <button type="button" aria-label="Einstellungen" title="Einstellungen" className={ROUND} onClick={onSettings}><Settings className="size-5" /></button>
      </header>
      <div className="grid flex-1 content-center gap-3.5 lg:grid-cols-[1.4fr_1fr] lg:items-start short:grid-cols-[1.4fr_1fr] short:items-start">
        <div className={`${CARD} flex items-center justify-between gap-3 p-4 lg:col-start-2 short:col-start-2`}>
          <div><p className={`text-[13px] font-semibold ${SOFT}`}>Raumcode</p><p className="text-3xl font-extrabold tracking-[0.14em] select-text">{room.code}</p></div>
          <button type="button" className={SEC} onClick={() => invite(room.code)}><Send className="size-4.5" /> Einladen</button>
        </div>
        <ul className={`${CARD} grid grid-cols-4 gap-x-2 gap-y-5 p-4 pt-6 lg:row-span-3 lg:row-start-1 lg:gap-y-10 lg:py-10 short:row-span-3 short:row-start-1`}>
          {room.players.map((p) => (
            <li key={p.id} className="min-w-0 text-center">
              <span className="relative inline-block">
                {p.host && <Crown aria-label="Leitet den Raum" className="absolute -top-4 left-1/2 size-6 -translate-x-1/2 fill-coin text-coin" />}
                <Face src={p.image} name={p.name} size={60} className={`border-2 border-white ${p.id === me?.id ? "ring-3 ring-primary" : ""}`} />
                {p.ready && <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-primary text-primary-ink"><Check aria-label="Bereit" className="size-4" /></span>}
              </span>
              <span className="mt-1 block truncate text-sm font-bold">{p.id === me?.id ? "Du" : p.name}</span>
            </li>
          ))}
          {Array.from({ length: free }, (_, i) => (
            <li key={i} className="min-w-0 text-center"><button type="button" onClick={() => invite(room.code)} className="group w-full"><span className="mx-auto grid size-15 place-items-center rounded-full border-2 border-dashed border-white/45 bg-black/25 group-hover:bg-white/15"><Plus className="size-5" /></span><span className="mt-1 block truncate text-sm font-semibold">Einladen</span></button></li>
          ))}
        </ul>
        {winners.length > 0 && (
          <section className={`${CARD} p-4 lg:col-start-2 short:col-start-2`}><h2 className="font-bold">Siege</h2><ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">{winners.map((p) => <li key={p.id} className="flex items-center gap-2 text-lg font-extrabold"><Face src={p.image} name={p.name} size={28} className="border-2 border-white" /><span className="sr-only">{p.name}</span>{p.wins}</li>)}</ul></section>
        )}
        {!!room.watchers?.length && (
          <section className={`${CARD} p-4 lg:col-start-2 short:col-start-2`}><h2 className="flex items-center gap-2 font-bold"><Eye aria-hidden className="size-4.5" /> Schauen zu</h2><p className={`mt-1 text-sm ${SOFT}`}>{names([...room.watchers].sort((a, b) => Number(b.id === viewerId) - Number(a.id === viewerId)).map((w) => (w.id === viewerId ? "Du" : w.name)))}</p></section>
        )}
        <section className={`${CARD} p-4 lg:col-start-2 short:col-start-2 ${room.watchers?.length || winners.length ? "short:hidden" : ""}`}><h2 className="font-bold">So geht’s</h2><p className={`mt-1 text-sm ${SOFT}`}>Volle Linien schicken den anderen graue Reihen. Wer zuletzt übrig ist, gewinnt.</p></section>
      </div>
      <div className="mx-auto w-full max-w-md pb-2 text-center">
        {me ? <ReadyButton {...{ room, me, onReady, onStart }} /> : <PlayButton room={room} onPlay={onPlay} />}
        {me && room.watchers && room.players.length > 1 && <button type="button" onClick={onWatch} className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-bold hover:underline"><Eye className="size-4" /> Nur zuschauen</button>}
      </div>
    </div>
  );
}

export interface Placed { id: string; place: number; name: string; image: string | null; /** Sekunden bis zum Ausscheiden */ out: number | null }
export interface EndInfo { round: number; seconds: number; placed: Placed[]; mine: { sent: number; received: number; quads: number } | null }

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const STEP = { 1: ["h-32 short:h-20 lg:h-44", "bg-coin", 74], 2: ["h-20 short:h-14 lg:h-28", "bg-[#cbd5e1]", 58], 3: ["h-14 short:h-10 lg:h-18", "bg-[#dd8a48]", 58] } as const;

/** Treppchen für die Plätze 1 bis 3, für eine Runde und fürs ganze Turnier */
export function PodiumSteps({ placed, meId, points = false }: { placed: { id: string; place: number; name: string; image: string | null }[]; meId: string | null; /** Turnier: Punkte dieser Runde dazuschreiben */ points?: boolean }) {
  return (
    <ol className="flex items-end justify-center gap-2">
      {[2, 1, 3].flatMap((n) => placed.filter((p) => p.place === n)).map((p) => {
        const [height, color, size] = STEP[p.place as 1 | 2 | 3];
        return (
          <li key={p.id} className="flex min-w-0 max-w-36 flex-1 flex-col items-center text-center">
            {p.place === 1 && <Crown aria-hidden className="size-8 fill-coin text-coin short:size-5" />}
            <Face src={p.image} name={p.name} size={size} className="border-2 border-white short:size-10! short:text-sm!" />
            <span className="my-1.5 w-full truncate text-sm font-bold">{p.id === meId ? "Du" : p.name}{points && <span className="block text-primary">+{pointsForPlace(p.place)} Punkte</span>}</span>
            <span className={`grid w-full origin-bottom place-items-start justify-center rounded-t-xl border-t-4 border-white/50 pt-1.5 text-4xl font-extrabold text-[#1c1230] short:text-2xl animate-[podium-rise_500ms_ease-out] ${height} ${color}`}><span className="sr-only">Platz </span>{p.place}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Podium({ end, room, me, onPlay, onReady, onStart, onBack }: RoomProps & { end: EndInfo; onBack: () => void }) {
  const top = end.placed.filter((p) => p.place <= 3), rest = end.placed.filter((p) => p.place > 3);
  const winner = end.placed.find((p) => p.place === 1), mine = end.placed.find((p) => p.id === me?.id);
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-4 px-4 py-2 short:grid short:max-w-3xl short:grid-cols-2 short:content-center short:items-center">
      <div>
        <div className="mb-5 text-center short:mb-2">
          <h1 className={`${TITLE} text-5xl text-balance short:text-2xl`}>{!winner ? "Runde vorbei" : winner.id === me?.id ? "Du gewinnst!" : `${winner.name} gewinnt!`}</h1>
          <p className="mt-2.5 text-sm font-bold short:mt-1">{mine && mine.place > 1 ? `Du bist auf Platz ${mine.place}. ` : ""}Runde {end.round}, {clock(end.seconds)} Minuten</p>
        </div>
        <PodiumSteps placed={top} meId={me?.id ?? null} points={!!room.tour} />
        {rest.length > 0 && <ol className={`${CARD} rounded-t-none px-4 py-2`}>{rest.map((p) => <li key={p.id} className="flex items-center gap-2.5 py-1 font-bold"><span className="w-5">{p.place}.</span><Face src={p.image} name={p.name} size={26} /><span className="min-w-0 flex-1 truncate">{p.id === me?.id ? "Du" : p.name}</span>{room.tour && <span className="text-sm text-primary">+{pointsForPlace(p.place)}</span>}{p.out !== null && <span className={`text-xs ${SOFT}`}>raus nach {clock(p.out)}</span>}</li>)}</ol>}
      </div>
      <div className="space-y-4">
        {end.mine && me && <section className={`${CARD} px-2 py-3`}><Facts items={[{ value: end.mine.sent, label: "geschickt" }, { value: end.mine.received, label: "bekommen" }, { value: end.mine.quads, label: "Vierer" }, { value: me.wins, label: me.wins === 1 ? "Sieg" : "Siege" }]} /></section>}
        {room.tour ? <p role="status" className="text-center font-bold">Gleich geht es zurück in den Warteraum.</p> : <>
          {me ? <ReadyButton again {...{ room, me, onReady, onStart }} /> : <PlayButton room={room} onPlay={onPlay} />}
          <Link href="/games/blocks" className={`${SEC} w-full`}><ArrowLeft className="size-4" /> Zur Blocks-Startseite</Link>
          <button type="button" onClick={onBack} className="mx-auto flex min-h-11 items-center px-4 text-sm font-bold hover:underline">Zurück in den Raum</button>
        </>}
      </div>
    </div>
  );
}
