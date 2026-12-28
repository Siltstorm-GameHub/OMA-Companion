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
import type { BoardView, ClientMessage, PublicRoomInfo, RoomPlayer, RoomState, ServerMessage } from "@/lib/blocks/protocol";
import { MAX_ROOM_PLAYERS, ROOM_CODE_LENGTH } from "@/lib/blocks/protocol";
import Arena from "./Arena";
import BlocksPlayfield from "./BlocksPlayfield";
import { blocksAudio } from "./audio";
import BlocksSettingsModal from "./SettingsPanel";
import { SideStats } from "./SoloHud";
import { GO, ROUND, TITLE } from "./ui";
import { invite, Lobby, Podium, WatchCount, type EndInfo } from "./VersusScreens";
import FullscreenShell, { requestBrowserFullscreen, useIsPhone } from "./FullscreenShell";
import { drawMiniBoard } from "./render";
import { useBlocksSettings } from "./settings";
import { useGamepadMenu } from "./gamepadMenu";
import type { BlocksRunner } from "./runner";
import { Button } from "@/components/ui";
import { ArrowLeft, Eye, Loader2, LogOut, Monitor, Play, RefreshCw, Send, Settings, Skull, Users, Zap } from "@/components/icons";
import { toast } from "sonner";
import { groupLabel } from "@/lib/blocks/tournament-shared";
import TournamentStandings, { PHASE_LABEL, useTournamentState } from "./TournamentStandings";

type ConnStatus = "connecting" | "ready" | "closed" | "unavailable";

interface Game {
  seed: number;
  round: number;
  players: string[];
}

/** So lange bleibt nach dem eigenen Aus das eigene Feld stehen */
const OUT_MS = 1800;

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
  initialRoomCode, initialWatch = false, tournamentEventId = null,
}: { initialRoomCode: string | null; /** Dem Raum nur zuschauen */ initialWatch?: boolean; tournamentEventId?: string | null }) {
  const [settings, saveSettings] = useBlocksSettings();
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [statusText, setStatusText] = useState<string | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomInfo[]>([]);
  const [game, setGame] = useState<Game | null>(null);
  const [running, setRunning] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [boards, setBoards] = useState<Record<string, BoardView>>({});
  const [kos, setKos] = useState<Record<string, number>>({});
  const [end, setEnd] = useState<EndInfo | null>(null);
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? "");
  const [showSettings, setShowSettings] = useState(false);
  /** Der Server kennt den Beobachtermodus */
  const [canWatch, setCanWatch] = useState(false);
  /** Selbst raus: nach einem Moment wechselt die Ansicht zu den Feldern der anderen */
  const [out, setOut] = useState(false);
  const [connectNonce, setConnectNonce] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const runnerRef = useRef<BlocksRunner | null>(null);
  const myIdRef = useRef<string | null>(null);
  const deadSentRef = useRef(false);
  const lastBoardRef = useRef("");
  /** Für das Siegerpodest: wer mitgespielt hat (auch wer schon weg ist), wann die Runde begann, wer wann raus war */
  const peopleRef = useRef(new Map<string, RoomPlayer>());
  const [people, setPeople] = useState<Record<string, RoomPlayer>>({});
  const roundRef = useRef({ startedAt: 0, received: 0, out: new Map<string, number>(), mine: null as EndInfo["mine"] });
  const [sideStats, setSideStats] = useState({ level: 1, lines: 0, sent: 0 });
  const pendingJoinRef = useRef<string | null>(initialRoomCode);
  const tourMode = !!tournamentEventId;
  const [tourState, reloadTour] = useTournamentState(tournamentEventId, 5000);
  const [tourError, setTourError] = useState<string | null>(null);
  /** Turnier: Gruppe, der man zuschaut (Finale = 0), null = keiner */
  const [tourWatch, setTourWatch] = useState<{ phase: string; group: number } | null>(null);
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
    /** Neue Runde bzw. mittendrin dazugekommen: alles zurücksetzen und bis zum Start herunterzählen */
    const beginRound = (next: Game, startsInMs: number, boards: Record<string, BoardView>, kos: Record<string, number>) => {
      clearTimers(countdownTimers.current);
      deadSentRef.current = false;
      lastBoardRef.current = "";
      roundRef.current = { startedAt: Date.now() + startsInMs, received: 0, out: new Map(), mine: null };
      setSideStats({ level: 1, lines: 0, sent: 0 });
      setBoards(boards);
      setKos(kos);
      setEnd(null);
      setOut(false);
      setRunning(false);
      setGame(next);
      const steps = Math.max(0, Math.ceil(startsInMs / 1000)), iPlayThis = next.seed > 0 && !!myIdRef.current && next.players.includes(myIdRef.current);
      setCountdown(steps || null);
      if (iPlayThis) blocksAudio.count(steps);
      for (let left = steps - 1; left >= 0; left--) {
        countdownTimers.current.push(setTimeout(() => {
          setCountdown(left || null);
          if (!iPlayThis) return;
          blocksAudio.count(left);
          if (left === 0) setRunning(true);
        }, startsInMs - left * 1000));
      }
    };
    const myStats = (): EndInfo["mine"] => {
      const s = runnerRef.current?.engine.stats;
      return s ? { sent: s.attackSent, received: roundRef.current.received, quads: s.quads } : null;
    };
    switch (msg.t) {
      case "welcome":
        myIdRef.current = msg.userId;
        setMyId(msg.userId);
        setStatus("ready");
        setCanWatch(!!msg.watch);
        setTourWatch(null);
        autoJoinRef.current = null;
        if (pendingJoinRef.current) {
          send({ t: initialWatch && msg.watch ? "watch" : "join", code: pendingJoinRef.current });
          pendingJoinRef.current = null;
        }
        break;
      case "room":
        for (const p of msg.room.players) peopleRef.current.set(p.id, p);
        setPeople(Object.fromEntries(peopleRef.current));
        setRoom(msg.room);
        break;
      case "rooms":
        setPublicRooms(msg.rooms);
        break;
      case "left":
        clearTimers(countdownTimers.current);
        setCountdown(null);
        setOut(false);
        setRoom(null);
        setGame(null);
        setRunning(false);
        setEnd(null);
        break;
      case "start":
        beginRound({ seed: msg.seed, round: msg.round, players: msg.players }, msg.countdownMs, {}, {});
        break;
      case "sync":
        beginRound({ seed: 0, round: msg.round, players: msg.players }, msg.startsInMs, msg.boards, msg.kos);
        break;
      case "board":
        setBoards((prev) => ({ ...prev, [msg.id]: { b: msg.b, g: msg.g, lv: msg.lv, n: msg.n, s: msg.s } }));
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
          roundRef.current.mine = myStats();
          countdownTimers.current.push(setTimeout(() => setOut(true), OUT_MS));
        }
        break;
      case "end":
        clearTimers(countdownTimers.current);
        setCountdown(null);
        setRunning(false);
        {
          const { startedAt, out } = roundRef.current, seconds = (at: number) => Math.max(0, Math.round((at - startedAt) / 1000));
          const played = msg.placements.some((p) => p.id === myIdRef.current);
          setEnd({
            round: msg.round,
            seconds: startedAt ? seconds(Date.now()) : 0,
            placed: msg.placements.map((p) => {
              const who = peopleRef.current.get(p.id), at = out.get(p.id);
              return { ...p, name: who?.name ?? "Spieler", image: who?.image ?? null, out: at ? seconds(at) : null };
            }),
            mine: played ? roundRef.current.mine ?? myStats() : null,
          });
        }
        if (msg.winnerId && msg.winnerId === myIdRef.current) blocksAudio.win();
        break;
      case "error":
        toast.error(msg.message);
        break;
    }
  }, [send, initialWatch]);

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
    const key = `${b}${engine.pendingGarbageTotal},${level},${sent}`;
    if (key === lastBoardRef.current) return;
    lastBoardRef.current = key;
    send({ t: "board", b, g: engine.pendingGarbageTotal, lv: level, n: lines, s: sent });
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

  const watchTournament = useCallback(async (phase: string, group: number) => {
    if (!tournamentEventId) return;
    setTourWatch({ phase, group });
    try {
      const res = await fetch(`/api/blocks/tournaments/${tournamentEventId}/ticket`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ watch: group }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      setTourError(null);
      send({ t: "twatch", ticket: data.ticket });
    } catch (e) {
      setTourWatch(null);
      setTourError(e instanceof Error && !(e instanceof TypeError) && e.message ? e.message : "Turnier-Raum gerade nicht erreichbar.");
    }
  }, [tournamentEventId, send]);

  // Wer bei den Gruppen zugeschaut hat und nicht im Finale spielt, schaut dort automatisch weiter zu
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tourWatch?.phase === "groups" && tourState?.phase === "final" && !tourState.me.canPlay) void watchTournament("final", 0);
  }, [tourWatch, tourState, watchTournament]);

  // Automatisch beitreten, sobald man spielen darf — auch nach der Vorrunde ins Finale wechseln.
  useEffect(() => {
    if (!tourMode || status !== "ready" || !tourState?.me.canPlay) return;
    if (room && !room.tour?.done && room.players.some((p) => p.id === myId)) return;
    const key = `${tourState.phase}:${tourState.me.group ?? "f"}`;
    if (autoJoinRef.current === key) return;
    autoJoinRef.current = key;
    void joinTournament();
  }, [tourMode, status, tourState, room, myId, joinTournament]);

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
  /** Im Raum, spielt aber nicht mit */
  const watching = !!room && !me;
  // Wer erst nach dem Ende dazukommt, wartet im Raum auf die nächste Runde
  const inGame = !!room && room.phase !== "lobby" && !(room.phase === "results" && !end);
  const iPlay = !!game && !!myId && !!me?.inRound && game.players.includes(myId);
  /** Siegerpodest: im Turnier nur kurz, sonst bis man weitermacht oder in den Raum zurückgeht */
  const podium = !!end && !!room && (!room.tour || room.phase === "results");
  // Im Raum gehört der ganze Bildschirm dem Spiel. Nur der Turnier-Warteraum bleibt eine normale Seite (mit Tabelle).
  const fullscreen = status === "ready" && !!room && (!room.tour || inGame);
  const playing = inGame && iPlay && !podium;
  const leave = () => { setTourWatch(null); send({ t: "leave" }); };
  useBackGuard(fullscreen, () => {
    if (showSettings) setShowSettings(false);
    else if (playing || (room?.tour && me)) return "Nochmal zurück verlässt die laufende Runde.";
    else if (podium) setEnd(null);
    else leave();
    return true;
  });
  const compact = useIsPhone();
  // Controller in Lobby, Raumwahl und Einstellungen — nicht, solange man selbst in der Runde spielt
  useGamepadMenu(settings.gamepad && (showSettings || !playing || out));
  const playerById = new Map((room?.players ?? []).map((p) => [p.id, p]));

  const onReady = (ready: boolean) => { requestBrowserFullscreen(); blocksAudio.unlock(); send({ t: "ready", ready }); };
  const onStart = () => { requestBrowserFullscreen(); send({ t: "start" }); };

  const copyStreamLink = async () => {
    try {
      const res = await fetch("/api/blocks/stream-link", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error();
      await navigator.clipboard.writeText(data.url);
      toast.success("Stream-Link kopiert");
    } catch {
      toast.error("Der Link konnte nicht kopiert werden.");
    }
  };
  const onPlay = () => { requestBrowserFullscreen(); blocksAudio.unlock(); send({ t: "play" }); };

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
          <Button variant="ghost" size="sm" onClick={leave} icon={<LogOut className="w-4 h-4" />}>
            {watching ? "Nicht mehr zuschauen" : "Raum verlassen"}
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
          {canWatch && tourState && !tourState.me.canPlay && (tourState.phase === "groups" || tourState.phase === "final") && (
            tourWatch ? <p role="status" className="flex items-center justify-center gap-2 text-sm font-bold text-fg"><Loader2 className="w-4 h-4 animate-spin" /> Sobald {tourState.phase === "final" ? "im Finale" : `in ${groupLabel(tourWatch.group)}`} jemand da ist, schaust du zu.</p> : null
          )}
          {canWatch && tourState && !tourState.me.canPlay && (
            <div className="flex flex-wrap justify-center gap-2">
              {tourState.phase === "final" && !tourWatch && <Button data-pad-default onClick={() => void watchTournament("final", 0)} icon={<Eye className="w-4 h-4" />}>Beim Finale zuschauen</Button>}
              {tourState.phase === "groups" && tourState.groups.map((g, i) => i !== tourWatch?.group && <Button key={g.label} variant="outline" onClick={() => void watchTournament("groups", i)} icon={<Eye className="w-4 h-4" />}>{groupLabel(i)} zuschauen</Button>)}
            </div>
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
          {canWatch && <Button variant="ghost" className="w-full" disabled={joinCode.length !== ROOM_CODE_LENGTH} onClick={() => send({ t: "watch", code: joinCode })} icon={<Eye className="w-4 h-4" />}>Mit Code nur zuschauen</Button>}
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
                        {!!r.watchers && <>, {r.watchers === 1 ? "1 schaut" : `${r.watchers} schauen`} zu</>}
                      </p>
                    </div>
                    {r.watchers !== undefined && <button type="button" onClick={() => { requestBrowserFullscreen(); send({ t: "watch", code: r.code }); }} aria-label={`Raum von ${host} zuschauen`} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-fg hover:bg-surface-3"><Eye className="w-4 h-4" /> Zuschauen</button>}
                    <button
                      type="button"
                      onClick={() => invite(r.code)}
                      title="Einladen"
                      aria-label="Einladen"
                      className="shrink-0 p-2 rounded-lg text-muted hover:text-fg hover:bg-surface-2 max-sm:hidden"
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
        {canWatch && (
          <div className="glass rounded-card p-5 flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-fg"><Monitor className="w-5 h-5 text-violet-300" /> Für deinen Stream</h2>
              <p className="text-xs text-muted">Füge den Link in OBS als Browser-Quelle ein. Sie zeigt alle Felder in dem Raum, in dem du gerade bist. Gib den Link nicht weiter.</p>
            </div>
            <Button variant="outline" onClick={() => void copyStreamLink()}>Link kopieren</Button>
          </div>
        )}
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
  } else if (podium) {
    body = <Podium end={end} room={room} me={me} onPlay={onPlay} onReady={onReady} onStart={onStart} onBack={() => setEnd(null)} />;
  } else if (!inGame) {
    body = <Lobby room={room} me={me} viewerId={myId} onPlay={onPlay} onReady={onReady} onStart={onStart} onWatch={() => send({ t: "spectate" })} onLeave={leave} onSettings={() => setShowSettings(true)} />;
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
    if (!iPlay || out) {
      // Zuschauen: alle Felder groß. Wer ausgeschieden ist, sieht nur noch die anderen.
      const shown = (game?.players ?? []).filter((id) => id !== myId);
      const line = out ? `Platz ${myPlace ?? ""}, du schaust den anderen zu` : me ? "In der nächsten Runde bist du dabei" : "Du schaust zu";
      body = (
        <div className="flex h-full flex-col gap-2 px-3">
          <div className="flex shrink-0 items-center gap-3">
            {!iPlay && <button type="button" aria-label={watching ? "Nicht mehr zuschauen" : "Raum verlassen"} title={watching ? "Nicht mehr zuschauen" : "Raum verlassen"} className={ROUND} onClick={leave}><ArrowLeft className="size-5" /></button>}
            <div className="min-w-0 flex-1"><p className="truncate leading-tight font-extrabold">{line}</p><WatchCount list={room.watchers} /></div>
            {watching && !room.tour && room.players.length < MAX_ROOM_PLAYERS && <button type="button" className={`${GO} min-h-11! px-4! text-sm! shadow-none!`} onClick={onPlay}>Mitspielen</button>}
            {settingsButton}
          </div>
          <div className="min-h-0 flex-1"><Arena countdown={countdown} players={shown.map((id) => ({ id, name: people[id]?.name ?? "Spieler", image: people[id]?.image ?? null, view: boards[id] ?? null, place: kos[id] ?? null, gone: !playerById.has(id) }))} /></div>
          {shown.length > 1 && <p className="shrink-0 text-center text-xs font-semibold text-[#cbbff2] short:hidden">Tipp ein Feld an, um es groß zu sehen.</p>}
        </div>
      );
    } else {
    body = (
      <div className={`mx-auto flex h-full flex-col gap-2 ${compact ? "" : "max-w-6xl px-4 py-2 lg:flex-row lg:gap-6"}`}>
        {/* Handy: Gegner als schmale Leiste über dem eigenen Feld */}
        {compact && (
          <div className="flex shrink-0 items-start gap-2.5 px-2.5 short:absolute short:inset-y-2 short:left-0 short:flex-col">
            <p className="shrink-0 pt-1 text-center text-lg font-extrabold leading-tight tabular-nums"><span className="block text-[11px] font-bold text-[#cbbff2]">Gegner</span>{aliveCount} von {opponents.length}</p>
            <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto short:hidden">{opponentBoards(true)}</div>
            <div className="flex flex-col items-end gap-1 short:items-start">{settingsButton}<WatchCount list={room.watchers} /></div>
          </div>
        )}
        <div className="min-h-0 flex-1">
          {game && (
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
          )}
        </div>
        {!compact && (
          <div className="w-full shrink-0 space-y-4 max-lg:p-3 lg:w-[340px]">
            <div className="flex items-center justify-between gap-3"><p className="font-bold">Noch {aliveCount} Gegner</p><div className="flex items-center gap-3"><WatchCount list={room.watchers} />{settingsButton}</div></div>
            <div className={`grid gap-3 ${opponents.length > 4 ? "grid-cols-3" : "grid-cols-2"} max-lg:grid-cols-4`}>{opponentBoards(false)}</div>
          </div>
        )}
      </div>
    );
    }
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
