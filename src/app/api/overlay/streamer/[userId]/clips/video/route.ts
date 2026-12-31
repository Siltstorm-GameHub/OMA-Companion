import { NextRequest, NextResponse } from "next/server";
import { getStreamerConfig } from "@/lib/overlay-state";
import { getDirectClipVideo } from "@/lib/overlay-clips";

export const dynamic = "force-dynamic";

/**
 * Video-Adresse eines Clips, den das Overlay selbst abspielt (`direct`, siehe lib/overlay-clip-rules.ts).
 * Die Adressen laufen bei Twitch ab — das Overlay fragt deshalb erst kurz vor dem Abspielen.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const token = req.nextUrl.searchParams.get("token");
  const clipId = req.nextUrl.searchParams.get("clip");
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 401 });

  const stored = await getStreamerConfig(userId);
  if (!stored?.token || stored.token !== token) return NextResponse.json({ error: "Invalid token" }, { status: 403 });

  const url = clipId ? await getDirectClipVideo(clipId).catch(() => null) : null;
  if (!url) return NextResponse.json({ error: "Kein Video" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
}
