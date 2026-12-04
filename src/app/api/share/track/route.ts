import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isShareKind, SHARE_ACTIONS, type ShareAction } from "@/lib/share-card/kinds";

/**
 * Zählt Teilen (share/download/copy) und Besuche über geteilte Links (visit, von ShareVisitTracker).
 * Absichtlich ohne Login nutzbar — Besuche kommen oft von Leuten, die noch kein Konto haben.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: unknown; targetId?: unknown; action?: unknown } | null;
  const kind = typeof body?.kind === "string" ? body.kind : "";
  const action = typeof body?.action === "string" ? body.action : "";
  if (!isShareKind(kind) || !(SHARE_ACTIONS as readonly string[]).includes(action)) {
    return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  }
  const targetId = typeof body?.targetId === "string" ? body.targetId.slice(0, 64) : null;
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
  await prisma.shareCardEvent.create({ data: { kind, targetId, userId, action: action as ShareAction } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
