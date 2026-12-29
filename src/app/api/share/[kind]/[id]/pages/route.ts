import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { eventPages, seriesPages } from "@/lib/share-card/stats-cards";

/** Bilder, Animationen und Beitragstext zu einem Event oder einer Reihe. Der Teilen-Dialog fragt erst beim Öffnen. */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const session = await auth();
  const viewerId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const out = kind === "event" || kind === "result" ? await eventPages(kind, id, viewerId)
    : kind === "series" ? await seriesPages(id, viewerId, new Date()) : null;
  if (!out) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(out, { headers: { "Cache-Control": "private, no-store" } });
}
