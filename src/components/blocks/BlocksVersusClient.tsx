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
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { encodeVisibleBoard, type BlocksEngine, type EngineEvent } from "@/lib/blocks/engine";
import type { BoardView, ClientMessage, PublicRoomInfo, RoomPlayer, RoomState, ServerMessage } from "@/lib/blocks/protocol";
import { MAX_ROOM_PLAYERS } from "@/lib/blocks/protocol";
import Arena from "./Arena";
import BlocksPlayfield from "./BlocksPlayfield";
import { blocksAudio } from "./audio";
import BlocksSettingsModal from "./SettingsPanel";
import { SideStats } from "./SoloHud";
import { CARD, GO, ROUND, SEC, TITLE } from "./ui";
import { Lobby, Podium, WatchCount, type EndInfo } from "./VersusScreens";
import FullscreenShell, { requestBrowserFullscreen, useIsPhone } from "./FullscreenShell";
import { drawMiniBoard } from "./render";
import { useBlocksSettings } from "./settings";
import { useGamepadMenu } from "./gamepadMenu";
import type { BlocksRunner } from "./runner";
import { ArrowLeft, Loader2, RefreshCw, Settings, Skull } from "@/components/icons";
import { toast } from "sonner";
import TournamentPage from "./TournamentPage";
import { useTournamentState } from "./TournamentStandings";
import VersusHome, { Stage, StageHeader } from "./VersusHome";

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

/** Verbindung steht noch nicht oder ist weg */
function Notice({ tour, onSettings, children }: { tour: string | null; onSettings: () => void; children: React.ReactNode }) {
  return (
    <Stage>
      <StageHeader title={tour ? "Turnier" : "Versus"} sub="OMA Blocks" back={tour ? `/tournament/${tour}` : "/games/blocks"} backLabel={tour ? "Zum Event" : "OMA Blocks"} onSettings={onSettings} />
      <div role="status" className={`${CARD} flex min-h-56 flex-col items-center justify-center gap-4 p-6 text-center font-bold`}>{children}</div>
    </Stage>
  );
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

  let body: React.ReactNode;

  const openSettings = () => setShowSettings(true);
  if (status === "connecting") {
    body = <Notice onSettings={openSettings} tour={tournamentEventId}><Loader2 className="size-7 animate-spin" /><p>Verbinde mit dem Versus-Server …</p></Notice>;
  } else if (status === "unavailable" || status === "closed") {
    body = (
      <Notice onSettings={openSettings} tour={tournamentEventId}>
        <p>{statusText}</p>
        {status === "closed" && <button type="button" data-pad-default className={`${GO} px-8!`} onClick={() => setConnectNonce((n) => n + 1)}><RefreshCw className="size-5" /> Neu verbinden</button>}
        <Link href="/games/blocks/solo?los=1" className={SEC}>Solange solo spielen</Link>
      </Notice>
    );
  } else if (tourMode && !fullscreen) {
    body = (
      <TournamentPage
        eventId={tournamentEventId!} state={tourState} room={room} viewerId={myId} now={now} error={tourError} joining={tourJoining} canWatch={canWatch}
        waitingFor={tourWatch?.group ?? null} onJoin={() => void joinTournament()} onWatch={(phase, group) => void watchTournament(phase, group)} onLeave={leave} onSettings={openSettings}
      />
    );
  } else if (!room) {
    body = (
      <VersusHome
        rooms={publicRooms} canWatch={canWatch} code={joinCode} onCode={setJoinCode} onStreamLink={() => void copyStreamLink()} onSettings={openSettings}
        onQuick={() => { requestBrowserFullscreen(); send({ t: "quick" }); }} onCreate={(isPublic) => { requestBrowserFullscreen(); send({ t: "create", isPublic }); }}
        onJoin={(code) => { requestBrowserFullscreen(); send({ t: "join", code }); }} onWatch={(code) => { requestBrowserFullscreen(); send({ t: "watch", code }); }}
      />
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
      {body}
      {settingsModal}
    </FullscreenShell>
  );
}
