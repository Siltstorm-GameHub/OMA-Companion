import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";

const LATER_DAYS = 14;

/** Vorschlag verwerfen, zwei Wochen zurückstellen oder wieder anzeigen. Body: { key, action: "weg" | "spaeter" | "zurueck" } */
export async function POST(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { key?: unknown; action?: unknown } | null;
  const key = body?.key;
  if (typeof key !== "string" || !/^(event|rueckblick|gratis|liste|geburtstag|anlass|thema):.{1,190}$/.test(key)) return fail("Vorschlag nicht gefunden");
  if (body?.action === "zurueck") await prisma.contentIdeaChoice.deleteMany({ where: { key } });
  else if (body?.action === "weg" || body?.action === "spaeter") {
    const until = body.action === "weg" ? null : new Date(Date.now() + LATER_DAYS * 86_400_000);
    await prisma.contentIdeaChoice.upsert({ where: { key }, create: { key, until }, update: { until } });
  } else return fail("Unbekannte Aktion");
  return NextResponse.json({ ok: true });
}
