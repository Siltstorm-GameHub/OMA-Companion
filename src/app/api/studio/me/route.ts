import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { allyInStreams } from "@/lib/ally-stream";
import { studioOverview } from "@/lib/studio/overview";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/studio/me — für die verbundene Desktop-App: wer bin ich, meine Events, meine offenen Matches. */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  // ally: darf die Kamera in der Desktop-App ALLY statt der Person zeigen? Gleiche Freigabe wie im Stream-Overlay
  const [overview, ally] = await Promise.all([studioOverview(user, req.nextUrl.origin), allyInStreams(user.id).catch(() => false)]);
  return NextResponse.json(
    { user: { name: user.name || user.username, image: user.image }, ally, ...overview },
    { headers: NO_STORE },
  );
}

/** DELETE /api/studio/me — die App trennt sich selbst (Schlüssel wird ungültig). */
export async function DELETE(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  await prisma.studioDevice.deleteMany({ where: { id: user.studioDeviceId } });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
