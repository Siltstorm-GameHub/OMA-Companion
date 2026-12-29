"use client";
// ============================================
// OMA Blocks — Live-Turnier auf der Event-Seite (Stand, Zugang zum Turnier-Raum, Turnierleitung)
// ============================================

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { Eye, Play } from "@/components/icons";
import { MAX_ROOM_PLAYERS } from "@/lib/blocks/protocol";
import { myStanding } from "@/lib/blocks/tournament-shared";
import TournamentStandings, { Ceremony, TournamentPath, useTournamentState } from "./TournamentStandings";
import { GO, SEC, SOFT } from "./ui";
import { Stage } from "./VersusHome";

/** canLead: darf das Turnier starten und Phasen beenden (wer das Event verwalten darf). */
export default function BlocksTournamentPanel({ eventId, viewerId, canLead }: { eventId: string; viewerId: string; canLead: boolean }) {
  const [state, reload] = useTournamentState(eventId, 10_000);
  const [busy, setBusy] = useState<"start" | "advance" | null>(null);

  const act = async (action: "start" | "advance") => {
    if (action === "advance" && !confirm("Laufende Phase jetzt mit dem aktuellen Stand beenden?")) return;
    setBusy(action);
    try {
      const res = await fetch(`/api/blocks/tournaments/${eventId}/admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(data.error ?? "Aktion fehlgeschlagen.");
      else toast.success(action === "start" ? "Turnier gestartet, die Gruppen sind ausgelost." : "Phase beendet.");
      await reload();
    } finally {
      setBusy(null);
    }
  };

  if (!state) return <Stage className="text-sm font-semibold">Turnierstand wird geladen …</Stage>;

  const { me, phase } = state, running = phase === "groups" || phase === "final", mine = myStanding(state, viewerId);
  const rounds = (n: number) => (n === 1 ? "1 Runde" : `${n} Runden`), direct = phase === "pending" ? state.eligibleCount <= MAX_ROOM_PLAYERS : !state.groups.length;

  return (
    <Stage className="space-y-5">
      <TournamentPath state={state} />
      {phase === "done" ? <Ceremony state={state} viewerId={viewerId} /> : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-60"><h2 className="text-2xl leading-tight font-extrabold text-balance">{mine.line}</h2><p className="mt-1 text-sm">{mine.more}</p>
            <p className={`mt-1 text-[13px] ${SOFT}`}>{direct ? "" : `Vorrunde mit ${state.groupRounds === 1 ? "1 Runde" : `${state.groupRounds} Runden`}, `}Finale mit {rounds(state.finalRounds)}{phase === "pending" && `, ${state.eligibleCount} ${state.checkInEnabled ? "eingecheckt" : "angemeldet"}`}</p></div>
          {running && <Link href={`/games/blocks/turnier/${eventId}`} className={`${me.canPlay ? GO : SEC} px-6! max-sm:w-full`}>{me.canPlay ? <><Play className="size-5" /> Zum Turnier-Raum</> : <><Eye className="size-4.5" /> Zuschauen</>}</Link>}
        </div>
      )}
      {phase !== "pending" && <TournamentStandings state={state} viewerId={viewerId} />}

      {canLead && phase !== "done" && (
        <div className="rounded-2xl border border-coin/40 bg-black/25 p-4 space-y-2">
          <h3 className="font-extrabold text-coin">Turnierleitung</h3>
          {phase === "pending" ? (
            <>
              <p className="text-sm">
                Lost alle {state.checkInEnabled ? "eingecheckten" : "angemeldeten"} Spieler ({state.eligibleCount}) zufällig auf Gruppen mit höchstens 8 Leuten aus.
                Bei bis zu 8 Spielern geht es direkt ins Finale.
              </p>
              <Button size="sm" onClick={() => void act("start")} loading={busy === "start"} disabled={state.eligibleCount < 2}>
                Turnier starten
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm">
                Runden laufen automatisch. Hängt eine Gruppe (Spieler fehlen), kannst du die Phase mit dem aktuellen Stand beenden.
              </p>
              <Button size="sm" variant="outline" className="border-white/30! text-white!" onClick={() => void act("advance")} loading={busy === "advance"}>
                {phase === "groups" ? "Vorrunde jetzt beenden" : "Finale jetzt beenden"}
              </Button>
            </>
          )}
        </div>
      )}
      {canLead && phase === "done" && (
        <p className="text-sm text-coin">
          Endstand ist übernommen. Schließ das Event jetzt wie gewohnt ab, dann werden die Belohnungen ausgezahlt.
        </p>
      )}
    </Stage>
  );
}
