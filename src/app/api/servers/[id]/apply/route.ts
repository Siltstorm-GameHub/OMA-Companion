import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { countOccupiedSlots, notifyServerManagers } from "@/lib/gameservers";
import { dispatchNotification } from "@/lib/notify-dispatch";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const userId = session.user.id;
  const { id: serverId } = await params;
  const body = await req.json().catch(() => ({}));
  const message: string | null = typeof body?.message === "string" ? body.message.trim().slice(0, 500) || null : null;

  const server = await prisma.gameServer.findUnique({ where: { id: serverId } });
  // Bewerben geht auch, während der Server als offline markiert ist — offline heißt nur "läuft gerade nicht".
  if (!server) return NextResponse.json({ error: "Server nicht gefunden" }, { status: 404 });

  const existing = await prisma.serverApplication.findUnique({
    where: { serverId_userId: { serverId, userId } },
  });

  const hasActive = existing && ["pending", "approved", "waitlisted"].includes(existing.status);
  if (hasActive) return NextResponse.json({ error: "Bereits beworben oder freigeschaltet" }, { status: 400 });

  const occupied = await countOccupiedSlots(serverId);
  // Ist der Server voll, landet die Bewerbung auf der Warteliste statt abgelehnt zu werden —
  // sie rückt automatisch zu "pending" auf, sobald eine Freigabe entzogen wird (promoteNextWaitlisted).
  const status = occupied >= server.maxSlots ? "waitlisted" : "pending";

  const application = await prisma.serverApplication.upsert({
    where: { serverId_userId: { serverId, userId } },
    create: { serverId, userId, message, status },
    update: {
      status,
      message,
      adminNote: null,
      decidedAt: null,
      decidedBy: null,
      appliedAt: new Date(),
    },
  });

  if (status === "waitlisted") {
    await dispatchNotification("server_waitlisted", {
      users: [userId],
      placeholders: { "{serverName}": server.name },
    }).catch(() => {});
  } else {
    await notifyServerManagers(server, userId).catch((err) => console.error("[servers] Serverwarte benachrichtigen", err));
  }

  return NextResponse.json(application, { status: 201 });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const userId = session.user.id;
  const { id: serverId } = await params;

  await prisma.serverApplication.deleteMany({
    where: { serverId, userId, status: { in: ["pending", "waitlisted"] } },
  });

  return NextResponse.json({ ok: true });
}
