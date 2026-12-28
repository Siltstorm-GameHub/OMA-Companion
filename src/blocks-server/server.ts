// ============================================
// OMA Blocks — Multiplayer-Server (WebSocket)
// ============================================
// Vercel kann keine offenen WebSocket-Verbindungen halten — der Server hängt sich deshalb an einen
// dauerhaft laufenden Node-Prozess: im Normalfall an den HTTP-Server des Discord-Bots auf Render
// (src/bot/index.ts, Pfad /blocks), alternativ eigenständig über `npm run blocks:start`
// (src/blocks-server/index.ts). Siehe docs/oma-blocks.md. Kein eigener Datenbankzugriff:
//  - Anmeldung über ein von der App signiertes Token (/api/blocks/mp-token, BLOCKS_MP_SECRET),
//  - Rundenergebnisse gehen signiert an APP_URL/api/blocks/match-result.
//
// Der Server führt Räume (bis 8 Spieler), vergibt pro Runde einen gemeinsamen Seed (alle bekommen
// dieselbe Teile-Reihenfolge), leitet Feld-Vorschauen weiter, prüft gemeldete Angriffe gegen die
// Angriffstabelle, wählt Ziel und Lücke der Garbage und bestimmt K.o.-Reihenfolge und Sieger.
//
// Umgebungsvariablen: BLOCKS_MP_SECRET, APP_URL, ALLOWED_ORIGINS (optional, kommagetrennt).

import type http from "node:http";
import { randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { attackFor, isValidBoardString, MAX_ATTACK_PER_CLEAR, WIDTH } from "../lib/blocks/engine";
import {
  BLOCKS_WS_PATH, COUNTDOWN_MS, MAX_ROOM_PLAYERS, MAX_ROOM_STREAMS, MAX_ROOM_WATCHERS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, isRoomCode,
  type BoardView, type ClientMessage, type PublicRoomInfo, type RoomPhase, type RoomState, type ServerMessage,
} from "../lib/blocks/protocol";
import { hmac, verifyFollowToken, verifyMpToken, verifyTicket, SIGNATURE_HEADER, type MatchResultPayload, type TournamentStage } from "../lib/blocks/mp-token";

const SECRET = process.env.BLOCKS_MP_SECRET ?? "";
const APP_URL = (process.env.APP_URL ?? "").replace(/\/$/, "");
/** Erlaubte Browser-Origins (ohne abschließenden Schrägstrich, Groß-/Kleinschreibung egal). Leer = alle. */
const normalizeOrigin = (o: string) => o.trim().replace(/\/+$/, "").toLowerCase();
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? "").split(",").map(normalizeOrigin).filter(Boolean);


const HELLO_TIMEOUT_MS = 10_000;
const HEARTBEAT_MS = 30_000;
const RESULTS_MS = 5_000;
const MAX_MESSAGE_BYTES = 4096;
const MAX_MSGS_PER_SECOND = 60;
const MAX_ATTACK_PER_SECOND = 40;
/** Turnier-Räume: Start, sobald alle da sind — sonst spätestens so lange nach dem zweiten Spieler. */
const TOUR_ALL_PRESENT_DELAY_MS = 5_000;
const TOUR_WAIT_MS = 90_000;
/** Raumliste wird gebündelt verschickt (viele Änderungen kurz hintereinander = eine Nachricht). */
const ROOM_LIST_DEBOUNCE_MS = 300;

interface Client {
  ws: WebSocket;
  userId: string | null;
  name: string;
  image: string | null;
  room: Room | null;
  msgWindowStart: number;
  msgCount: number;
  attackWindowStart: number;
  attackCount: number;
  /** Nur Zuschauer der Raumliste (Games-Hub), kein Spieler — siehe "observe". */
  observer: boolean;
  /** Raum, dem gerade zugeschaut wird (dann ist room null) */
  watching: Room | null;
  /** Schaut nicht einem festen Raum zu, sondern einer Turnier-Gruppe bzw. (OBS) dem Raum eines Spielers */
  wants: { tour: string } | { follow: string } | null;
}

interface Member {
  client: Client;
  host: boolean;
  inRound: boolean;
  alive: boolean;
  place: number | null;
  wins: number;
  lastAttacker: string | null;
  ready: boolean;
  /** Letztes Feld der laufenden Runde, für alle, die mittendrin dazukommen */
  board: BoardView | null;
}

/** Live-Turnier (Event): Raum je Gruppe bzw. Finale, Runden starten automatisch, kein Host-Start. */
interface TourInfo {
  key: string;
  ev: string;
  st: TournamentStage;
  g: number;
  /** Runden insgesamt (room.round zählt die gespielten) */
  n: number;
  roster: Set<string>;
  /** Zeitpunkt, ab dem mindestens zwei Spieler da waren */
  readySince: number | null;
  startsAt: number | null;
  startTimer: ReturnType<typeof setTimeout> | null;
}

interface Room {
  code: string;
  isPublic: boolean;
  phase: RoomPhase;
  round: number;
  members: Map<string, Member>;
  roundStartedAt: Date | null;
  timer: ReturnType<typeof setTimeout> | null;
  tour: TourInfo | null;
  watchers: Set<Client>;
}

const rooms = new Map<string, Room>();
/** Turnier-Schlüssel (Event:Phase:Gruppe) → Raum */
const tourRooms = new Map<string, Room>();
/** userId → aktive Verbindung (eine Verbindung je Nutzer; eine neue ersetzt die alte). */
const clientsByUser = new Map<string, Client>();
/** Zuschauer der Raumliste (Games-Hub) — beliebig viele je Nutzer, ohne Raum und ohne Spielrechte. */
const observers = new Set<Client>();
/** Zuschauer, deren Raum wechseln kann oder erst noch entsteht (Client.wants) */
const seekers = new Set<Client>();

// ── Hilfen ──

function send(c: Client, msg: ServerMessage): void {
  if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
}

function broadcast(room: Room, msg: ServerMessage, exceptUserId?: string): void {
  const data = JSON.stringify(msg);
  for (const [uid, m] of room.members) {
    if (uid === exceptUserId) continue;
    if (m.client.ws.readyState === WebSocket.OPEN) m.client.ws.send(data);
  }
  for (const c of room.watchers) if (c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
}

/** Zuschauer mit Namen (ohne OBS-Quellen) */
function named(room: Room): Client[] {
  return [...room.watchers].filter((c) => c.userId);
}

function roomState(room: Room): RoomState {
  const t = room.tour;
  return {
    code: room.code,
    isPublic: room.isPublic,
    phase: room.phase,
    round: room.round,
    ...(t && {
      tour: {
        eventId: t.ev,
        stage: t.st,
        group: t.g,
        rounds: t.n,
        roster: [...t.roster],
        done: room.round >= t.n && room.phase === "lobby",
        startsAt: t.startsAt,
      },
    }),
    watchers: named(room).map((c) => ({ id: c.userId!, name: c.name, image: c.image })),
    players: [...room.members.entries()].map(([id, m]) => ({
      id,
      name: m.client.name,
      image: m.client.image,
      host: m.host,
      inRound: m.inRound,
      alive: m.alive,
      place: m.place,
      wins: m.wins,
      ready: m.ready,
    })),
  };
}

function pushRoom(room: Room): void {
  broadcast(room, { t: "room", room: roomState(room) });
  scheduleRoomList();
}

// ── Raumliste (öffentliche Räume, z.B. über „Schnelles Spiel“ eröffnet) ──

function publicRooms(): PublicRoomInfo[] {
  return [...rooms.values()]
    .filter((r) => r.isPublic && r.members.size > 0)
    .map((r) => {
      const members = [...r.members.values()].sort((a, b) => Number(b.host) - Number(a.host));
      return {
        code: r.code,
        phase: r.phase,
        playerCount: r.members.size,
        watchers: named(r).length,
        players: members.slice(0, 4).map((m) => ({ name: m.client.name, image: m.client.image })),
      };
    })
    // offene Lobbys zuerst, dann nach Spielerzahl
    .sort((a, b) => Number(b.phase === "lobby") - Number(a.phase === "lobby") || b.playerCount - a.playerCount)
    .slice(0, 20);
}

function roomList(): ServerMessage {
  return { t: "rooms", rooms: publicRooms(), online: clientsByUser.size };
}

let roomListTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRoomList(): void {
  if (roomListTimer) return;
  roomListTimer = setTimeout(() => {
    roomListTimer = null;
    const data = JSON.stringify(roomList());
    for (const c of [...clientsByUser.values(), ...observers]) {
      if (!c.room && !c.watching && c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
    }
  }, ROOM_LIST_DEBOUNCE_MS);
}

function newCode(): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
}

function createRoom(isPublic: boolean): Room {
  const room: Room = {
    code: newCode(), isPublic, phase: "lobby", round: 0, members: new Map(), roundStartedAt: null, timer: null, tour: null, watchers: new Set(),
  };
  rooms.set(room.code, room);
  return room;
}

function joinRoom(c: Client, room: Room): void {
  if (!c.userId) return;
  if (c.room === room) return pushRoom(room);
  if (room.members.size >= MAX_ROOM_PLAYERS) {
    if (c.watching === room || room.tour) return send(c, { t: "error", message: "Der Raum ist voll." });
    leaveRoom(c);
    if (watchRoom(c, room)) send(c, { t: "error", message: "Der Raum ist voll. Du schaust erst mal zu." });
    return;
  }
  leaveRoom(c, c.watching === room);
  room.members.set(c.userId, {
    client: c, host: room.members.size === 0, inRound: false, alive: false, place: null, wins: 0, lastAttacker: null, ready: false, board: null,
  });
  c.room = room;
  pushRoom(room);
  if (room.phase !== "lobby") sendSync(c, room);
  matchSeekers();
}

// ── Zuschauen ──

/** Laufende Runde nachliefern: Felder, wer schon raus ist, wie lange sie läuft */
function sendSync(c: Client, room: Room): void {
  if (!room.roundStartedAt || room.phase === "results") return;
  const inRound = [...room.members.entries()].filter(([, m]) => m.inRound);
  send(c, {
    t: "sync",
    round: room.round,
    startsInMs: room.roundStartedAt.getTime() - Date.now(),
    players: inRound.map(([id]) => id),
    boards: Object.fromEntries(inRound.flatMap(([id, m]) => (m.board ? [[id, m.board]] : []))),
    kos: Object.fromEntries(inRound.flatMap(([id, m]) => (m.place != null ? [[id, m.place]] : []))),
  });
}

function watchRoom(c: Client, room: Room): boolean {
  if (c.watching === room) return true;
  const stream = !c.userId, same = [...room.watchers].filter((w) => !w.userId === stream).length;
  if (same >= (stream ? MAX_ROOM_STREAMS : MAX_ROOM_WATCHERS)) {
    send(c, { t: "error", message: "Hier schauen schon zu viele zu." });
    return false;
  }
  c.watching = room;
  room.watchers.add(c);
  pushRoom(room);
  sendSync(c, room);
  return true;
}

function unwatch(c: Client, staying = false): void {
  const room = c.watching;
  if (!room) return;
  c.watching = null;
  room.watchers.delete(c);
  if (staying) return;
  send(c, { t: "left" });
  if (rooms.get(room.code) === room && c.userId) pushRoom(room);
}

function stopSeeking(c: Client): void {
  c.wants = null;
  seekers.delete(c);
}

function wantedRoom(c: Client): Room | null {
  if (!c.wants) return null;
  if ("tour" in c.wants) return tourRooms.get(c.wants.tour) ?? null;
  const target = clientsByUser.get(c.wants.follow);
  return target?.room ?? target?.watching ?? null;
}

/** Turnier-Zuschauer und OBS-Quellen in den Raum bringen, den sie sehen wollen. Nach jedem Raumwechsel aufrufen. */
function matchSeekers(): void {
  // Zwei Durchgänge: Eine OBS-Quelle kann jemandem folgen, der selbst erst im ersten Durchgang einen Raum findet
  for (let i = 0; i < 2; i++) {
    for (const c of [...seekers]) {
      const room = wantedRoom(c);
      if (room === c.watching) continue;
      unwatch(c);
      if (room) watchRoom(c, room);
    }
  }
}

/** staying: wechselt nur zwischen Mitspielen und Zuschauen im selben Raum, der Client soll ihn nicht verlassen */
function leaveRoom(c: Client, staying = false): void {
  stopSeeking(c);
  if (c.watching) {
    unwatch(c, staying);
    if (!staying) matchSeekers();
    return;
  }
  const room = c.room;
  if (!room || !c.userId) return;
  const member = room.members.get(c.userId);
  c.room = null;
  if (!member) return;
  if ((room.phase === "playing" || room.phase === "countdown") && member.inRound && member.alive) {
    knockOut(room, c.userId);
  }
  room.members.delete(c.userId);
  if (!staying) send(c, { t: "left" });
  if (room.members.size === 0) {
    if (room.timer) clearTimeout(room.timer);
    if (room.tour) {
      if (room.tour.startTimer) clearTimeout(room.tour.startTimer);
      tourRooms.delete(room.tour.key);
    }
    rooms.delete(room.code);
    for (const w of [...room.watchers]) {
      unwatch(w);
      if (!w.wants) send(w, { t: "error", message: "Alle Spieler sind gegangen, der Raum ist zu." });
    }
    matchSeekers();
    scheduleRoomList();
    return;
  }
  if (member.host) {
    const next = room.members.values().next().value;
    if (next) next.host = true;
  }
  checkRoundEnd(room);
  scheduleTourStart(room);
  pushRoom(room);
  startIfAllReady(room);
  if (!staying) matchSeekers();
}

// ── Turnier-Räume ──

function tourKey(ev: string, st: TournamentStage, g: number): string {
  return `${ev}:${st}:${g}`;
}

/** Plant den automatischen Rundenstart eines Turnier-Raums neu (nach Beitritt, Verlassen, Rundenende). */
function scheduleTourStart(room: Room): void {
  const t = room.tour;
  if (!t) return;
  if (t.startTimer) clearTimeout(t.startTimer);
  t.startTimer = null;
  t.startsAt = null;
  if (room.phase !== "lobby" || room.round >= t.n) return;
  const present = [...room.members.keys()].filter((id) => t.roster.has(id)).length;
  if (present < 2) {
    t.readySince = null;
    return;
  }
  const now = Date.now();
  t.readySince ??= now;
  const at = present >= t.roster.size ? now + TOUR_ALL_PRESENT_DELAY_MS : Math.max(now + TOUR_ALL_PRESENT_DELAY_MS, t.readySince + TOUR_WAIT_MS);
  t.startsAt = at;
  t.startTimer = setTimeout(() => {
    t.startTimer = null;
    t.startsAt = null;
    if (room.phase === "lobby" && room.round < t.n && rooms.get(room.code) === room) startRound(room);
  }, at - now);
}

function joinTournament(c: Client, ticket: unknown): void {
  if (!c.userId) return;
  const tk = verifyTicket(SECRET, ticket);
  if (!tk || tk.uid !== c.userId || !tk.roster.includes(c.userId)) {
    return send(c, { t: "error", message: "Turnier-Ticket ungültig — bitte Seite neu laden." });
  }
  const key = tourKey(tk.ev, tk.st, tk.g);
  let room = tourRooms.get(key);
  if (!room) {
    room = createRoom(false);
    room.round = tk.done;
    room.tour = {
      key, ev: tk.ev, st: tk.st, g: tk.g, n: tk.n, roster: new Set(tk.roster), readySince: null, startsAt: null, startTimer: null,
    };
    tourRooms.set(key, room);
  } else if (room.phase === "lobby" && tk.done > room.round) {
    // Die App hat schon mehr Runden gewertet (z.B. nach einem Server-Neustart) — dort weitermachen.
    room.round = tk.done;
  }
  joinRoom(c, room);
  scheduleTourStart(room);
  pushRoom(room);
}

/** Turnier-Raum zuschauen: Das Ticket sagt nur, welche Gruppe. Den Raum eröffnen weiterhin nur ihre Spieler. */
function watchTournament(c: Client, ticket: unknown): void {
  const tk = verifyTicket(SECRET, ticket);
  if (!tk || tk.uid !== c.userId) return send(c, { t: "error", message: "Turnier-Ticket ungültig — bitte Seite neu laden." });
  leaveRoom(c);
  c.wants = { tour: tourKey(tk.ev, tk.st, tk.g) };
  seekers.add(c);
  matchSeekers();
}

// ── Runden ──

function startRound(room: Room): void {
  const players = [...room.members.keys()].filter((id) => !room.tour || room.tour.roster.has(id));
  if (players.length < 2) return;
  if (room.tour?.startTimer) clearTimeout(room.tour.startTimer);
  if (room.tour) room.tour.startsAt = null;
  room.round++;
  room.phase = "countdown";
  room.roundStartedAt = new Date(Date.now() + COUNTDOWN_MS);
  for (const [uid, m] of room.members) {
    const plays = players.includes(uid);
    m.inRound = plays;
    m.alive = plays;
    m.place = null;
    m.lastAttacker = null;
    m.ready = false;
    m.board = null;
  }
  const seed = randomInt(1, 2 ** 31 - 1);
  const start = { t: "start", round: room.round, countdownMs: COUNTDOWN_MS, players } as const;
  // Zuschauer bekommen den Seed nicht: Damit ließe sich vorhersagen, welche Steine kommen.
  for (const m of room.members.values()) send(m.client, { ...start, seed });
  for (const c of room.watchers) send(c, { ...start, seed: 0 });
  pushRoom(room);
  room.timer = setTimeout(() => {
    room.timer = null;
    if (room.phase !== "countdown") return;
    room.phase = "playing";
    pushRoom(room);
  }, COUNTDOWN_MS);
}

/** Freie Räume: Sobald alle „Bereit“ gedrückt haben, geht es ohne den Host los. */
function startIfAllReady(room: Room): void {
  if (room.tour || room.phase !== "lobby" || room.members.size < 2) return;
  if ([...room.members.values()].every((m) => m.ready)) startRound(room);
}

function aliveMembers(room: Room): [string, Member][] {
  return [...room.members.entries()].filter(([, m]) => m.inRound && m.alive);
}

function knockOut(room: Room, userId: string): void {
  const m = room.members.get(userId);
  if (!m || !m.inRound || !m.alive) return;
  m.alive = false;
  m.place = aliveMembers(room).length + 1;
  rememberPlacement(room, userId, m.place);
  broadcast(room, { t: "ko", id: userId, place: m.place, by: m.lastAttacker });
}

/** Sieger-Platz kann auch an Spieler gehen, die die Runde schon verlassen haben — deshalb merken wir
 *  die Platzierungen beim K.o. zusätzlich hier (Member wird beim Verlassen gelöscht). */
const roundPlacements = new WeakMap<Room, Map<string, number>>();

function checkRoundEnd(room: Room): void {
  if (room.phase !== "playing" && room.phase !== "countdown") return;
  const alive = aliveMembers(room);
  if (alive.length > 1) return;
  if (alive.length === 1) {
    const [, winner] = alive[0];
    winner.alive = false;
    winner.place = 1;
    winner.wins++;
  }
  if (room.timer) clearTimeout(room.timer);
  room.phase = "results";
  const placements = collectPlacements(room);
  broadcast(room, {
    t: "end",
    round: room.round,
    placements: placements.map((p) => ({ id: p.userId, place: p.place })),
    winnerId: placements.find((p) => p.place === 1)?.userId ?? null,
  });
  pushRoom(room);
  void reportResult(room, placements);
  roundPlacements.delete(room);
  room.timer = setTimeout(() => {
    room.timer = null;
    room.phase = "lobby";
    for (const m of room.members.values()) {
      m.inRound = false;
      m.alive = false;
    }
    scheduleTourStart(room);
    pushRoom(room);
    startIfAllReady(room);
  }, RESULTS_MS);
}

function rememberPlacement(room: Room, userId: string, place: number): void {
  let map = roundPlacements.get(room);
  if (!map) roundPlacements.set(room, (map = new Map()));
  map.set(userId, place);
}

function collectPlacements(room: Room): { userId: string; place: number }[] {
  const map = new Map(roundPlacements.get(room) ?? []);
  for (const [uid, m] of room.members) if (m.inRound && m.place != null) map.set(uid, m.place);
  return [...map.entries()].map(([userId, place]) => ({ userId, place })).sort((a, b) => a.place - b.place);
}

async function reportResult(room: Room, placements: { userId: string; place: number }[]): Promise<void> {
  if (!APP_URL || placements.length < 2 || !room.roundStartedAt) return;
  const payload: MatchResultPayload = {
    roomCode: room.code,
    round: room.round,
    startedAt: room.roundStartedAt.toISOString(),
    endedAt: new Date().toISOString(),
    placements,
    ...(room.tour && { tournament: { ev: room.tour.ev, st: room.tour.st, g: room.tour.g } }),
  };
  const body = JSON.stringify(payload);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${APP_URL}/api/blocks/match-result`, {
        method: "POST",
        headers: { "Content-Type": "application/json", [SIGNATURE_HEADER]: hmac(SECRET, body) },
        body,
      });
      if (res.ok) return;
      console.warn(`⚠ Ergebnis-Meldung ${res.status} (Versuch ${attempt})`);
      if (res.status < 500) return;
    } catch (err) {
      console.warn(`⚠ Ergebnis-Meldung fehlgeschlagen (Versuch ${attempt})`, err);
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

// ── Nachrichten ──

const count = (v: unknown, max: number) => Math.max(0, Math.min(max, Number(v) | 0));

function rateLimited(c: Client): boolean {
  const now = Date.now();
  if (now - c.msgWindowStart > 1000) {
    c.msgWindowStart = now;
    c.msgCount = 0;
  }
  return ++c.msgCount > MAX_MSGS_PER_SECOND;
}

function handle(c: Client, msg: ClientMessage): void {
  if (msg.t === "ping") return send(c, { t: "pong" });

  if (msg.t === "hello") {
    const p = verifyMpToken(SECRET, msg.token);
    if (!p) {
      console.warn("⚠ OMA Blocks Versus: ungültiges Token (abgelaufen oder BLOCKS_MP_SECRET passt nicht zur App)");
      send(c, { t: "error", message: "Anmeldung abgelaufen — bitte Seite neu laden." });
      c.ws.close(4001, "auth");
      return;
    }
    const previous = clientsByUser.get(p.uid);
    if (previous && previous !== c) {
      send(previous, { t: "error", message: "Du hast OMA Blocks in einem anderen Tab geöffnet." });
      leaveRoom(previous);
      previous.ws.close(4002, "replaced");
    }
    c.userId = p.uid;
    c.name = p.name;
    c.image = p.img;
    clientsByUser.set(p.uid, c);
    send(c, { t: "welcome", userId: p.uid, watch: true });
    scheduleRoomList(); // Spielerzahl für Zuschauer aktualisieren
    return send(c, roomList());
  }

  if (msg.t === "observe") {
    if (c.userId || c.observer) return;
    if (!verifyMpToken(SECRET, msg.token)) {
      c.ws.close(4001, "auth");
      return;
    }
    c.observer = true;
    observers.add(c);
    return send(c, roomList());
  }

  if (msg.t === "follow") {
    if (c.userId || c.observer) return;
    const uid = verifyFollowToken(SECRET, msg.token);
    if (!uid) {
      c.ws.close(4001, "auth");
      return;
    }
    c.observer = true;
    c.wants = { follow: uid };
    seekers.add(c);
    matchSeekers();
    return;
  }

  if (!c.userId) return;
  const room = c.room;
  const me = room?.members.get(c.userId);

  switch (msg.t) {
    case "quick": {
      const open = [...rooms.values()].find((r) => r.isPublic && r.phase === "lobby" && r.members.size < MAX_ROOM_PLAYERS);
      joinRoom(c, open ?? createRoom(true));
      return;
    }
    case "create":
      joinRoom(c, createRoom(!!msg.isPublic));
      return;
    case "join": {
      const code = typeof msg.code === "string" ? msg.code.toUpperCase() : "";
      const target = isRoomCode(code) ? rooms.get(code) : undefined;
      if (!target || target.tour) return send(c, { t: "error", message: "Raum nicht gefunden." });
      joinRoom(c, target);
      return;
    }
    case "watch": {
      const code = typeof msg.code === "string" ? msg.code.toUpperCase() : "";
      const target = isRoomCode(code) ? rooms.get(code) : undefined;
      if (!target || target.tour) return send(c, { t: "error", message: "Raum nicht gefunden." });
      if (c.watching === target) return;
      leaveRoom(c);
      if (rooms.get(code) === target) watchRoom(c, target);
      matchSeekers();
      return;
    }
    case "twatch":
      watchTournament(c, msg.ticket);
      return;
    case "play":
      if (c.watching && !c.watching.tour) joinRoom(c, c.watching);
      return;
    case "spectate":
      if (!room || !me || room.tour) return;
      if (room.members.size < 2) return send(c, { t: "error", message: "Du bist allein im Raum. Zuschauen geht, sobald jemand mitspielt." });
      if (me.inRound && me.alive) return;
      if (named(room).length >= MAX_ROOM_WATCHERS) return send(c, { t: "error", message: "Hier schauen schon zu viele zu." });
      leaveRoom(c, true);
      watchRoom(c, room);
      matchSeekers();
      return;
    case "tjoin":
      joinTournament(c, msg.ticket);
      return;
    case "leave":
      leaveRoom(c);
      return;
    case "start":
      if (!room || !me?.host || room.tour) return;
      if (room.phase !== "lobby") return;
      if (room.members.size < 2) return send(c, { t: "error", message: "Mindestens 2 Spieler nötig." });
      startRound(room);
      return;
    case "ready":
      if (!room || !me || room.tour || (room.phase !== "lobby" && room.phase !== "results")) return;
      me.ready = msg.ready === true;
      pushRoom(room);
      startIfAllReady(room);
      return;
    case "board":
      if (!room || !me?.inRound || room.phase !== "playing") return;
      if (!isValidBoardString(msg.b)) return;
      me.board = { b: msg.b, g: count(msg.g, 99), lv: count(msg.lv, 99), n: count(msg.n, 9999), s: count(msg.s, 9999) };
      broadcast(room, { t: "board", id: c.userId, ...me.board }, c.userId);
      return;
    case "attack": {
      if (!room || !me?.inRound || !me.alive || room.phase !== "playing") return;
      const cl = msg.clear;
      const sent = Number(msg.sent) | 0;
      if (!cl || typeof cl !== "object") return;
      const lines = Number(cl.lines) | 0;
      const combo = Number(cl.combo) | 0;
      if (lines < 1 || lines > 4 || combo < 0 || combo > 40) return;
      if (!["none", "mini", "full"].includes(cl.spin)) return;
      const max = attackFor({ lines, spin: cl.spin, combo, b2b: !!cl.b2b, perfectClear: !!cl.perfectClear });
      if (sent <= 0 || sent > max || sent > MAX_ATTACK_PER_CLEAR) return;
      const now = Date.now();
      if (now - c.attackWindowStart > 1000) {
        c.attackWindowStart = now;
        c.attackCount = 0;
      }
      c.attackCount += sent;
      if (c.attackCount > MAX_ATTACK_PER_SECOND) return;
      const targets = aliveMembers(room).filter(([uid]) => uid !== c.userId);
      if (targets.length === 0) return;
      const [, target] = targets[randomInt(targets.length)];
      target.lastAttacker = c.userId;
      send(target.client, { t: "garbage", lines: sent, hole: randomInt(WIDTH), from: c.userId });
      return;
    }
    case "dead":
      if (!room || !me?.inRound || !me.alive) return;
      if (room.phase !== "playing" && room.phase !== "countdown") return;
      knockOut(room, c.userId);
      checkRoundEnd(room);
      pushRoom(room);
      return;
  }
}

// ── Server ──

/** Aktuelle Auslastung (für Health-Checks). */
export function getBlocksStats(): { rooms: number; players: number } {
  return { rooms: rooms.size, players: clientsByUser.size };
}

/**
 * Hängt den Versus-WebSocket an einen bestehenden HTTP-Server (Pfad BLOCKS_WS_PATH). Ohne
 * BLOCKS_MP_SECRET passiert nichts (Rückgabe false) — so läuft der Bot auch ohne Versus-Konfiguration.
 */
export function attachBlocksServer(server: http.Server): boolean {
  if (!SECRET) {
    console.warn("⚠ OMA Blocks Versus: BLOCKS_MP_SECRET fehlt — Versus-Server nicht gestartet.");
    return false;
  }
  const wss = new WebSocketServer({
    server,
    path: BLOCKS_WS_PATH,
    maxPayload: MAX_MESSAGE_BYTES,
    verifyClient: ({ origin }: { origin: string }) => {
      if (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(normalizeOrigin(origin ?? ""))) return true;
      console.warn(`⚠ OMA Blocks Versus: Verbindung von ${origin} abgelehnt (nicht in ALLOWED_ORIGINS)`);
      return false;
    },
  });

  const alive = new WeakMap<WebSocket, boolean>();

  wss.on("connection", (ws) => {
    const c: Client = {
      ws, userId: null, name: "", image: null, room: null,
      msgWindowStart: Date.now(), msgCount: 0, attackWindowStart: Date.now(), attackCount: 0, observer: false, watching: null, wants: null,
    };
    alive.set(ws, true);
    ws.on("pong", () => alive.set(ws, true));

    const helloTimer = setTimeout(() => {
      if (!c.userId && !c.observer) ws.close(4001, "auth timeout");
    }, HELLO_TIMEOUT_MS);

    ws.on("message", (data) => {
      if (rateLimited(c)) return;
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object" || typeof msg.t !== "string") return;
      try {
        handle(c, msg);
      } catch (err) {
        console.error("Fehler bei Nachricht", msg.t, err);
      }
    });

    ws.on("close", () => {
      clearTimeout(helloTimer);
      leaveRoom(c);
      observers.delete(c);
      if (c.userId && clientsByUser.get(c.userId) === c) {
        clientsByUser.delete(c.userId);
        matchSeekers();
        scheduleRoomList(); // Spielerzahl für Zuschauer aktualisieren
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, HEARTBEAT_MS);
  wss.on("close", () => clearInterval(heartbeat));

  console.log(`🧱 OMA Blocks Versus-Server bereit (Pfad ${BLOCKS_WS_PATH})`);
  if (!APP_URL) console.warn("⚠ OMA Blocks Versus: APP_URL fehlt — Ergebnisse werden nicht gespeichert.");
  return true;
}
