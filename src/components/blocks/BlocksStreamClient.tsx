"use client";
// ============================================
// OMA Blocks — Stream-Ansicht (OBS-Browserquelle, durchsichtiger Hintergrund, keine Knöpfe)
// ============================================
// Folgt dem Streamer in jeden Raum (Nachricht "follow", siehe blocks-server). Ohne laufende Runde ist sie leer,
// nach einer Runde steht kurz die Platzierung da. Reißt die Verbindung ab, versucht sie es weiter.

import { useEffect, useState } from "react";
import type { BoardView, ClientMessage, RoomState, ServerMessage } from "@/lib/blocks/protocol";
import Arena from "./Arena";
import { Face } from "./ui";

const RETRY_MS = 5000, RESULT_MS = 12_000;

interface Round { players: string[]; boards: Record<string, BoardView>; kos: Record<string, number>; startsAt: number }
type People = Record<string, { name: string; image: string | null }>;

export default function BlocksStreamClient({ userId, token }: { userId: string; token: string }) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [people, setPeople] = useState<People>({});
  const [round, setRound] = useState<Round | null>(null);
  const [result, setResult] = useState<{ id: string; place: number }[] | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let stopped = false, ws: WebSocket | null = null, retry: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { setRoom(null); setRound(null); setResult(null); };
    const onMessage = (msg: ServerMessage) => {
      if (msg.t === "room") {
        setRoom(msg.room);
        setPeople((o) => ({ ...o, ...Object.fromEntries(msg.room.players.map((p) => [p.id, { name: p.name, image: p.image }])) }));
      } else if (msg.t === "left") clear();
      else if (msg.t === "start") { setResult(null); setNow(Date.now()); setRound({ players: msg.players, boards: {}, kos: {}, startsAt: Date.now() + msg.countdownMs }); }
      else if (msg.t === "sync") { setResult(null); setNow(Date.now()); setRound({ players: msg.players, boards: msg.boards, kos: msg.kos, startsAt: Date.now() + msg.startsInMs }); }
      else if (msg.t === "board") { const { b, g, lv, n, s } = msg; setRound((r) => r && { ...r, boards: { ...r.boards, [msg.id]: { b, g, lv, n, s } } }); }
      else if (msg.t === "ko") setRound((r) => r && { ...r, kos: { ...r.kos, [msg.id]: msg.place } });
      else if (msg.t === "end") { setRound(null); setResult(msg.placements); }
    };
    const connect = async () => {
      const again = () => { if (!stopped) { clear(); clearTimeout(retry); retry = setTimeout(() => void connect(), RETRY_MS); } };
      try {
        const res = await fetch(`/api/blocks/stream-link?user=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`, { cache: "no-store" });
        if (stopped || res.status === 404) return;
        if (!res.ok) return again();
        const data = (await res.json()) as { url: string; token: string };
        if (stopped) return;
        ws = new WebSocket(data.url);
        ws.onopen = () => ws?.send(JSON.stringify({ t: "follow", token: data.token } satisfies ClientMessage));
        ws.onmessage = (ev) => { try { if (!stopped) onMessage(JSON.parse(String(ev.data)) as ServerMessage); } catch { /* ungültige Nachricht ignorieren */ } };
        ws.onclose = again;
      } catch { again(); }
    };
    void connect();
    return () => { stopped = true; clearTimeout(retry); ws?.close(); };
  }, [userId, token]);

  const startsAt = round?.startsAt ?? 0;
  useEffect(() => {
    if (startsAt <= Date.now()) return;
    const t = setInterval(() => { setNow(Date.now()); if (Date.now() >= startsAt) clearInterval(t); }, 200);
    return () => clearInterval(t);
  }, [startsAt]);
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), RESULT_MS);
    return () => clearTimeout(t);
  }, [result]);

  if (result) return (
    <div className="grid h-dvh place-items-center text-white">
      <ol className="min-w-80 space-y-2 rounded-3xl border border-white/20 bg-[linear-gradient(#3b2391,#170d38_45%)] p-6 text-xl font-extrabold story-in">
        {result.map((p) => <li key={p.id} className={`flex items-center gap-3 rounded-xl px-3 py-1.5 ${p.place === 1 ? "bg-[#fbbf24] text-[#3a2203]" : ""}`}><span className="w-7">{p.place}.</span><Face src={people[p.id]?.image ?? null} name={people[p.id]?.name ?? "?"} size={34} />{people[p.id]?.name ?? "Spieler"}</li>)}
      </ol>
    </div>
  );
  if (!room || !round) return null;
  const left = Math.ceil((startsAt - now) / 1000), here = new Set(room.players.map((p) => p.id));
  return (
    <div className="h-dvh p-3 text-white [text-shadow:0_1px_4px_#000]">
      <Arena canPick={false} countdown={left > 0 ? left : null} players={round.players.map((id) => ({ id, name: people[id]?.name ?? "Spieler", image: people[id]?.image ?? null, view: round.boards[id] ?? null, place: round.kos[id] ?? null, gone: !here.has(id) }))} />
    </div>
  );
}
