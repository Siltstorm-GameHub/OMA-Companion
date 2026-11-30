import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TOKEN_PREFIX, newSecret, sameHash, sha256 } from "@/lib/studio/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/studio/pair/poll — die App fragt (alle paar Sekunden), ob ihr Code bestätigt wurde.
 * Body: { pairingId, secret }. Antwort: { status: "pending" | "denied" | "expired" }
 * oder einmalig { status: "approved", token, user } — danach ist die Kopplung verbraucht.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { pairingId?: unknown; secret?: unknown } | null;
  if (typeof body?.pairingId !== "string" || typeof body?.secret !== "string") {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }
  const headers = { "Cache-Control": "no-store" };
  const p = await prisma.studioPairing.findUnique({ where: { id: body.pairingId } });
  if (!p || !sameHash(p.secretHash, sha256(body.secret))) {
    return NextResponse.json({ error: "Kopplung nicht gefunden" }, { status: 404, headers });
  }
  if (p.status === "denied") return NextResponse.json({ status: "denied" }, { headers });
  if (p.status === "claimed") return NextResponse.json({ status: "expired" }, { headers });
  if (p.status === "pending") {
    return NextResponse.json({ status: p.expiresAt < new Date() ? "expired" : "pending" }, { headers });
  }

  // approved: Schlüssel genau einmal ausgeben (atomar beanspruchen)
  const claimed = await prisma.studioPairing.updateMany({ where: { id: p.id, status: "approved" }, data: { status: "claimed" } });
  if (claimed.count !== 1 || !p.userId) return NextResponse.json({ status: "expired" }, { headers });

  const token = newSecret(TOKEN_PREFIX);
  await prisma.studioDevice.create({ data: { userId: p.userId, name: p.deviceName, tokenHash: sha256(token) } });
  const user = await prisma.user.findUnique({ where: { id: p.userId }, select: { name: true, username: true, image: true } });
  return NextResponse.json({ status: "approved", token, user }, { headers });
}
