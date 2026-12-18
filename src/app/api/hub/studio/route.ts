import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { buildStudioFeed, pickLatestSetup, pickVisionFiles } from "@/lib/hub/studio-feed";

/**
 * Öffentliche "Community-Datei" für die Desktop-App OMA Hub Studio (kein Login nötig).
 * Inhalt und Format: siehe lib/hub/studio-feed.ts.
 *
 * Die App fragt alle 30 Minuten pro Nutzer ab — die Antwort wird deshalb 10 Minuten im
 * Vercel-CDN gehalten, damit fast keine Function-Aufrufe entstehen.
 */
export const dynamic = "force-dynamic";
// Beim ersten Abruf einer neuen Setup-Datei wird einmalig deren SHA-256 berechnet (Datei ~130 MB)
export const maxDuration = 60;

const MAX_GAMES = 1500;

/** SHA-256 der Setup-Datei einmal berechnen und speichern — die App prüft damit den Download */
async function ensureSha256(id: string, fileUrl: string): Promise<string | null> {
  try {
    const res = await fetch(fileUrl, { cache: "no-store" });
    if (!res.ok || !res.body) return null;
    const hash = createHash("sha256");
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
    }
    const sha256 = hash.digest("hex");
    await prisma.hubDownload.update({ where: { id }, data: { sha256 } });
    return sha256;
  } catch (err) {
    console.error("[hub/studio] SHA-256 der Setup-Datei fehlgeschlagen", err);
    return null;
  }
}

export async function GET(req: NextRequest) {
  const [downloads, games, visionDownloads] = await Promise.all([
    prisma.hubDownload.findMany({
      where: { published: true, category: "setup" },
      select: { id: true, title: true, description: true, version: true, fileName: true, fileSize: true, fileUrl: true, sha256: true, createdAt: true },
    }),
    prisma.game.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ inCount: "desc" }, { name: "asc" }],
      take: MAX_GAMES,
      select: { slug: true, name: true, aliases: true, steamAppId: true, coverUrl: true, inCount: true, wishCount: true },
    }),
    // Optionales Bild-Modell der App (Dateiname entscheidet, siehe VISION_FILE_PATTERN)
    prisma.hubDownload.findMany({
      where: { published: true, OR: [{ fileName: { endsWith: ".gguf", mode: "insensitive" } }, { fileName: { startsWith: "llama-", mode: "insensitive" } }] },
      select: { id: true, fileName: true, fileSize: true, createdAt: true },
      take: 50,
    }),
  ]);

  const setup = pickLatestSetup(downloads);
  if (setup && !setup.sha256) setup.sha256 = await ensureSha256(setup.id, setup.fileUrl);

  const feed = buildStudioFeed({ origin: req.nextUrl.origin, setup, games, vision: pickVisionFiles(visionDownloads) });
  return NextResponse.json(feed, {
    headers: {
      // ohne Prüfsumme nicht lange cachen, damit sie beim nächsten Abruf nachgereicht wird
      "Cache-Control": setup && !setup.sha256
        ? "public, s-maxage=60"
        : "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
