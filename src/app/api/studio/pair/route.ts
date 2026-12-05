import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PAIRING_MINUTES, cleanDeviceName, formatCode, newPairingCode, newSecret, sha256 } from "@/lib/studio/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/studio/pair — die Desktop-App fordert einen Kopplungs-Code an (ohne Login).
 * Body: { deviceName?: string }. Antwort: { pairingId, secret, code, expiresAt, verifyUrl }.
 * Das Geheimnis braucht die App zum Abholen des Schlüssels (poll); der Code allein reicht dafür nicht.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { deviceName?: unknown } | null;
  const secret = newSecret();
  const expiresAt = new Date(Date.now() + PAIRING_MINUTES * 60 * 1000);

  // Alte, abgelaufene Kopplungen nebenbei aufräumen
  await prisma.studioPairing.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }).catch(() => {});

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newPairingCode();
    try {
      const p = await prisma.studioPairing.create({
        data: { code, secretHash: sha256(secret), deviceName: cleanDeviceName(body?.deviceName), expiresAt },
      });
      return NextResponse.json(
        {
          pairingId: p.id,
          secret,
          code: formatCode(code),
          expiresAt: expiresAt.toISOString(),
          verifyUrl: `${req.nextUrl.origin}/profile/overlay/studio?code=${formatCode(code)}`,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      // Code zufällig schon vergeben → neuer Versuch
    }
  }
  return NextResponse.json({ error: "Bitte gleich noch einmal versuchen" }, { status: 503 });
}
