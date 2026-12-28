"use client";

// ============================================
// OMA Blocks — Versus-Karte der Blocks-Seite mit Live-Raumliste
// ============================================
// Verbindet sich als Zuschauer ("observe", siehe blocks-server) mit dem Versus-Server: Das zählt nicht als
// Spieler-Verbindung, eine offene Versus-Runde in einem anderen Tab bleibt also bestehen. Zeigt, wie
// viele gerade verbunden sind, und die offenen öffentlichen Räume mit „Beitreten“ (?raum=CODE tritt auf
// der Versus-Seite direkt bei). Ist Versus nicht eingerichtet oder der Server nicht erreichbar, bleibt
// nur die normale Karte.

import Link from "next/link";
import { useEffect, useState } from "react";
import { goClasses, ModeCard } from "@/components/games/look";
import { Plus, Swords, Users } from "@/components/icons";
import type { ClientMessage, PublicRoomInfo, ServerMessage } from "@/lib/blocks/protocol";

const PINK = "#f472b6";
type Live = { rooms: PublicRoomInfo[]; online: number } | null;

export default function VersusLobbyLive() {
  const [live, setLive] = useState<Live>(null);

  useEffect(() => {
    let cancelled = false;
    let ws: WebSocket | null = null;
    (async () => {
      try {
        const res = await fetch("/api/blocks/mp-token", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const { url, token } = (await res.json()) as { url: string; token: string };
        ws = new WebSocket(url);
        ws.onopen = () => ws?.send(JSON.stringify({ t: "observe", token } satisfies ClientMessage));
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as ServerMessage;
            if (msg.t === "rooms" && !cancelled) setLive({ rooms: msg.rooms, online: msg.online ?? 0 });
          } catch {
            /* ungültige Nachricht ignorieren */
          }
        };
        ws.onclose = () => {
          if (!cancelled) setLive(null);
        };
      } catch {
        /* Versus nicht erreichbar — nur die Kachel zeigen */
      }
    })();
    return () => {
      cancelled = true;
      ws?.close();
    };
  }, []);

  const open = live?.rooms.filter((r) => r.phase === "lobby") ?? [];
  const runningRooms = live?.rooms.filter((r) => r.phase !== "lobby") ?? [], running = runningRooms.length;
  // Laufende Runden zum Zuschauen, sofern der Server das schon kann
  const list = [...open.slice(0, 3), ...runningRooms.filter((r) => r.watchers !== undefined).slice(0, 3)];

  return (
    <>
      <ModeCard icon={Swords} name="Versus" color={PINK} headline={open.length > 0 ? `${open.length} ${open.length === 1 ? "Raum" : "Räume"} offen` : live && live.online > 0 ? `${live.online} online` : "Gegen andere"}
        text={live && running > 0 ? `${running} ${running === 1 ? "Runde läuft" : "Runden laufen"} gerade.` : live && live.online === 0 ? "Gerade spielt niemand. Öffne einen Raum und teile den Link." : "Bis zu 8 Leute, volle Linien ärgern die anderen."}>
        <Link href="/games/blocks/versus" className={`${goClasses} w-full`} style={{ background: PINK }}><Plus className="size-4" /> Raum öffnen</Link>
      </ModeCard>
      {list.length > 0 && (
        <ul className="col-span-2 space-y-2">
          {list.map((r) => (
            <li key={r.code}>
              <Link href={`/games/blocks/versus?raum=${r.code}${r.phase === "lobby" ? "" : "&zuschauen=1"}`} className="flex min-h-12 items-center gap-3 rounded-2xl border border-white/20 bg-[#0a0a14cc] px-3 py-2 transition hover:border-white/50">
                <span className="flex shrink-0 -space-x-1.5">
                  {r.players.map((p, i) => p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={p.image} alt="" className="size-7 rounded-full object-cover ring-2 ring-[#15151b]" />
                  ) : <span key={i} className="grid size-7 place-items-center rounded-full bg-surface-3 ring-2 ring-[#15151b]"><Users className="size-3 text-muted" /></span>)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">Raum von <b>{r.players[0]?.name ?? "?"}</b>, {r.phase === "lobby" ? `${r.playerCount} von 8` : "Runde läuft"}</span>
                <span className="shrink-0 text-sm font-bold" style={{ color: PINK }}>{r.phase === "lobby" ? "Beitreten" : "Zuschauen"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
