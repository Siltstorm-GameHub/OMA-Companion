import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { eventRace, seriesRace } from "@/lib/share-card/stats-cards";

/** Daten für die Animationen im Reel (components/share/ReelPanel.tsx). Ohne User-IDs, Namen wie auf den Bildkarten. */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const session = await auth();
  const viewerId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const race = kind === "series" ? await seriesRace(id, viewerId) : kind === "result" ? await eventRace(id, viewerId) : null;
  if (!race) return NextResponse.json({ error: "Kein Verlauf vorhanden" }, { status: 404 });
  return NextResponse.json(race, { headers: { "Cache-Control": "private, max-age=60" } });
}
