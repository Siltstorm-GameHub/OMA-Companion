import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { cleanStockEdit, STOCK, stockHash } from "@/lib/content/autopilot";
import { clearAutoPosts, loadStock, runAutopilot } from "@/lib/content/autopilot-run";
import { instagramTextProblem, openPlaceholders } from "@/lib/content/plan";
import { withKeys } from "@/lib/content/series";

const STALE = "Der Vorrat hat sich geändert. Lade die Seite neu.";
/** Schlüssel im Plan: Anlässe tragen dort zusätzlich das Jahr */
const planned = (key: string) => ({ sourceKey: key.startsWith("anlass:") ? { startsWith: `${key}:` } : key });
const replan = () => runAutopilot().catch(err => console.error("[redaktion] Autopilot nach Änderung am Vorrat", err));

/** Textvorrat freigeben oder streichen. Body: { items: [{ key, hash }], ok: boolean }. Der Hash ist die Fassung, die der Admin gesehen hat. */
export async function POST(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { items?: unknown; ok?: unknown } | null;
  if (!Array.isArray(body?.items) || typeof body.ok !== "boolean" || body.items.length === 0 || body.items.length > 1000) return fail("Nichts ausgewählt");
  const ok = body.ok, current = new Map((await loadStock()).entries.map(e => [e.item.key, stockHash(e.item)]));
  const items = [...new Map((body.items as { key?: unknown; hash?: unknown }[]).map(x => [String(x?.key), String(x?.hash)])).entries()];
  if (items.some(([key, hash]) => current.get(key) !== hash)) return fail(STALE, 409);
  const known = new Set((await prisma.contentStock.findMany({ select: { key: true } })).map(r => r.key));
  await prisma.$transaction([
    ...items.filter(([key]) => known.has(key)).map(([key, hash]) => prisma.contentStock.update({ where: { key }, data: { hash, ok, byId: user.id } })),
    prisma.contentStock.createMany({ data: items.filter(([key]) => !known.has(key)).map(([key, hash]) => ({ key, hash, ok, byId: user.id })), skipDuplicates: true }),
  ]);
  // Gestrichenes verschwindet auch aus dem Plan
  if (!ok) await clearAutoPosts({ OR: items.map(([key]) => planned(key)) });
  await replan();
  return NextResponse.json({ ok: true });
}

/**
 * Texte eines Themas ändern und damit freigeben, oder zur Fassung aus der Sammlung zurück (dann wieder „Neu“).
 * Body: { key, hash, title, slides, caption, hashtags } oder { key, hash, reset: true }. Schon eingeplante Beiträge werden neu angelegt,
 * solange ihre Vorschau noch nicht raus ist.
 */
export async function PATCH(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const base = STOCK.find(i => i.key === body?.key);
  if (!body || !base) return fail("Thema nicht gefunden", 404);
  const now = (await loadStock()).entries.find(e => e.item.key === base.key)!;
  if (stockHash(now.item) !== body.hash) return fail(STALE, 409);
  if (body.reset === true) await prisma.contentStock.deleteMany({ where: { key: base.key } });
  else {
    const edit = cleanStockEdit(base, body);
    if (!edit) return fail("Der Titel fehlt, oder der Aufbau passt nicht. Lade die Seite neu.");
    if (edit.slides.some(s => !Object.values(s.f).some(v => v.trim())) || openPlaceholders(withKeys(edit.slides))) return fail("Ein Bild hat noch keinen richtigen Text.");
    const problem = instagramTextProblem(edit.caption, edit.hashtags);
    if (problem) return fail(problem);
    const data = { hash: stockHash(edit), ok: true, byId: user.id, editJson: JSON.stringify(edit) };
    await prisma.contentStock.upsert({ where: { key: base.key }, create: { key: base.key, ...data }, update: data });
  }
  await clearAutoPosts({ ...planned(base.key), previewedAt: null });
  await replan();
  return NextResponse.json({ ok: true });
}
