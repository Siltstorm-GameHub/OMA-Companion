"use client";
// ============================================
// OMA Blocks — Versus (Echtzeit-Multiplayer über den WebSocket-Server im Bot auf Render)
// ============================================
// Anmeldung: Token von /api/blocks/mp-token holen → WebSocket öffnen → "hello". Danach Räume:
// Schnelles Spiel (öffentlicher Raum), privater Raum mit Code/Einladungslink. Alle Spieler einer
// Runde bekommen denselben Seed. Eigene Angriffe gehen an den Server, der Ziel und Lücke wählt.
// Turnier-Modus (tournamentEventId, Seite /games/blocks/turnier/[eventId]): Statt Räume zu wählen, holt der
// Client ein Ticket und betritt damit den Raum seiner Gruppe bzw. das Finale — Runden starten automatisch.

import { useBackGuard } from "@/lib/useBackGuard";
import OmaWordmark from "@/components/OmaWordmark";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { encodeVisibleBoard, type BlocksEngine, type EngineEvent } from "@/lib/blocks/engine";
import type { ClientMessage, PublicRoomInfo, RoomPlayer, RoomState, ServerMessage } from "@/lib/blocks/protocol";
import { MAX_ROOM_PLAYERS, ROOM_CODE_LENGTH } from "@/lib/blocks/protocol";
import BlocksPlayfield from "./BlocksPlayfield";
import { blocksAudio } from "./audio";
import BlocksSettingsModal from "./SettingsPanel";
import { SideStats } from "./SoloHud";
import { CARD, ROUND, TITLE } from "./ui";
import { invite, Lobby, Podium, type EndInfo } from "./VersusScreens";
import FullscreenShell, { requestBrowserFullscreen, useIsPhone } from "./FullscreenShell";
import { drawMiniBoard } from "./render";
import { useBlocksSettings } from "./settings";
import { useGamepadMenu } from "./gamepadMenu";
import type { BlocksRunner } from "./runner";
import { Button } from "@/components/ui";
import { ArrowLeft, Loader2, LogOut, Play, RefreshCw, Send, Settings, Skull, Users, Zap } from "@/components/icons";
import { toast } from "sonner";
import { groupLabel } from "@/lib/blocks/tournament-shared";
import TournamentStandings, { PHASE_LABEL, useTournamentState } from "./TournamentStandings";

type ConnStatus = "connecting" | "ready" | "closed" | "unavailable";

interface Game {
  seed: number;
  round: number;
  players: string[];
}

function clearTimers(list: ReturnType<typeof setTimeout>[]): void {
  list.forEach(clearTimeout);
  list.length = 0;
}

function Avatar({ src, name, size = 28 }: { src: string | null; name: string; size?: number }) {
  if (!src) {
    return (
      <span className="rounded-full bg-surface-3 flex items-center justify-center text-xs font-bold text-fg shrink-0" style={{ width: size, height: size }}>
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return <Image src={src} alt={name} width={size} height={size} className="rounded-full shrink-0" />;
}

function MiniBoard({
  board, garbage, dead, place, name, compact = false,
}: { board: string | null; garbage: number; dead: boolean; place: number | null; name: string; compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth * dpr;
    const h = c.clientHeight * dpr;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d");
    if (ctx) drawMiniBoard(ctx, board, garbage, dead);
  }, [board, garbage, dead]);
  return (
    <div className={compact ? "space-y-0.5" : "space-y-1"}>
      <div className="relative">
        <canvas ref={ref} className="block w-full aspect-[1/2]" />
        {dead && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/40">
            <Skull className={compact ? "w-3.5 h-3.5 text-red-400" : "w-5 h-5 text-red-400"} />
            {place && <span className={`${compact ? "text-[10px]" : "text-xs"} font-black text-fg`}>#{place}</span>}
          </div>
        )}
      </div>
      <p className={`${compact ? "text-[9px]" : "text-xs"} text-center text-fg/85 truncate font-semibold`}>{name}</p>
    </div>
  );
}

export default function BlocksVersusClient({
  initialRoomCode, tournamentEventId = null,
}: { initialRoomCode: string | null; tournamentEventId?: string | null }) {
  const [settings, saveSettings] = useBlocksSettings();
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [statusText, setStatusText] = useState<string | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomInfo[]>([]);
  const [game, setGame] = useState<Game | null>(null);
  const [running, setRunning] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [boards, setBoards] = useState<Record<string, { b: string; g: number }>>({});
  const [kos, setKos] = useState<Record<string, number>>({});
  const [end, setEnd] = useState<EndInfo | null>(null);
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? "");
  const [showSettings, setShowSettings] = useState(false);
  const [connectNonce, setConnectNonce] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const runnerRef = useRef<BlocksRunner | null>(null);
  const myIdRef = useRef<string | null>(null);
  const deadSentRef = useRef(false);
  const lastBoardRef = useRef("");
  /** Für das Siegerpodest: wer mitgespielt hat (auch wer schon weg ist), wann die Runde begann, wer wann raus war */
  const peopleRef = useRef(new Map<string, RoomPlayer>());
  const roundRef = useRef({ startedAt: 0, received: 0, out: new Map<string, number>() });
  const [sideStats, setSideStats] = useState({ level: 1, lines: 0, sent: 0 });
  const pendingJoinRef = useRef<string | null>(initialRoomCode);
  const tourMode = !!tournamentEventId;
  const [tourState, reloadTour] = useTournamentState(tournamentEventId, 5000);
  const [tourError, setTourError] = useState<string | null>(null);
  const [tourJoining, setTourJoining] = useState(false);
  /** Für welche Phase/Gruppe schon automatisch beigetreten wurde (nach dem Verlassen nicht erneut hineinziehen) */
  const autoJoinRef = useRef<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const countdownTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  const onMessage = useCallback((msg: ServerMessage) => {
    switch (msg.t) {
      case "welcome":
        myIdRef.current = msg.userId;
        setMyId(msg.userId);
        setStatus("ready");
        autoJoinRef.current = null;
        if (pendingJoinRef.current) {
          send({ t: "join", code: pendingJoinRef.current });
          pendingJoinRef.current = null;
        }
        break;
      case "room":
        for (const p of msg.room.players) peopleRef.current.set(p.id, p);
        setRoom(msg.room);
        break;
      case "rooms":
        setPublicRooms(msg.rooms);
        break;
      case "left":
        setRoom(null);
        setGame(null);
        setRunning(false);
        setEnd(null);
        break;
      case "start": {
        clearTimers(countdownTimers.current);
        deadSentRef.current = false;
        lastBoardRef.current = "";
        roundRef.current = { startedAt: Date.now() + msg.countdownMs, received: 0, out: new Map() };
        setSideStats({ level: 1, lines: 0, sent: 0 });
        setBoards({});
        setKos({});
        setEnd(null);
        setRunning(false);
        setGame({ seed: msg.seed, round: msg.round, players: msg.players });
        const steps = Math.ceil(msg.countdownMs / 1000);
        const iPlayThis = !!myIdRef.current && msg.players.includes(myIdRef.current);
        setCountdown(steps);
        if (iPlayThis) blocksAudio.count(steps);
        for (let i = 1; i <= steps; i++) {
          countdownTimers.current.push(
            setTimeout(() => {
              const left = steps - i;
              setCountdown(left > 0 ? left : null);
              if (iPlayThis) blocksAudio.count(left);
              if (left <= 0 && myIdRef.current && msg.players.includes(myIdRef.current)) setRunning(true);
            }, (msg.countdownMs / steps) * i),
          );
        }
        break;
      }
      case "board":
        setBoards((prev) => ({ ...prev, [msg.id]: { b: msg.b, g: msg.g } }));
        break;
      case "garbage":
        roundRef.current.received += msg.lines;
        runnerRef.current?.queueGarbage(msg.lines, msg.hole);
        break;
      case "ko":
        roundRef.current.out.set(msg.id, Date.now());
        setKos((prev) => ({ ...prev, [msg.id]: msg.place }));
        if (msg.id === myIdRef.current) {
          deadSentRef.current = true;
          setRunning(false);
        }
        break;
      case "end":
        clearTimers(countdownTimers.current);
        setCountdown(null);
        setRunning(false);
        {
          const { startedAt, received, out } = roundRef.current, seconds = (at: number) => Math.max(0, Math.round((at - startedAt) / 1000));
          const played = msg.placements.some((p) => p.id === myIdRef.current), stats = played ? runnerRef.current?.engine.stats : null;
          setEnd({
            round: msg.round,
            seconds: startedAt ? seconds(Date.now()) : 0,
            placed: msg.placements.map((p) => {
              const who = peopleRef.current.get(p.id), at = out.get(p.id);
              return { ...p, name: who?.name ?? "Spieler", image: who?.image ?? null, out: at ? seconds(at) : null };
            }),
            mine: stats ? { sent: stats.attackSent, received, quads: stats.quads } : null,
          });
        }
        if (msg.winnerId && msg.winnerId === myIdRef.current) blocksAudio.win();
        break;
      case "error":
        toast.error(msg.message);
        break;
    }
  }, [send]);

  // Verbindung aufbauen
  useEffect(() => {
    let cancelled = false;
    let ws: WebSocket | null = null;
    const timers = countdownTimers.current;
    (async () => {
      setStatus("connecting");
      setStatusText(null);
      try {
        const res = await fetch("/api/blocks/mp-token", { cache: "no-store" });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setStatus(res.status === 503 ? "unavailable" : "closed");
          setStatusText(data.error ?? "Verbindung fehlgeschlagen.");
          return;
        }
        ws = new WebSocket(data.url);
        wsRef.current = ws;
        let opened = false;
        let welcomed = false;
        let host = String(data.url);
        try {
          host = new URL(data.url).host;
        } catch {
          /* Rohwert anzeigen */
        }
        ws.onopen = () => {
          opened = true;
          ws?.send(JSON.stringify({ t: "hello", token: data.token } satisfies ClientMessage));
        };
        ws.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(String(ev.data)) as ServerMessage;
            if (parsed.t === "welcome") welcomed = true;
            onMessage(parsed);
          } catch {
            /* ungültige Nachricht ignorieren */
          }
        };
        ws.onclose = (ev) => {
          if (cancelled) return;
          setStatus("closed");
          // Möglichst genau sagen, woran es liegt — hilft beim Einrichten (siehe docs/oma-blocks.md).
          if (!opened) {
            setStatusText(`Versus-Server nicht erreichbar (${host}). Läuft der Bot, und ist dort BLOCKS_MP_SECRET gesetzt?`);
          } else if (ev.code === 4001 && !welcomed) {
            setStatusText("Anmeldung am Versus-Server abgelehnt — BLOCKS_MP_SECRET muss in Vercel und Render identisch sein.");
          } else if (ev.code === 4002) {
            setStatusText("OMA Blocks Versus ist in einem anderen Tab geöffnet.");
          } else {
            setStatusText(`Verbindung zum Versus-Server getrennt (Code ${ev.code}).`);
          }
          setRunning(false);
        };
      } catch {
        if (!cancelled) {
          setStatus("closed");
          setStatusText("Versus-Server nicht erreichbar.");
        }
      }
    })();
    return () => {
      cancelled = true;
      clearTimers(timers);
      ws?.close();
      if (wsRef.current === ws) wsRef.current = null;
    };
  }, [connectNonce, onMessage]);

  const onEvents = useCallback((events: EngineEvent[]) => {
    for (const ev of events) {
      if (ev.type === "clear" && ev.sent > 0) {
        send({ t: "attack", sent: ev.sent, clear: ev.info });
      } else if (ev.type === "gameover" && !deadSentRef.current) {
        deadSentRef.current = true;
        send({ t: "dead" });
      }
    }
  }, [send]);

  const onSync = useCallback((engine: BlocksEngine) => {
    const { level, lines, attackSent: sent } = engine.stats;
    setSideStats((o) => (o.level === level && o.lines === lines && o.sent === sent ? o : { level, lines, sent }));
    const b = encodeVisibleBoard(engine);
    const key = b + engine.pendingGarbageTotal;
    if (key === lastBoardRef.current) return;
    lastBoardRef.current = key;
    send({ t: "board", b, g: engine.pendingGarbageTotal });
  }, [send]);

  // ── Turnier: Ticket holen und Raum betreten ──
  const joinTournament = useCallback(async () => {
    if (!tournamentEventId) return;
    setTourJoining(true);
    try {
      const res = await fetch(`/api/blocks/tournaments/${tournamentEventId}/ticket`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTourError(data.error ?? "Kein Zugang zum Turnier-Raum.");
        return;
      }
      setTourError(null);
      send({ t: "tjoin", ticket: data.ticket });
    } catch {
      setTourError("Turnier-Raum gerade nicht erreichbar.");
    } finally {
      setTourJoining(false);
    }
  }, [tournamentEventId, send]);

  // Automatisch beitreten, sobald man spielen darf — auch nach der Vorrunde ins Finale wechseln.
  useEffect(() => {
    if (!tourMode || status !== "ready" || !tourState?.me.canPlay) return;
    if (room && !room.tour?.done) return;
    const key = `${tourState.phase}:${tourState.me.group ?? "f"}`;
    if (autoJoinRef.current === key) return;
    autoJoinRef.current = key;
    void joinTournament();
  }, [tourMode, status, tourState, room, joinTournament]);

  // Stand nach jeder Runde sofort neu laden
  useEffect(() => {
    if (tourMode && end) void reloadTour();
  }, [tourMode, end, reloadTour]);

  // Countdown bis zum automatischen Rundenstart
  const tourStartsAt = room?.tour?.startsAt ?? null;
  useEffect(() => {
    if (!tourStartsAt) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [tourStartsAt]);

  const me = room?.players.find((p) => p.id === myId) ?? null;
  const inGame = !!room && room.phase !== "lobby";
  const iPlay = !!game && !!myId && !!me?.inRound && game.players.includes(myId);
  /** Siegerpodest: im Turnier nur kurz, sonst bis man weitermacht oder in den Raum zurückgeht */
  const podium = !!end && !!room && (!room.tour || room.phase === "results");
  // Im Raum gehört der ganze Bildschirm dem Spiel. Nur der Turnier-Warteraum bleibt eine normale Seite (mit Tabelle).
  const fullscreen = status === "ready" && !!room && !!me && (!room.tour || inGame);
  const playing = inGame && iPlay && !podium;
  useBackGuard(fullscreen, () => {
    if (showSettings) setShowSettings(false);
    else if (playing || room?.tour) return "Nochmal zurück verlässt die laufende Runde.";
    else if (podium) setEnd(null);
    else send({ t: "leave" });
    return true;
  });
  const compact = useIsPhone();
  // Controller in Lobby, Raumwahl und Einstellungen — nicht, solange man selbst in der Runde spielt
  useGamepadMenu(settings.gamepad && (showSettings || !playing));
  const playerById = new Map((room?.players ?? []).map((p) => [p.id, p]));

  const onReady = (ready: boolean) => { requestBrowserFullscreen(); blocksAudio.unlock(); send({ t: "ready", ready }); };
  const onStart = () => { requestBrowserFullscreen(); send({ t: "start" }); };

  // ── Ansichten ──

  const header = (
    <div className="flex items-center justify-between gap-2">
      <Link
        href={tourMode ? `/tournament/${tournamentEventId}` : "/games/blocks"}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-fg"
      >
        <ArrowLeft className="w-4 h-4" /> {tourMode ? "Zum Event" : "OMA Blocks"}
      </Link>
      <div className="flex items-center gap-1">
        {room && !inGame && (
          <Button variant="ghost" size="sm" onClick={() => send({ t: "leave" })} icon={<LogOut className="w-4 h-4" />}>
            Raum verlassen
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setShowSettings(true)} icon={<Settings className="w-4 h-4" />}>
          <span className="hidden sm:inline">Einstellungen</span>
        </Button>
      </div>
    </div>
  );

  let body: React.ReactNode;

  if (status === "connecting") {
    body = (
      <div className="glass rounded-card p-8 flex flex-col items-center gap-3 text-sm text-muted">
        <Loader2 className="w-6 h-6 animate-spin" /> Verbinde mit dem Versus-Server …
      </div>
    );
  } else if (status === "unavailable" || status === "closed") {
    body = (
      <div className="glass rounded-card p-8 flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-fg/85">{statusText}</p>
        {status === "closed" && (
          <Button data-pad-default onClick={() => setConnectNonce((n) => n + 1)} icon={<RefreshCw className="w-4 h-4" />}>
            Neu verbinden
          </Button>
        )}
        <Link href="/games/blocks/solo?los=1" className="text-xs text-muted hover:text-fg">Solange Solo spielen →</Link>
      </div>
    );
  } else if (tourMode && !room) {
    // Turnier: noch in keinem Raum
    let text = tourError;
    if (!text && tourState) {
      if (tourState.phase === "pending") text = "Das Turnier wurde noch nicht gestartet — diese Seite tritt automatisch bei, sobald es losgeht.";
      else if (tourState.phase === "done") text = "Das Turnier ist beendet.";
      else if (!tourState.me.canPlay) {
        text = tourState.phase === "groups" && tourState.me.group !== null
          ? `${groupLabel(tourState.me.group)} ist fertig — sobald das Finale beginnt, geht es hier weiter.`
          : "Du spielst in dieser Phase nicht mit — unten siehst du den Stand.";
      }
    }
    body = (
      <div className="space-y-4">
        <div className="glass rounded-card p-5 space-y-3 text-center">
          <p className="text-[10px] font-semibold text-violet-300 uppercase tracking-widest">{tourState ? PHASE_LABEL[tourState.phase] : "Turnier"}</p>
          {text ? <p className="text-sm text-fg/85">{text}</p> : <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted" />}
          {tourState?.me.canPlay && (
            <Button data-pad-default onClick={() => void joinTournament()} loading={tourJoining} icon={<Play className="w-4 h-4" />}>
              Turnier-Raum betreten
            </Button>
          )}
        </div>
        {tourState && tourState.phase !== "pending" && (
          <div className="glass rounded-card p-4"><TournamentStandings state={tourState} viewerId={myId} /></div>
        )}
      </div>
    );
  } else if (!room) {
    body = (
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="glass rounded-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary-fg" />
            <h2 className="font-display text-lg font-bold text-fg">Schnelles Spiel</h2>
          </div>
          <p className="text-xs text-muted">Tritt einem offenen Raum bei oder eröffne einen — andere können jederzeit dazukommen.</p>
          <Button data-pad-default onClick={() => { requestBrowserFullscreen(); send({ t: "quick" }); }} className="w-full" icon={<Play className="w-4 h-4" />}>
            Mitspielen
          </Button>
        </div>
        <div className="glass rounded-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-violet-300" />
            <h2 className="font-display text-lg font-bold text-fg">Privater Raum</h2>
          </div>
          <p className="text-xs text-muted">Erstelle einen Raum und schick den Link an deine Freunde — oder tritt mit Code bei.</p>
          <Button variant="outline" onClick={() => send({ t: "create", isPublic: false })} className="w-full">
            Raum erstellen
          </Button>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.length === ROOM_CODE_LENGTH) send({ t: "join", code: joinCode });
            }}
          >
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM_CODE_LENGTH))}
              placeholder="CODE"
              className="flex-1 min-w-0 bg-surface-2 border border-line rounded-lg px-3 py-2 text-sm font-mono tracking-widest text-fg placeholder:text-subtle"
            />
            <Button type="submit" variant="outline" disabled={joinCode.length !== ROOM_CODE_LENGTH}>
              Beitreten
            </Button>
          </form>
        </div>

        <div className="glass rounded-card p-5 space-y-3 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-fg">Offene Räume</h2>
            <span className="text-xs text-subtle tabular-nums">{publicRooms.length}</span>
          </div>
          {publicRooms.length === 0 ? (
            <p className="text-xs text-subtle">Gerade ist kein Raum offen — eröffne einen über „Mitspielen“, dann sehen ihn alle hier.</p>
          ) : (
            <ul className="space-y-2">
              {publicRooms.map((r) => {
                const full = r.playerCount >= MAX_ROOM_PLAYERS;
                const host = r.players[0]?.name ?? "Spieler";
                return (
                  <li key={r.code} className="flex items-center gap-3 rounded-control bg-surface-2 border border-line px-3 py-2">
                    <div className="flex -space-x-2 shrink-0">
                      {r.players.map((p, i) => (
                        <span key={i} className="rounded-full ring-2 ring-[#0b0f17]">
                          <Avatar src={p.image} name={p.name} size={26} />
                        </span>
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-fg truncate">Raum von {host}</p>
                      <p className="text-xs text-subtle">
                        <span className="tabular-nums">{r.playerCount}/{MAX_ROOM_PLAYERS}</span> Spieler ·{" "}
                        {r.phase === "lobby" ? (
                          <span className="text-primary-fg">wartet auf Spieler</span>
                        ) : (
                          <span className="text-coin">Runde läuft — du spielst ab der nächsten mit</span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => invite(r.code)}
                      title="Einladen"
                      aria-label="Einladen"
                      className="shrink-0 p-2 rounded-lg text-muted hover:text-fg hover:bg-surface-2"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                    <Button size="sm" variant={r.phase === "lobby" ? "primary" : "outline"} disabled={full} onClick={() => send({ t: "join", code: r.code })}>
                      {full ? "Voll" : "Beitreten"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    );
  } else if (!inGame && room.tour) {
    // Turnier-Warteraum
    const tour = room.tour;
    const present = new Set(room.players.map((p) => p.id));
    const knownRows = [...(tourState?.groups.flatMap((g) => g.rows) ?? []), ...(tourState?.final?.rows ?? [])];
    const rosterNames = new Map(knownRows.map((r) => [r.userId, r.name]));
    const secs = tour.startsAt ? Math.max(0, Math.ceil((tour.startsAt - now) / 1000)) : null;
    body = (
      <div className="space-y-4">
        <div className="glass rounded-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-[10px] font-semibold text-violet-300 uppercase tracking-widest">{tourState?.title ?? "Live-Turnier"}</p>
              <p className="font-display text-2xl font-black text-fg">{tour.stage === "final" ? "Finale" : groupLabel(tour.group)}</p>
            </div>
            <p className="text-sm font-bold text-fg tabular-nums">
              {tour.done ? "Alle Runden gespielt" : `Runde ${room.round + 1} von ${tour.rounds}`}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-1.5">
            {tour.roster.map((id) => {
              const p = playerById.get(id);
              const name = p?.name ?? rosterNames.get(id) ?? "Spieler";
              return (
                <div key={id} className={`flex items-center gap-3 rounded-control px-3 py-2 bg-surface-2 ${id === myId ? "ring-1 ring-teal-500/40" : ""} ${present.has(id) ? "" : "opacity-40"}`}>
                  <Avatar src={p?.image ?? null} name={name} />
                  <span className="flex-1 min-w-0 truncate text-sm font-semibold text-fg">{name}</span>
                  <span className={`text-xs ${present.has(id) ? "text-primary-fg" : "text-subtle"}`}>{present.has(id) ? "da" : "fehlt"}</span>
                </div>
              );
            })}
          </div>

          {tour.done ? (
            <p className="text-center text-sm text-fg/85">
              {tour.stage === "final"
                ? "Das Finale ist gespielt — der Endstand steht unten."
                : "Deine Gruppe ist fertig. Wer weiterkommt, wechselt automatisch ins Finale, sobald alle Gruppen durch sind."}
            </p>
          ) : secs !== null ? (
            <p className="text-center text-sm text-fg">Nächste Runde startet in <span className="font-black tabular-nums">{secs}</span> s</p>
          ) : (
            <p className="text-center text-xs text-muted">
              Wartet auf Mitspieler — die Runde startet automatisch, sobald alle da sind (spätestens 90 Sekunden nachdem der zweite Spieler da ist).
            </p>
          )}
        </div>
        {tourState && <div className="glass rounded-card p-4"><TournamentStandings state={tourState} viewerId={myId} /></div>}
      </div>
    );
  } else if (podium && me) {
    body = <Podium end={end} room={room} me={me} onReady={onReady} onStart={onStart} onBack={() => setEnd(null)} />;
  } else if (!inGame && me) {
    body = <Lobby room={room} me={me} onReady={onReady} onStart={onStart} onLeave={() => send({ t: "leave" })} onSettings={() => setShowSettings(true)} />;
  } else {
    // Laufende Runde
    const opponents = room.players.filter((p) => p.inRound && p.id !== myId).map((p) => p.id);
    const myPlace = myId ? kos[myId] ?? null : null;
    let overlay: React.ReactNode = null;
    if (countdown !== null) overlay = <p key={countdown} className={`${TITLE} text-[9rem] animate-[story-pop_260ms_ease-out] short:text-7xl`}>{countdown}</p>;
    else if (myPlace) overlay = <div className="rounded-2xl border border-white/25 bg-[#0d0822]/90 px-5 py-4 text-center"><p className="text-3xl font-extrabold">Platz {myPlace}</p><p className="mt-1 text-sm">Du schaust den anderen zu.</p></div>;

    const opponentBoards = (compact: boolean) =>
      opponents.map((id) => {
        const p = playerById.get(id);
        const board = (
          <MiniBoard
            key={id}
            board={boards[id]?.b ?? null}
            garbage={boards[id]?.g ?? 0}
            dead={kos[id] != null || !p}
            place={kos[id] ?? null}
            name={p?.name ?? "Weg"}
            compact={compact}
          />
        );
        return compact ? <div key={id} className="w-9 shrink-0">{board}</div> : board;
      });
    const aliveCount = opponents.filter((id) => kos[id] == null && playerById.has(id)).length;

    const settingsButton = <button type="button" aria-label="Einstellungen" title="Einstellungen" className={ROUND} onClick={() => setShowSettings(true)}><Settings className="size-5" /></button>;
    body = (
      <div className={`mx-auto flex h-full flex-col gap-2 ${compact ? "" : "max-w-6xl px-4 py-2 lg:flex-row lg:gap-6"}`}>
        {/* Handy: Gegner als schmale Leiste über dem eigenen Feld */}
        {compact && iPlay && (
          <div className="flex shrink-0 items-start gap-2.5 px-2.5 short:absolute short:inset-y-2 short:left-0 short:flex-col">
            <p className="shrink-0 pt-1 text-center text-lg font-extrabold leading-tight tabular-nums"><span className="block text-[11px] font-bold text-[#cbbff2]">Gegner</span>{aliveCount} von {opponents.length}</p>
            <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto short:hidden">{opponentBoards(true)}</div>
            {settingsButton}
          </div>
        )}
        <div className="min-h-0 flex-1">
          {iPlay && game ? (
            <BlocksPlayfield
              key={`${game.round}-${game.seed}`}
              seed={game.seed}
              mode="versus"
              handling={settings.handling}
              ghost={settings.ghost}
              touchControls={settings.touchControls}
              gestures={settings.gestures}
              gestureSensitivity={settings.gestureSensitivity}
              haptics={settings.haptics}
              keyBindings={settings.keys}
              gamepad={settings.gamepad && !showSettings}
              padBindings={settings.pad}
              running={running}
              lockScroll={running || countdown !== null}
              runnerRef={runnerRef}
              onEvents={onEvents}
              onSync={onSync}
              side={<SideStats items={[["Level", String(sideStats.level)], ["Linien", String(sideStats.lines)], ["Angriff", String(sideStats.sent)]]} />}
              overlay={overlay}
            />
          ) : (
            <div className="grid h-full place-items-center p-6 text-center"><p className={`${CARD} px-6 py-5 font-bold text-balance`}>Diese Runde läuft schon. In der nächsten bist du dabei.</p></div>
          )}
        </div>
        {!(compact && iPlay) && (
          <div className="w-full shrink-0 space-y-4 max-lg:p-3 lg:w-[340px]">
            <div className="flex items-center justify-between gap-3"><p className="font-bold">Noch {aliveCount} {iPlay ? "Gegner" : "im Spiel"}</p>{settingsButton}</div>
            <div className={`grid gap-3 ${opponents.length > 4 ? "grid-cols-3" : "grid-cols-2"} max-lg:grid-cols-4`}>{opponentBoards(false)}</div>
          </div>
        )}
      </div>
    );
  }

  const settingsModal = <BlocksSettingsModal open={showSettings} onClose={() => setShowSettings(false)} settings={settings} onChange={saveSettings} />;

  return (
    <FullscreenShell active={fullscreen} keepFullscreen={!!room}>
      {fullscreen ? body : (
        <div className="space-y-4">
          {header}
          <div>
            <h1 className="tracking-tight">
              <span className="sr-only">OMA Blocks · </span>
              <OmaWordmark product="blocks" size="md" suffix={tourMode ? (tourState?.title ?? "Turnier") : "Versus"} />
            </h1>
            <p className="text-xs text-subtle">
              {tourMode
                ? "Live-Turnier: Punkte je Runde nach Platz, die Besten jeder Gruppe kommen ins Finale."
                : "Live gegen bis zu 7 andere. Volle Linien schicken den anderen graue Reihen."}
            </p>
          </div>
          {body}
        </div>
      )}
      {settingsModal}
    </FullscreenShell>
  );
}
