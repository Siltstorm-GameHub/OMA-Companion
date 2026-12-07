import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireEventManager } from "@/lib/roles";
import { checkInState } from "@/lib/checkin";
import { syncReadyStatus } from "@/lib/event-comments";
import { getStudioUser } from "@/lib/studio/auth";

async function loadEvent(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    // checkInMinutes (DB) wird nicht mehr ausgewertet — das Fenster ist fest (lib/checkin.ts)
    select: { checkInEnabled: true, startAt: true, _count: { select: { matches: true } } },
  });
  return event ? { ...event, drawn: event._count.matches > 0 } : null;
}

/**
 * Selbst einchecken (POST) bzw. wieder auschecken (DELETE) — nur angemeldete Spieler, nur im Fenster.
 * Geht mit dem Website-Login oder mit dem Geräte-Schlüssel von OMA Hub Studio ("Bin bereit" in der App).
 */
async function selfCheckIn(req: NextRequest, eventId: string, checkIn: boolean) {
  const session = await auth();
  const userId = session?.user?.id ?? (await getStudioUser(req))?.id;
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const event = await loadEvent(eventId);
  if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
  const state = checkInState(event, event.drawn);
  if (state === "disabled") return NextResponse.json({ error: "Für dieses Event gibt es keine Bereit-Meldung" }, { status: 400 });
  if (state === "not_yet_open") return NextResponse.json({ error: "„Bin bereit“ ist noch nicht geöffnet" }, { status: 400 });
  if (state === "closed") return NextResponse.json({ error: "Die Bereit-Meldung ist geschlossen — das Turnier wurde bereits ausgelost" }, { status: 400 });

  const registration = await prisma.eventRegistration.findUnique({
    where: { userId_eventId: { userId, eventId } },
    select: { role: true },
  });
  if (!registration || registration.role === "spectator") {
    return NextResponse.json({ error: "Nur angemeldete Spieler können sich bereit melden" }, { status: 403 });
  }
  const updated = await prisma.eventRegistration.update({
    where: { userId_eventId: { userId, eventId } },
    data: { checkedInAt: checkIn ? new Date() : null },
    select: { checkedInAt: true },
  });
  // Gleicher Stand in den Absprachen: "bereit"-Status setzen bzw. zurücknehmen
  await syncReadyStatus(userId, eventId, checkIn).catch(() => {});
  return NextResponse.json(updated);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return selfCheckIn(req, id, true);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return selfCheckIn(req, id, false);
}

/** Admin/Captain: Spieler manuell ein- oder auschecken (jederzeit). Body: { userId, checkedIn } */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const { userId, checkedIn } = await req.json().catch(() => ({}));
  if (typeof userId !== "string" || typeof checkedIn !== "boolean") {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }
  const registration = await prisma.eventRegistration.findUnique({
    where: { userId_eventId: { userId, eventId } },
    select: { role: true },
  });
  if (!registration || registration.role === "spectator") {
    return NextResponse.json({ error: "Nur angemeldete Spieler können eingecheckt werden" }, { status: 400 });
  }
  const updated = await prisma.eventRegistration.update({
    where: { userId_eventId: { userId, eventId } },
    data: { checkedInAt: checkedIn ? new Date() : null },
    select: { checkedInAt: true },
  });
  // Gleicher Stand in den Absprachen wie beim Selbst-Einchecken ("bereit"-Status setzen bzw. zurücknehmen)
  await syncReadyStatus(userId, eventId, checkedIn).catch(() => {});
  return NextResponse.json(updated);
}
