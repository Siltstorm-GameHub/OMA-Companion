import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { seriesRace } from "@/lib/share-card/stats-cards";

/** Daten für den animierten Verlauf im Reel (components/share/ReelPanel.tsx). Ohne User-IDs, Namen wie auf den Bildkarten. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const viewerId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const race = await seriesRace((await params).id, viewerId);
  if (!race) return NextResponse.json({ error: "Kein Verlauf vorhanden" }, { status: 404 });
  return NextResponse.json(race, { headers: { "Cache-Control": "private, max-age=60" } });
}
