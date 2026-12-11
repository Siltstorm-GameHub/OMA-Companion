"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { teamRequest } from "./team-api";

/**
 * Zusage zum nächsten Team-Training direkt auf der Teamseite. „Bin dabei“ meldet als Spieler an
 * (dieselben Regeln wie auf der Eventseite, lib/event-registration.ts), „Kann doch nicht“ meldet wieder ab.
 */
export default function TrainingRsvp({ eventId, meGoing, teamMode }: { eventId: string; meGoing: boolean; teamMode: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Team-Modus-Trainings laufen über die Team-Meldung auf der Eventseite
  if (teamMode) {
    return <Link href={`/tournament/${eventId}#teams`} className="text-sm font-semibold text-primary-fg hover:underline">Zur Team-Meldung</Link>;
  }

  async function answer(going: boolean) {
    setBusy(true);
    const res = await teamRequest(`/api/events/${eventId}/register`, going ? "POST" : "DELETE", going ? { role: "player" } : undefined);
    setBusy(false);
    if (!res) return;
    toast.success(going ? "Du bist beim Training dabei" : "Du bist abgemeldet");
    router.refresh();
  }

  return meGoing ? (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-success"><Check className="size-4" /> Du bist dabei</span>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => answer(false)} icon={<X className="size-3.5" />}>Kann doch nicht</Button>
    </div>
  ) : (
    <Button size="sm" loading={busy} onClick={() => answer(true)} icon={<Check className="size-3.5" />}>Bin dabei</Button>
  );
}
