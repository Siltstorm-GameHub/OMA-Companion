import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { cleanChannels, HANDLE_KEY } from "@/lib/content/types";

/** Kontoname und Adresse auf den Bildern, übliche Kanäle. Body: { handle, link, channels } */
export async function PATCH(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { handle?: unknown; link?: unknown; channels?: unknown } | null;
  const handle = typeof body?.handle === "string" ? body.handle.trim().replace(/^@/, "") : "";
  const link = typeof body?.link === "string" ? body.link.trim().replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  if (!/^[\w.]{2,30}$/.test(handle)) return fail("Der Kontoname darf 2 bis 30 Buchstaben, Ziffern, Punkte und Unterstriche haben");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[\w./-]*)?$/i.test(link) || link.length > 36) return fail("Die Adresse sieht nicht richtig aus, zum Beispiel oma-app.de/wir (höchstens 36 Zeichen)");
  const channels = cleanChannels(body?.channels);
  if (!channels.length) return fail("Wähle mindestens einen Kanal");
  const value = JSON.stringify({ handle, link, channels });
  await prisma.botConfig.upsert({ where: { key: HANDLE_KEY }, create: { key: HANDLE_KEY, value }, update: { value } });
  return NextResponse.json({ handle, link, channels });
}
