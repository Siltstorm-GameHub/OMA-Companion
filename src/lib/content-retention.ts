// Aufräum-Job für Community-Inhalte — Fristen und Ausnahmen siehe lib/content-retention-rules.ts.
// Aufgerufen täglich von /api/cron/content-cleanup. Erst wird die Datenbank aufgeräumt, dann die
// Dateien im Blob-Speicher; eine Datei wird nur gelöscht, wenn kein verbliebener Datensatz sie noch nutzt.

import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { resolveStoreId } from "@/lib/blob-store";
import { deleteDiscordMessage } from "@/lib/discord-rest";
import {
  BOARD_RETENTION_DAYS,
  isDeletableBlobUrl,
  isEventCommentExpired,
  isEventMediaExpired,
  isSeriesCoverExpired,
} from "@/lib/content-retention-rules";

const DAY = 24 * 60 * 60 * 1000;

async function deleteBlobUrls(urls: string[]): Promise<number> {
  const list = [...new Set(urls.filter((u) => isDeletableBlobUrl(u)))];
  if (list.length === 0) return 0;
  const storeId = resolveStoreId();
  for (let i = 0; i < list.length; i += 500) {
    await del(list.slice(i, i + 500), storeId ? { storeId } : undefined);
  }
  return list.length;
}

// ── Community-Board ──────────────────────────────────────────────────────────

/**
 * Veröffentlichte Beiträge (Berichte, Bild-/Clip-Beiträge, Werbung) werden nach 60 Tagen komplett gelöscht:
 * Beitrag, Kommentare, Stimmen, Umfrage, Versionen, Ergänzungen und die Bilder/Clips des Beitrags.
 * Bilder/Clips, die nur in der Mediathek liegen, gehen ebenfalls nach 60 Tagen.
 * Ausnahme: ein Bild, das ein noch nicht abgelaufener Beitrag als Titelbild oder im Text nutzt, bleibt.
 * Entwürfe und geplante Beiträge bleiben unangetastet.
 */
export async function cleanupBoardContent(now = Date.now()) {
  const cutoff = new Date(now - BOARD_RETENTION_DAYS * DAY);

  const expiredReports = await prisma.jobReport.findMany({
    where: { isDraft: false, publishedAt: { lt: cutoff } },
    select: { id: true, media: { select: { id: true, url: true, posterUrl: true } } },
  });
  const looseAssets = await prisma.jobMediaAsset.findMany({
    where: { reportId: null, createdAt: { lt: cutoff } },
    select: { id: true, url: true, posterUrl: true },
  });
  if (expiredReports.length === 0 && looseAssets.length === 0) {
    return { deletedReports: 0, deletedAssets: 0, deletedBlobs: 0 };
  }

  // Was die verbleibenden Beiträge noch nutzen (Titelbild per ID, eingebettete Bilder per URL im Text)
  const keptReports = await prisma.jobReport.findMany({
    where: { OR: [{ isDraft: true }, { publishedAt: { gte: cutoff } }] },
    select: { coverAssetId: true, bodyMarkdown: true },
  });
  const coverIds = new Set(keptReports.map((r) => r.coverAssetId).filter(Boolean));
  const keptText = keptReports.map((r) => r.bodyMarkdown).join("\n");
  const stillUsed = (a: { id: string; url: string }) => coverIds.has(a.id) || keptText.includes(a.url);

  const candidates = [...expiredReports.flatMap((r) => r.media), ...looseAssets];
  const assetsToDelete = candidates.filter((a) => !stillUsed(a));
  const reportIds = expiredReports.map((r) => r.id);
  const assetIds = assetsToDelete.map((a) => a.id);

  await prisma.$transaction([
    prisma.communityBoardComment.deleteMany({
      where: { OR: [{ entityType: "report", entityId: { in: reportIds } }, { entityType: "asset", entityId: { in: assetIds } }] },
    }),
    // Abgelaufene Bilder, die noch als Titelbild abgelaufener Beiträge eingetragen sind, vorher lösen
    prisma.jobReport.updateMany({ where: { coverAssetId: { in: assetIds } }, data: { coverAssetId: null } }),
    prisma.jobMediaAsset.deleteMany({ where: { id: { in: assetIds } } }),
    // Stimmen, Umfrage, Versionen und Ergänzungen löscht die Datenbank mit (onDelete: Cascade);
    // weiter genutzte Bilder verlieren nur den Beitragsbezug (onDelete: SetNull) und bleiben in der Mediathek
    prisma.jobReport.deleteMany({ where: { id: { in: reportIds } } }),
  ]);

  // Dateien nur löschen, wenn kein verbliebenes Asset dieselbe Datei nutzt
  const urls = assetsToDelete.flatMap((a) => [a.url, a.posterUrl]).filter((u): u is string => !!u);
  const referenced = urls.length
    ? await prisma.jobMediaAsset.findMany({
        where: { OR: [{ url: { in: urls } }, { posterUrl: { in: urls } }] },
        select: { url: true, posterUrl: true },
      })
    : [];
  const referencedUrls = new Set(referenced.flatMap((a) => [a.url, a.posterUrl]));
  const deletedBlobs = await deleteBlobUrls(urls.filter((u) => !referencedUrls.has(u) && !keptText.includes(u)));

  return { deletedReports: reportIds.length, deletedAssets: assetIds.length, deletedBlobs };
}

// ── Event-Kommentare ─────────────────────────────────────────────────────────

/** Event-Kommentare (samt Reaktionen und Lesestand) 7 Tage nach Abschluss des Events löschen. */
export async function cleanupEventComments(now = Date.now()) {
  const events = await prisma.event.findMany({
    where: { OR: [{ comments: { some: {} } }, { commentReads: { some: {} } }] },
    select: { id: true, status: true, startAt: true, endAt: true, completedAt: true },
  });
  const eventIds = events.filter((e) => isEventCommentExpired(e, now)).map((e) => e.id);
  if (eventIds.length === 0) return { events: 0, deletedComments: 0 };

  // Angepinnte, nach Discord gespiegelte Nachrichten dort mit entfernen
  const mirrored = await prisma.eventComment.findMany({
    where: { eventId: { in: eventIds }, discordChannelId: { not: null }, discordMessageId: { not: null } },
    select: { discordChannelId: true, discordMessageId: true },
  });
  for (const m of mirrored) {
    await deleteDiscordMessage(m.discordChannelId!, m.discordMessageId!).catch(() => {});
  }

  const [deleted] = await prisma.$transaction([
    prisma.eventComment.deleteMany({ where: { eventId: { in: eventIds } } }), // Reaktionen: onDelete Cascade
    prisma.eventCommentRead.deleteMany({ where: { eventId: { in: eventIds } } }),
  ]);
  return { events: eventIds.length, deletedComments: deleted.count };
}

// ── Event-Titelbilder und Event-Clips ────────────────────────────────────────

/**
 * Eigene Titelbilder (Blob-Ordner event-cover/) von Events 60 Tage nach Event-Ende entfernen — nicht, solange
 * die Reihe des Events aktiv ist. Reihen-Titelbilder 60 Tage nach dem Archivieren. Das Event zeigt danach
 * wieder das Spiel-Cover. Vorlagen-Bilder (keine Blob-Dateien) bleiben stehen.
 */
export async function cleanupEventCovers(now = Date.now()) {
  const [events, seriesList] = await Promise.all([
    prisma.event.findMany({
      where: { coverImageUrl: { not: null } },
      select: { id: true, coverImageUrl: true, status: true, startAt: true, endAt: true, completedAt: true, series: { select: { status: true } } },
    }),
    prisma.eventSeries.findMany({
      where: { coverImageUrl: { not: null } },
      select: { id: true, coverImageUrl: true, status: true, archivedAt: true },
    }),
  ]);

  const expiredEvents = events.filter(
    (e) => isDeletableBlobUrl(e.coverImageUrl, "event-cover/") && isEventMediaExpired(e, e.series?.status === "active", now),
  );
  const expiredSeries = seriesList.filter((s) => isDeletableBlobUrl(s.coverImageUrl, "event-cover/") && isSeriesCoverExpired(s, now));
  if (expiredEvents.length === 0 && expiredSeries.length === 0) return { events: 0, series: 0, deletedBlobs: 0 };

  await prisma.$transaction([
    prisma.event.updateMany({ where: { id: { in: expiredEvents.map((e) => e.id) } }, data: { coverImageUrl: null } }),
    prisma.eventSeries.updateMany({ where: { id: { in: expiredSeries.map((s) => s.id) } }, data: { coverImageUrl: null } }),
  ]);

  // Dasselbe Bild kann an weiteren Events/Reihen hängen (z. B. neue Saison) — dann bleibt die Datei
  const urls = [...expiredEvents.map((e) => e.coverImageUrl!), ...expiredSeries.map((s) => s.coverImageUrl!)];
  const [usedByEvents, usedBySeries] = await Promise.all([
    prisma.event.findMany({ where: { coverImageUrl: { in: urls } }, select: { coverImageUrl: true } }),
    prisma.eventSeries.findMany({ where: { coverImageUrl: { in: urls } }, select: { coverImageUrl: true } }),
  ]);
  const used = new Set([...usedByEvents, ...usedBySeries].map((x) => x.coverImageUrl));
  const deletedBlobs = await deleteBlobUrls(urls.filter((u) => !used.has(u)));

  return { events: expiredEvents.length, series: expiredSeries.length, deletedBlobs };
}

/**
 * Eingereichte Event-Clips (Twitch-Links) 60 Tage nach Event-Ende löschen — außer der Clip wurde
 * Clip des Monats bzw. Clip des Jahres oder steht in einer noch laufenden Abstimmung.
 */
export async function cleanupEventClips(now = Date.now()) {
  const subs = await prisma.eventClipSubmission.findMany({
    select: { id: true, clipUrl: true, event: { select: { status: true, startAt: true, endAt: true, completedAt: true } } },
  });
  const expired = subs.filter((s) => isEventMediaExpired(s.event, false, now));
  if (expired.length === 0) return { deletedClips: 0 };

  const [monthly, yearly] = await Promise.all([
    prisma.monthlyClipContest.findMany({ select: { status: true, winnerNominationIds: true } }),
    prisma.yearlyClipContest.findMany({ select: { status: true, nominationIds: true, winnerNominationIds: true } }),
  ]);
  const protectedNominationIds = [
    ...monthly.flatMap((c) => c.winnerNominationIds),
    ...yearly.flatMap((c) => (c.status === "voting" ? c.nominationIds : c.winnerNominationIds)),
  ];
  const protectedNominations = await prisma.clipNomination.findMany({
    where: { OR: [{ id: { in: protectedNominationIds } }, { contest: { status: "voting" } }] },
    select: { clipUrl: true },
  });
  const norm = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();
  const protectedUrls = new Set(protectedNominations.map((n) => norm(n.clipUrl)));

  const ids = expired.filter((s) => !protectedUrls.has(norm(s.clipUrl))).map((s) => s.id);
  if (ids.length) await prisma.eventClipSubmission.deleteMany({ where: { id: { in: ids } } });
  return { deletedClips: ids.length };
}
