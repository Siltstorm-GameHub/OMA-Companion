import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { SharePagesResponse } from "@/lib/share-card/kinds";
import { eventPages, seriesPages } from "@/lib/share-card/stats-cards";

/** Welche Bilder es zu einem Event oder einer Reihe zum Teilen gibt. Der Teilen-Dialog fragt erst beim Öffnen. */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const session = await auth();
  const viewerId = (session?.user as { id?: string } | undefined)?.id ?? null;
  let out: SharePagesResponse = { pages: [], race: false };
  if (kind === "event" || kind === "result") out = { pages: await eventPages(kind, id, viewerId), race: false };
  else if (kind === "series") out = await seriesPages(id, viewerId, new Date());
  return NextResponse.json(out, { headers: { "Cache-Control": "private, no-store" } });
}
