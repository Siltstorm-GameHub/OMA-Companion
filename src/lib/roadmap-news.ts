/**
 * Neuigkeiten auf der Roadmap (RoadmapNews): Bugfixes, Updates, Infos des Teams.
 * Bewusst ohne Benachrichtigung — kleine Meldungen sollen niemanden anpingen; sie lassen nur den
 * "Neu"-Punkt an der Roadmap leuchten (latestRoadmapChange).
 */

import { prisma } from "./prisma";
import {
  isRoadmapNewsKind,
  ROADMAP_NEWS_BODY_MAX,
  ROADMAP_NEWS_MAX_IMAGES,
  ROADMAP_NEWS_SUMMARY_MAX,
  type RoadmapNewsDTO,
  type RoadmapNewsKind,
} from "./roadmap-news-shared";

const BLOB_IMAGE_HOST = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

type Result<T = object> = ({ ok: true } & T) | { error: string };

export async function listRoadmapNews(take = 150): Promise<RoadmapNewsDTO[]> {
  const rows = await prisma.roadmapNews.findMany({
    orderBy: { createdAt: "desc" }, take,
    include: { author: { select: { username: true, name: true } } },
  });
  const itemIds = [...new Set(rows.map((r) => r.itemId).filter((x): x is string => !!x))];
  const items = itemIds.length > 0
    ? await prisma.roadmapItem.findMany({ where: { id: { in: itemIds } }, select: { id: true, title: true } })
    : [];
  return rows.map((r) => ({
    id: r.id,
    kind: isRoadmapNewsKind(r.kind) ? r.kind : "info",
    summary: r.summary,
    bodyMarkdown: r.bodyMarkdown,
    imageUrls: r.imageUrls,
    item: items.find((i) => i.id === r.itemId) ?? null,
    author: r.author.username ?? r.author.name ?? "Team",
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Eingaben prüfen/säubern. partial = PATCH (nur übergebene Felder). */
export async function cleanRoadmapNews(data: Record<string, unknown>, partial: boolean) {
  const out: { kind?: RoadmapNewsKind; summary?: string; bodyMarkdown?: string | null; imageUrls?: string[]; itemId?: string | null } = {};
  if (data.kind !== undefined || !partial) {
    if (!isRoadmapNewsKind(data.kind)) return { error: "Ungültige Art" } as const;
    out.kind = data.kind;
  }
  if (data.summary !== undefined || !partial) {
    out.summary = String(data.summary ?? "").trim().slice(0, ROADMAP_NEWS_SUMMARY_MAX);
    if (!out.summary) return { error: "Kurztext fehlt" } as const;
  }
  if (data.bodyMarkdown !== undefined || !partial) {
    out.bodyMarkdown = String(data.bodyMarkdown ?? "").trim().slice(0, ROADMAP_NEWS_BODY_MAX) || null;
  }
  if (data.imageUrls !== undefined || !partial) {
    out.imageUrls = Array.isArray(data.imageUrls)
      ? data.imageUrls.filter((u): u is string => typeof u === "string" && BLOB_IMAGE_HOST.test(u)).slice(0, ROADMAP_NEWS_MAX_IMAGES)
      : [];
  }
  if (data.itemId !== undefined || !partial) {
    const id = typeof data.itemId === "string" && data.itemId ? data.itemId : null;
    if (id && !(await prisma.roadmapItem.findUnique({ where: { id }, select: { id: true } }))) {
      return { error: "Roadmap-Punkt nicht gefunden" } as const;
    }
    out.itemId = id;
  }
  return out;
}

export async function createRoadmapNews(actorId: string, data: Record<string, unknown>): Promise<Result<{ id: string }>> {
  const c = await cleanRoadmapNews(data, false);
  if ("error" in c) return { error: c.error as string };
  const row = await prisma.roadmapNews.create({
    data: {
      kind: c.kind!, summary: c.summary!, bodyMarkdown: c.bodyMarkdown ?? null,
      imageUrls: c.imageUrls ?? [], itemId: c.itemId ?? null, authorId: actorId,
    },
  });
  return { ok: true, id: row.id };
}

export async function updateRoadmapNews(id: string, data: Record<string, unknown>): Promise<Result> {
  const c = await cleanRoadmapNews(data, true);
  if ("error" in c) return { error: c.error as string };
  const res = await prisma.roadmapNews.update({ where: { id }, data: c }).catch(() => null);
  return res ? { ok: true } : { error: "Meldung nicht gefunden" };
}

export async function deleteRoadmapNews(id: string): Promise<Result> {
  await prisma.roadmapNews.delete({ where: { id } }).catch(() => null);
  return { ok: true };
}
