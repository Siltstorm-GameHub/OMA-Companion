import { CHALLENGE_SELECT, reportDeadline } from "@/lib/challenge";
import { isProofExpired } from "@/lib/tournaments/proof-retention";
import { NextRequest, NextResponse } from "next/server";
import { list, del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { resolveStoreId } from "@/lib/blob-store";
import { isRegistrationProofExpired, REGISTRATION_PROOF_PREFIX } from "@/lib/registration-gate";
import {
  PROOF_ORPHAN_MAX_AGE_DAYS,
  PROOF_PREFIX,
  parseScreenshotUrls,
} from "@/lib/tournaments/matchSubmissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

function phaseClosedAt(completionData: string | null): Date | null {
  if (!completionData) return null;
  try {
    const d = JSON.parse(completionData) as { gamePhaseComplete?: boolean; lockedAt?: string };
    if (d.gamePhaseComplete !== true) return null;
    const t = d.lockedAt ? new Date(d.lockedAt) : null;
    return t && !isNaN(t.getTime()) ? t : null;
  } catch {
    return null;
  }
}

/**
 * Löscht Nachweis-Screenshots von Match-Meldungen (Vercel Blob), damit das kostenlose
 * Speicherkontingent nicht vollläuft. Die Meldung selbst (Werte, Status) bleibt erhalten,
 * nur die Bilder verschwinden.
 *
 *  1. PROOF_RETENTION_DAYS_AFTER_PHASE Tage nach Abschluss der aktiven Eventphase
 *  2. spätestens PROOF_RETENTION_DAYS_MAX Tage nach der Meldung (Event nie abgeschlossen) — bei
 *     Zeitraum-Events frühestens PROOF_RETENTION_DAYS_MAX Tage nach dem Event-Ende
 *  3. verwaiste Uploads (hochgeladen, nie abgeschickt) nach PROOF_ORPHAN_MAX_AGE_DAYS Tagen
 *
 * Ebenso die Screenshots von Anmelde-Anfragen (lib/registration-requests.ts): 7 Tage nach dem Event, bei
 * Absage sofort; zurückgezogene, ersetzte und gelöschte Anfragen hinterlassen verwaiste Bilder (Punkt 3).
 *
 * Läuft täglich (siehe vercel.json). Fristen: 7 Tage nach Phasenabschluss, max. 14 Tage (Zeitraum-Events: ab Ende).
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const storeId = resolveStoreId();
  const opts = storeId ? { storeId } : undefined;
  const now = Date.now();

  // 1 + 2: Meldungen mit noch vorhandenen Bildern
  const subs = await prisma.matchResultSubmission.findMany({
    where: { NOT: { screenshotUrls: "[]" } },
    select: { id: true, screenshotUrls: true, createdAt: true, updatedAt: true, match: { select: { event: { select: CHALLENGE_SELECT } } } },
  });
  // Fristen siehe lib/tournaments/proof-retention.ts (bei Zeitraum-Events zählt die Höchstfrist ab Event-Ende)
  const expired = subs.filter((s) => isProofExpired(
    s,
    { startAt: s.match.event.startAt, endAt: s.match.event.endAt, phaseClosedAt: phaseClosedAt(s.match.event.completionData), reportDeadline: reportDeadline(s.match.event) },
    now,
  ));
  // Sammelmeldungen teilen sich einen Screenshot über mehrere Meldungen — ein Bild erst löschen, wenn
  // keine noch nicht abgelaufene Meldung es mehr verwendet
  const expiredIds = new Set(expired.map((s) => s.id));
  const stillUsed = new Set(subs.filter((s) => !expiredIds.has(s.id)).flatMap((s) => parseScreenshotUrls(s.screenshotUrls)));
  const urls = [...new Set(expired.flatMap((s) => parseScreenshotUrls(s.screenshotUrls)))].filter((u) => !stillUsed.has(u));
  if (urls.length) await del(urls, opts);
  if (expired.length) {
    await prisma.matchResultSubmission.updateMany({ where: { id: { in: expired.map((s) => s.id) } }, data: { screenshotUrls: "[]" } });
  }

  // Anmelde-Anfragen: Bilder nach dem Event löschen, die Entscheidung (hasProof) bleibt
  const requests = await prisma.eventRegistrationRequest.findMany({
    where: { NOT: { screenshotUrls: "[]" } },
    select: { id: true, screenshotUrls: true, event: { select: { status: true, startAt: true, endAt: true } } },
  });
  const expiredRequests = requests.filter((r) => isRegistrationProofExpired(r.event, now));
  const requestUrls = expiredRequests.flatMap((r) => parseScreenshotUrls(r.screenshotUrls));
  if (requestUrls.length) await del(requestUrls, opts);
  if (expiredRequests.length) {
    await prisma.eventRegistrationRequest.updateMany({ where: { id: { in: expiredRequests.map((r) => r.id) } }, data: { screenshotUrls: "[]" } });
  }

  // 3: verwaiste Uploads
  const orphanCutoff = new Date(now - PROOF_ORPHAN_MAX_AGE_DAYS * DAY);
  const candidates: string[] = [];
  for (const prefix of [PROOF_PREFIX, REGISTRATION_PROOF_PREFIX]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000, ...(storeId ? { storeId } : {}) });
      for (const b of page.blobs) if (b.uploadedAt < orphanCutoff) candidates.push(b.url);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }

  let orphans = 0;
  for (const url of candidates) {
    const used = url.includes(`/${REGISTRATION_PROOF_PREFIX}`)
      ? await prisma.eventRegistrationRequest.count({ where: { screenshotUrls: { contains: url } } })
      : await prisma.matchResultSubmission.count({ where: { screenshotUrls: { contains: url } } });
    if (used === 0) {
      await del(url, opts);
      orphans++;
    }
  }

  return NextResponse.json({ expiredSubmissions: expired.length, deletedScreenshots: urls.length, deletedRegistrationProofs: requestUrls.length, deletedOrphans: orphans });
}
