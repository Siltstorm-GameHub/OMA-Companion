import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEventManager } from "@/lib/roles";
import { autoCompletes, CHALLENGE_SELECT, HOLD_MANUAL, holdState } from "@/lib/challenge";

/** Automatischen Abschluss einer Challenge anhalten oder fortsetzen (alle Verwalter). — { action: "hold" | "resume" } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const body = await req.json().catch(() => null) as { action?: unknown } | null;
  if (body?.action !== "hold" && body?.action !== "resume") return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });

  const event = await prisma.event.findUnique({ where: { id: eventId }, select: CHALLENGE_SELECT });
  if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
  if (event.completionData) return NextResponse.json({ error: "Dieses Event ist schon abgeschlossen." }, { status: 409 });
  if (!autoCompletes(event)) return NextResponse.json({ error: "Dieses Event wird nicht automatisch abgeschlossen." }, { status: 409 });
  if (holdState(event.autoCompleteHold).kind === "busy") {
    return NextResponse.json({ error: "Dieses Event wird gerade abgeschlossen. Bitte einen Moment warten." }, { status: 409 });
  }
  // Nur, wenn sich der Stand seit dem Lesen nicht geändert hat (der Abschluss kann gerade begonnen haben)
  const done = await prisma.event.updateMany({
    where: { id: eventId, completionData: null, autoCompleteHold: event.autoCompleteHold },
    data: { autoCompleteHold: body.action === "hold" ? HOLD_MANUAL : null },
  });
  if (done.count === 0) return NextResponse.json({ error: "Der Stand hat sich gerade geändert. Bitte neu laden." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
