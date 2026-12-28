// ============================================
// OMA Blocks — Versus-Protokoll (WebSocket, JSON)
// ============================================
// Gemeinsame Nachrichtentypen von Browser und Multiplayer-Server (src/blocks-server). Rein, ohne
// Abhängigkeiten. Der Server entscheidet über Raum-Zustand, Seed, Ziel und Lücke der Garbage sowie
// über K.o.-Reihenfolge und Sieger; die Clients simulieren ihr eigenes Feld.

import type { SpinKind } from "./engine";
import type { TournamentStage } from "./mp-token";

/** Pfad, unter dem der Versus-WebSocket erreichbar ist (wss://<host>/blocks). */
export const BLOCKS_WS_PATH = "/blocks";
export const MAX_ROOM_PLAYERS = 8;
/** So viele dürfen je Raum zuschauen (OBS-Quellen zählen extra, siehe MAX_ROOM_STREAMS). */
export const MAX_ROOM_WATCHERS = 20;
export const MAX_ROOM_STREAMS = 10;
export const COUNTDOWN_MS = 3000;
export const ROOM_CODE_LENGTH = 5;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type RoomPhase = "lobby" | "countdown" | "playing" | "results";

export interface RoomPlayer {
  id: string;
  name: string;
  image: string | null;
  host: boolean;
  /** Spielt in der laufenden Runde mit (false = kam während der Runde dazu, schaut zu). */
  inRound: boolean;
  alive: boolean;
  /** Platz in der laufenden/letzten Runde (1 = Sieger), null solange noch im Spiel. */
  place: number | null;
  wins: number;
  /** „Bereit“ bzw. „Nochmal“ gedrückt. Fehlt bei einem Server, der das noch nicht kennt. */
  ready?: boolean;
}

/** Turnier-Raum (Live-Turnier eines Events): Runden laufen automatisch, kein Host. */
export interface TournamentRoomInfo {
  eventId: string;
  stage: TournamentStage;
  group: number;
  /** Runden dieser Phase insgesamt */
  rounds: number;
  /** Spieler-IDs, die in diesen Raum gehören */
  roster: string[];
  /** Alle Runden gespielt */
  done: boolean;
  /** Wann die nächste Runde automatisch startet (Unix-ms), null = wartet auf Spieler */
  startsAt: number | null;
}

export interface RoomState {
  code: string;
  isPublic: boolean;
  phase: RoomPhase;
  players: RoomPlayer[];
  round: number;
  tour?: TournamentRoomInfo;
  /** Wer zuschaut. Fehlt bei einem Server ohne Beobachtermodus. */
  watchers?: { id: string; name: string; image: string | null }[];
}

/** Spielfeld eines Spielers, wie es die anderen sehen: Feld, wartende Reihen, Level, Linien, geschickte Reihen */
export interface BoardView { b: string; g: number; lv?: number; n?: number; s?: number }

/** Öffentlicher Raum in der Raumliste (für Spieler, die noch in keinem Raum sind). */
export interface PublicRoomInfo {
  code: string;
  phase: RoomPhase;
  /** Bis zu 4 Spieler (Host zuerst) für die Vorschau. */
  players: { name: string; image: string | null }[];
  playerCount: number;
  /** Zuschauer. Fehlt bei einem Server ohne Beobachtermodus. */
  watchers?: number;
}

export interface ClearReport {
  lines: number;
  spin: SpinKind;
  combo: number;
  b2b: boolean;
  perfectClear: boolean;
}

// ── Client → Server ──
export type ClientMessage =
  | { t: "hello"; token: string }
  /** Nur zuschauen (Games-Hub): bekommt die Raumliste, zählt nicht als Spieler-Verbindung und ersetzt
   *  deshalb keine offene Versus-Verbindung desselben Nutzers in einem anderen Tab. */
  | { t: "observe"; token: string }
  | { t: "quick" }
  | { t: "create"; isPublic?: boolean }
  | { t: "join"; code: string }
  /** Turnier-Raum betreten (Ticket von /api/blocks/tournaments/[eventId]/ticket). */
  | { t: "tjoin"; ticket: string }
  /** Einem Raum zuschauen, ohne mitzuspielen. */
  | { t: "watch"; code: string }
  /** Einem Turnier-Raum zuschauen. Gibt es ihn noch nicht, geht es los, sobald der erste Spieler da ist. */
  | { t: "twatch"; ticket: string }
  /** Im selben Raum wechseln: vom Zuschauen zum Mitspielen und zurück. */
  | { t: "play" }
  | { t: "spectate" }
  /** Stream-Ansicht (OBS, ohne Anmeldung): zeigt immer den Raum, in dem der Nutzer gerade ist. */
  | { t: "follow"; token: string }
  | { t: "leave" }
  | { t: "start" }
  /** Bereit für die nächste Runde. Sind alle im Raum bereit (mindestens zwei), startet sie von selbst. */
  | { t: "ready"; ready: boolean }
  /** Eigenes sichtbares Feld (200 Zeichen, siehe encodeVisibleBoard) + wartende Garbage + Zahlen für Zuschauer. */
  | ({ t: "board" } & BoardView)
  /** Nach Verrechnung verbleibender Angriff (sent) für einen Clear. */
  | { t: "attack"; sent: number; clear: ClearReport }
  | { t: "dead" }
  | { t: "ping" };

// ── Server → Client ──
export type ServerMessage =
  /** watch: Der Server kann den Beobachtermodus. */
  | { t: "welcome"; userId: string; watch?: boolean }
  /** Stand der laufenden Runde für alle, die mittendrin dazukommen. startsInMs < 0 = läuft schon so lange. */
  | { t: "sync"; round: number; startsInMs: number; players: string[]; boards: Record<string, BoardView>; kos: Record<string, number> }
  | { t: "room"; room: RoomState }
  | { t: "left" }
  /** Offene öffentliche Räume — geht an alle Verbundenen ohne Raum, bei jeder Änderung. online = gerade
   *  mit dem Versus-Server verbundene Spieler (ohne Zuschauer). */
  | { t: "rooms"; rooms: PublicRoomInfo[]; online?: number }
  | { t: "start"; seed: number; round: number; countdownMs: number; players: string[] }
  | ({ t: "board"; id: string } & BoardView)
  | { t: "garbage"; lines: number; hole: number; from: string }
  | { t: "ko"; id: string; place: number; by: string | null }
  | { t: "end"; round: number; placements: { id: string; place: number }[]; winnerId: string | null }
  | { t: "error"; message: string }
  | { t: "pong" };

export function isRoomCode(s: unknown): s is string {
  if (typeof s !== "string" || s.length !== ROOM_CODE_LENGTH) return false;
  for (const ch of s) if (!ROOM_CODE_ALPHABET.includes(ch)) return false;
  return true;
}
