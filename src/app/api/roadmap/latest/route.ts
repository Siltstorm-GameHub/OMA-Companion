import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { CHANGELOG } from "@/lib/funktionen/changelog";

export const dynamic = "force-dynamic";

/**
 * Jüngste Änderung auf /funktionen (früher Roadmap): neuester Eintrag im Änderungsprotokoll oder neuer
 * "Jetzt in Arbeit"-Punkt. Der Client vergleicht mit seinem letzten Besuch (Punkt an "Funktionen").
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ at: null });
  const newestItem = await prisma.roadmapItem.findFirst({ where: { status: "PLANNED" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  // Einträge gelten ab dem Morgen ihres Tages (Uhrzeit steht nicht im Protokoll)
  const changelogAt = CHANGELOG[0] ? Date.parse(`${CHANGELOG[0].date}T06:00:00Z`) : 0;
  const at = Math.max(changelogAt, newestItem?.createdAt.getTime() ?? 0);
  return NextResponse.json({ at: at > 0 ? new Date(at).toISOString() : null }, { headers: { "Cache-Control": "private, max-age=60" } });
}
