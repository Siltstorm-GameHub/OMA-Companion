import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { loadClipCards } from "@/lib/board-clips";

/** Clip-Karte zu einem Verweis (lib/clip-ref.ts) — Vorschau im Verfassen-Feld bei "Beitrag zum Clip". */
export async function GET(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { ref } = await params;
  const clip = (await loadClipCards([ref])).get(ref) ?? null;
  if (!clip) return NextResponse.json({ error: "Clip nicht gefunden" }, { status: 404 });
  return NextResponse.json({ clip });
}
