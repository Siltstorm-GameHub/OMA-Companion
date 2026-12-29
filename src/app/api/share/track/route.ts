import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isShareKind, SHARE_ACTIONS, SHARE_TARGETS, SHARE_VARIANTS, type ShareAction } from "@/lib/share-card/kinds";

/**
 * Zählt Teilen (share/download/copy/text) mit dem gewählten Ziel, bei Dialogen mit Auswahl auch Art und Folien, und Besuche über geteilte Links (visit, von ShareVisitTracker).
 * Absichtlich ohne Login nutzbar — Besuche kommen oft von Leuten, die noch kein Konto haben.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: unknown; targetId?: unknown; action?: unknown; variant?: unknown; target?: unknown; pages?: unknown } | null;
  const kind = typeof body?.kind === "string" ? body.kind : "";
  const action = typeof body?.action === "string" ? body.action : "";
  if (!isShareKind(kind) || !(SHARE_ACTIONS as readonly string[]).includes(action)) {
    return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  }
  const targetId = typeof body?.targetId === "string" ? body.targetId.slice(0, 64) : null;
  const variant = (SHARE_VARIANTS as readonly unknown[]).includes(body?.variant) ? body!.variant as string : null;
  const target = (SHARE_TARGETS as readonly unknown[]).includes(body?.target) ? body!.target as string : null;
  const pages = variant && Array.isArray(body?.pages)
    ? body.pages.filter((p): p is string => typeof p === "string" && /^[a-z-]{1,20}$/.test(p)).slice(0, 15).join(",") || null : null;
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
  await prisma.shareCardEvent.create({ data: { kind, targetId, userId, action: action as ShareAction, variant, target, pages } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
