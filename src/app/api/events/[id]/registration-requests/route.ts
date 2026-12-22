import { NextRequest, NextResponse } from "next/server";
import { requireEventManager } from "@/lib/roles";
import { decideRequests, type RequestAction } from "@/lib/registration-requests";

const ACTIONS: RequestAction[] = ["approve", "reject", "needs_proof"];

/**
 * POST { userIds: string[], action: "approve" | "reject" | "needs_proof", note?: string } — Verwalter
 * entscheiden über offene Anmeldungen (Reiter "Teilnehmer"). Einzeln oder mehrere auf einmal.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireEventManager(id);
  const body = await req.json().catch(() => null) as { userIds?: unknown; action?: unknown; note?: unknown } | null;
  const userIds = Array.isArray(body?.userIds) ? [...new Set(body.userIds.filter((v): v is string => typeof v === "string"))].slice(0, 200) : [];
  const action = ACTIONS.find(a => a === body?.action);
  if (!userIds.length || !action) return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  return NextResponse.json(await decideRequests(id, userIds, action, typeof body?.note === "string" ? body.note : null, user.id));
}
