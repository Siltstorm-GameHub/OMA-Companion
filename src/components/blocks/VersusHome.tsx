"use client";
// OMA Blocks Versus — Raumwahl im Spiel-Look: großer Knopf, Raumcode, offene Räume. Dazu der violette Rahmen (Stage)
// für alle Versus- und Turnier-Seiten, die nicht den ganzen Bildschirm füllen.

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ChevronDown, Eye, Monitor, Play, Plus, Send, Settings } from "@/components/icons";
import { MAX_ROOM_PLAYERS, ROOM_CODE_LENGTH, type PublicRoomInfo } from "@/lib/blocks/protocol";
import { levelBackground } from "./palette";
import { CARD, Face, GO, ROUND, SEC, SOFT, Stones, TITLE } from "./ui";
import { invite } from "./VersusScreens";

/** Violette Fläche in der normalen Seite. Am Handy geht sie bis an den Bildschirmrand. */
export function Stage({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl px-4 py-5 text-white sm:p-6 ${className}`} style={{ background: `${levelBackground(1)}, #120a2c` }}>{children}</div>;
}

export function StageHeader({ title, sub, back, backLabel, onSettings, children }: { title: string; sub: string; back: string; backLabel: string; onSettings: () => void; children?: ReactNode }) {
  return (
    <header className="mb-5 flex items-center gap-3">
      <Link href={back} aria-label={`Zurück: ${backLabel}`} title={backLabel} className={ROUND}><ArrowLeft className="size-5" /></Link>
      <div className="min-w-0 flex-1"><h1 className={`${TITLE} text-2xl text-balance sm:text-3xl`}><span className="sr-only">OMA Blocks: </span>{title}</h1><p className={`mt-1.5 text-[13px] ${SOFT}`}>{sub}</p></div>
      {children}
      <button type="button" aria-label="Einstellungen" title="Einstellungen" className={ROUND} onClick={onSettings}><Settings className="size-5" /></button>
    </header>
  );
}

function CodeForm({ code, onCode, canWatch, onJoin, onWatch }: { code: string; onCode: (c: string) => void; canWatch: boolean; onJoin: () => void; onWatch: () => void }) {
  const complete = code.length === ROOM_CODE_LENGTH;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (complete) onJoin(); }}>
      <label className="relative block">
        <span className="text-[13px] font-semibold">Raumcode eingeben</span>
        <span aria-hidden className="mt-2 grid grid-cols-5 gap-2">
          {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => <span key={i} className={`grid h-13 place-items-center rounded-xl border-2 bg-black/30 text-2xl font-extrabold ${code[i] ? "border-white/70" : i === code.length ? "border-white/45" : "border-white/20"}`}>{code[i] ?? ""}</span>)}
        </span>
        {/* Ein echtes Feld über den Kästchen: Einfügen, Löschen und Vorlesen klappen wie gewohnt */}
        <input value={code} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go"
          // Auch ein ganzer Einladungslink darf eingefügt werden
          onChange={(e) => onCode((/raum=([a-z0-9]+)/i.exec(e.target.value)?.[1] ?? e.target.value).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM_CODE_LENGTH))}
          className="peer absolute inset-x-0 bottom-0 h-13 w-full cursor-text rounded-xl text-[16px] opacity-0" />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-13 rounded-xl peer-focus:ring-2 peer-focus:ring-primary peer-focus:ring-offset-4 peer-focus:ring-offset-[#2c1b66]" />
      </label>
      {complete && <div className="mt-3 flex gap-2.5"><button type="submit" className={`${GO} min-h-12! flex-1 text-base!`}>Beitreten</button>{canWatch && <button type="button" onClick={onWatch} className={`${SEC} flex-1`}><Eye className="size-4.5" /> Zuschauen</button>}</div>}
    </form>
  );
}

function RoomCard({ room: r, onJoin, onWatch }: { room: PublicRoomInfo; onJoin: () => void; onWatch: () => void }) {
  const host = r.players[0]?.name ?? "Spieler", full = r.playerCount >= MAX_ROOM_PLAYERS, live = r.phase !== "lobby", watch = r.watchers !== undefined;
  const joinButton = (main: boolean) => <button key="join" type="button" disabled={full} aria-label={`Raum von ${host} beitreten`} onClick={onJoin} className={main ? `${GO} min-h-12! flex-1 text-base!` : `${SEC} flex-1`}>{full ? "Voll" : "Beitreten"}</button>;
  const watchButton = (main: boolean) => watch && <button key="watch" type="button" aria-label={`Raum von ${host} zuschauen`} onClick={onWatch} className={main ? `${GO} min-h-12! flex-1 text-base!` : `${SEC} flex-1`}><Eye className="size-4.5" /> Zuschauen</button>;
  // Läuft eine Runde (oder ist alles voll), ist Zuschauen das Naheliegende
  const watchFirst = watch && (live || full);
  return (
    <li className={`${CARD} flex flex-col gap-4 p-4`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg leading-tight font-extrabold">Raum von {host}</h3>
          <p className={`text-[13px] ${SOFT}`}>{live ? "Runde läuft, ab der nächsten spielst du mit" : full ? "Alle Plätze sind belegt" : "Wartet auf Mitspieler"}{!!r.watchers && `, ${r.watchers === 1 ? "1 schaut" : `${r.watchers} schauen`} zu`}</p>
        </div>
        <button type="button" onClick={() => invite(r.code)} aria-label={`In den Raum von ${host} einladen`} title="Einladen" className={ROUND}><Send className="size-4.5" /></button>
      </div>
      <div role="img" aria-label={`${r.playerCount} von ${MAX_ROOM_PLAYERS} Plätzen belegt`} className="grid grid-cols-8 gap-1.5">
        {Array.from({ length: MAX_ROOM_PLAYERS }, (_, i) => {
          const p = r.players[i];
          return <span key={i} className="grid place-items-center">{p ? <Face src={p.image} name={p.name} size={34} className="border-2 border-white" /> : i < r.playerCount ? <span className="size-8.5 rounded-full border-2 border-white bg-[#5b43b5]" /> : <span className="size-8.5 rounded-full border-2 border-dashed border-white/35 bg-black/20" />}</span>;
        })}
      </div>
      <div className="mt-auto flex gap-2.5">{watchFirst ? [watchButton(true), joinButton(false)] : [joinButton(true), watchButton(false)]}</div>
    </li>
  );
}

export default function VersusHome({ rooms, canWatch, code, onCode, onQuick, onCreate, onJoin, onWatch, onStreamLink, onSettings }: {
  rooms: PublicRoomInfo[]; canWatch: boolean; code: string; onCode: (c: string) => void;
  onQuick: () => void; onCreate: (isPublic: boolean) => void; onJoin: (code: string) => void; onWatch: (code: string) => void; onStreamLink: () => void; onSettings: () => void;
}) {
  // Der große Knopf führt genau in den Raum, den er nennt: den vollsten, in dem noch Platz ist
  const next = rooms.find((r) => r.phase === "lobby" && r.playerCount < MAX_ROOM_PLAYERS), others = next ? next.playerCount - 1 : 0;
  return (
    <Stage>
      <StageHeader title="Versus" sub={`Live gegen bis zu ${MAX_ROOM_PLAYERS - 1} andere. Wer zuletzt übrig ist, gewinnt.`} back="/games/blocks" backLabel="OMA Blocks" onSettings={onSettings} />
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className={`${CARD} flex flex-col items-center justify-center gap-4 px-4 py-6 text-center sm:px-8`}>
          {next ? <span className="flex -space-x-3">{next.players.map((p, i) => <Face key={i} src={p.image} name={p.name} size={56} className="border-2 border-white" />)}</span> : <Stones pieces={["L", "T", "J"]} className="h-10 w-auto" />}
          <div>
            <h2 className="text-2xl font-extrabold text-balance">{next ? others === 0 ? `${next.players[0]?.name ?? "Jemand"} wartet auf dich` : `${next.players[0]?.name ?? "Jemand"} und ${others === 1 ? "1 weitere Person warten" : `${others} weitere warten`} auf dich` : rooms.length ? "Eröffne einen neuen Raum" : "Gerade ist niemand da"}</h2>
            <p className={`mt-1 text-sm text-balance ${SOFT}`}>{next ? "Es geht los, sobald alle bereit sind." : "Alle sehen deinen Raum hier, und du kannst Leute einladen."}</p>
          </div>
          <div className="w-full max-w-sm space-y-2.5">
            <button type="button" data-pad-default onClick={next ? () => onJoin(next.code) : onQuick} className={`${GO} w-full`}><Play className="size-5" /> {next ? "Mitspielen" : "Raum eröffnen"}</button>
            {!next && <Link href="/games/blocks/solo?los=1" className={`${SEC} w-full`}>Solo spielen, bis jemand kommt</Link>}
          </div>
        </section>
        <section className={`${CARD} flex flex-col justify-center gap-5 p-4 sm:p-6`}>
          <div>
            <h2 className="text-lg font-extrabold">Unter Freunden</h2>
            <p className={`mt-0.5 mb-3 text-sm ${SOFT}`}>In einen privaten Raum kommt man nur mit Link oder Code.</p>
            <button type="button" onClick={() => onCreate(false)} className={`${SEC} w-full`}><Plus className="size-4.5" /> Privaten Raum eröffnen</button>
          </div>
          <CodeForm code={code} onCode={onCode} canWatch={canWatch} onJoin={() => onJoin(code)} onWatch={() => onWatch(code)} />
        </section>
      </div>
      {rooms.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-extrabold">Offene Räume</h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rooms.map((r) => <RoomCard key={r.code} room={r} onJoin={() => onJoin(r.code)} onWatch={() => onWatch(r.code)} />)}</ul>
        </section>
      )}
      {canWatch && (
        <details className="group mt-4">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-sm font-bold"><Monitor className="size-4.5" /> Für deinen Stream <ChevronDown className="size-4 transition group-open:rotate-180" /></summary>
          <div className="flex flex-wrap items-center gap-3"><p className={`min-w-0 flex-1 basis-64 text-sm ${SOFT}`}>Füge den Link in OBS als Browser-Quelle ein. Sie zeigt alle Felder in dem Raum, in dem du gerade bist. Gib den Link nicht weiter.</p><button type="button" onClick={onStreamLink} className={SEC}>Link kopieren</button></div>
        </details>
      )}
    </Stage>
  );
}
