import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { HANDLE_KEY } from "@/lib/content/types";

/** Kontoname und Adresse auf den Bildern. Body: { handle, link } */
export async function PATCH(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { handle?: unknown; link?: unknown } | null;
  const handle = typeof body?.handle === "string" ? body.handle.trim().replace(/^@/, "") : "";
  const link = typeof body?.link === "string" ? body.link.trim().replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  if (!/^[\w.]{2,30}$/.test(handle)) return fail("Der Kontoname darf 2 bis 30 Buchstaben, Ziffern, Punkte und Unterstriche haben");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[\w./-]*)?$/i.test(link) || link.length > 36) return fail("Die Adresse sieht nicht richtig aus, zum Beispiel oma-app.de/wir (höchstens 36 Zeichen)");
  const value = JSON.stringify({ handle, link });
  await prisma.botConfig.upsert({ where: { key: HANDLE_KEY }, create: { key: HANDLE_KEY, value }, update: { value } });
  return NextResponse.json({ handle, link });
}
