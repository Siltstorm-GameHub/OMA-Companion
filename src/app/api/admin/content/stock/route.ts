import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { STOCK, stockHash } from "@/lib/content/autopilot";
import { clearAutoPosts, runAutopilot } from "@/lib/content/autopilot-run";

/** Textvorrat freigeben oder streichen. Body: { items: [{ key, hash }], ok: boolean }. Der Hash ist die Fassung, die der Admin gesehen hat. */
export async function POST(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { items?: unknown; ok?: unknown } | null;
  if (!Array.isArray(body?.items) || typeof body.ok !== "boolean" || body.items.length === 0 || body.items.length > 1000) return fail("Nichts ausgewählt");
  const ok = body.ok, byKey = new Map(STOCK.map(i => [i.key, i]));
  const items = [...new Map((body.items as { key?: unknown; hash?: unknown }[]).map(x => [String(x?.key), String(x?.hash)])).entries()];
  if (items.some(([key, hash]) => { const i = byKey.get(key); return !i || stockHash(i) !== hash; })) return fail("Der Vorrat hat sich geändert. Lade die Seite neu.", 409);
  await prisma.$transaction([
    prisma.contentStock.deleteMany({ where: { key: { in: items.map(([key]) => key) } } }),
    prisma.contentStock.createMany({ data: items.map(([key, hash]) => ({ key, hash, ok, byId: user.id })) }),
  ]);
  // Gestrichenes verschwindet auch aus dem Plan. Anlässe tragen dort zusätzlich das Jahr.
  if (!ok) await clearAutoPosts({ OR: items.map(([key]) => ({ sourceKey: key.startsWith("anlass:") ? { startsWith: `${key}:` } : key })) });
  await runAutopilot().catch(err => console.error("[redaktion] Autopilot nach Freigabe", err));
  return NextResponse.json({ ok: true });
}
