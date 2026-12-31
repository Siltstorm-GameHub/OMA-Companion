import RegisterButton from "@/app/(app)/(dashboard)/events/RegisterButton";
import { GateButton, GateLink } from "@/components/GuestGate";
import Link from "next/link";
import { Lock } from "@/components/icons";
import { eventDiscordUrl, type EventCardSource } from "@/lib/event-card-data";
import type { EventViewerContext } from "@/lib/event-viewer";
import type { EventCardData } from "./EventCard";
import { lateJoinOpen } from "@/lib/challenge";
import { effectiveGate } from "@/lib/registration-gate";

// Eine Knopffarbe für alle Aktionen (Teal) — dass gerade abgestimmt wird, zeigt die lila Pille auf der Karte.
const TEAL = "inline-flex min-h-9 items-center rounded-control bg-primary px-3.5 text-sm font-bold text-primary-ink hover:bg-primary-hover transition-colors";
const VIOLET = TEAL;

/**
 * Die EINE Aktion einer Event-Kachel je nach Zustand — gleich auf Events-Seite, Eventreihe und
 * "Meine Events": Abstimmen/Mitwählen, Anmelden/Einsteigen (alle teal), Gast-Hinweis oder
 * Schloss bei gesperrter Anmeldung.
 */
export default function EventCardActions({
  ev, card, viewer, userId,
}: {
  ev: EventCardSource;
  card: EventCardData;
  viewer: EventViewerContext;
  userId: string | null | undefined;
}) {
  const restrictedSquadId = ev.squadId ?? ev.series?.squadId ?? null;
  const isSquadMember = restrictedSquadId ? viewer.mySquadIds.has(restrictedSquadId) : true;
  const isLocked = ev.registrationLocked || ev.series?.registrationLocked || false;
  const canRegister = ev.status === "open" || ev.status === "active" || ev.status === "closed";
  // Live (kein Zeitraum-Event): Anmelden und Abmelden gehen nicht mehr — Zeitraum-Events nehmen bis zum Ende
  // Einsteiger an, Challenges bis zum Abschluss bzw. zur Meldefrist (lib/challenge.ts)
  const period = card.phase.phase === "period" && lateJoinOpen(ev);
  const live = card.phase.phase === "live" || (card.phase.phase === "period" && !period);
  const ended = !!ev.endAt && ev.endAt <= new Date();
  const deadlinePassed = !!ev.registrationClosesAt && new Date(ev.registrationClosesAt) <= new Date();

  if (card.phase.phase === "poll") {
    return <GateLink href={`${card.href}#abstimmung`} className={VIOLET}>Abstimmen</GateLink>;
  }
  if (card.phase.phase === "gamevote" && !card.isRegistered) {
    return <GateLink href={`${card.href}#spielwahl`} className={VIOLET}>Mitwählen</GateLink>;
  }
  if (!canRegister) return null;
  if (!userId) {
    return (
      <GateButton
        href={card.href}
        title="Zum Mitspielen anmelden"
        message="Für die Event-Anmeldung brauchst du einen Platz auf unserem Discord-Server. So kommst du rein:"
        className={TEAL}
      >
        Mitmachen
      </GateButton>
    );
  }
  if (card.isRegistered) {
    return (
      <RegisterButton eventId={ev.id} isRegistered isFull={false} discordEventUrl={eventDiscordUrl(ev)} coins={card.coins}
        canUnregister={!live && !(period && ended)} />
    );
  }
  // Anmeldung mit Bestätigung: Stand der eigenen Anfrage — auch nach dem Anmeldeschluss, bis es losgeht
  const gated = !!effectiveGate(ev);
  const request = gated ? viewer.requests.get(ev.id) ?? null : null;
  if (request && !(live && !period)) {
    return <RegisterButton eventId={ev.id} isRegistered={false} isFull={false} gated request={request} coins={card.coins} />;
  }
  if ((live && !period) || deadlinePassed) {
    return <span className="text-xs text-gray-500">{deadlinePassed && !live ? "Anmeldeschluss vorbei" : "Anmeldung geschlossen"}</span>;
  }
  if (!isLocked && isSquadMember) {
    return (
      <RegisterButton
        eventId={ev.id}
        isRegistered={false}
        isFull={card.phase.phase === "full"}
        discordEventUrl={eventDiscordUrl(ev)}
        joinLabel={period ? (ended ? "Nachträglich einsteigen" : "Einsteigen") : "Anmelden"}
        coins={card.coins}
        waitlistHref={card.href}
        gated={gated}
      />
    );
  }
  // Gesperrt bzw. nur für ein Squad: sagen, wie man trotzdem dabei sein kann
  return isLocked ? (
    <span className="flex items-center gap-1 text-xs text-gray-500" title="Der Veranstalter trägt die Teilnehmer selbst ein. Frag im Discord nach einem Platz.">
      <Lock className="w-3 h-3" /> Veranstalter trägt ein
    </span>
  ) : (
    <Link href={`/teams/${restrictedSquadId}`} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white" title="Nur für Mitglieder dieses Teams. Zum Team und Beitritt anfragen.">
      <Lock className="w-3 h-3" /> Nur Team · ansehen
    </Link>
  );
}
