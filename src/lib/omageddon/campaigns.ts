// ============================================
// OMAgeddon — Workshop: Kampagnen speichern, veröffentlichen und laden
// ============================================
// Admins bearbeiten einen Entwurf. Beim Veröffentlichen entsteht eine neue Fassung, die sich nie mehr ändert, damit der
// Server laufende Läufe nachspielen kann. Alles, was von außen kommt, geht vorher durch cleanCampaign.
// Später sollen auch Mitglieder Kampagnen bauen. Kommen darin Figuren vor, hinter denen echte Mitglieder stehen, müssen
// diese (oder ein Admin) vor dem Veröffentlichen zustimmen: eigener Status zwischen „entwurf“ und „offen“.

import { getCommunityUnlocks } from "@/lib/game-goals/service";
import { prisma } from "@/lib/prisma";
import { allyStage } from "./ally-stage";
import { campaignPrint, campaignProblems, cleanCampaign, LIMITS, newCampaign, readCampaign, type Campaign, type CampaignLength, type Story } from "./campaign";
import type { Failure } from "./service";
import { getStoryEvents } from "./story-events";

export type CampaignStatus = "entwurf" | "offen" | "zurueckgezogen";
/** So viele Kampagnen gibt es höchstens, damit Listen und Datenbank klein bleiben */
export const MAX_CAMPAIGNS = 100;

const MISSING: Failure = { error: "Diese Kampagne gibt es nicht.", status: 404 };
const STALE: Failure = { error: "Jemand anderes hat diese Kampagne inzwischen geändert. Lade die Seite neu, bevor du weitermachst.", status: 409 };

// ── Für alle ──

export async function getStoryVersion(id: string, version: number): Promise<Story | null> {
  const row = await prisma.omageddonCampaignVersion.findUnique({ where: { campaignId_version: { campaignId: id, version } } });
  return row && { id, version, campaign: readCampaign(row.dataJson) };
}

export async function getOpenStory(id: string): Promise<Story | null> {
  const row = await prisma.omageddonCampaign.findUnique({ where: { id }, select: { status: true, version: true } });
  return row?.status === "offen" ? getStoryVersion(id, row.version) : null;
}

/** Alle veröffentlichten Kampagnen, die neueste zuerst. Seiten nehmen die zwischengespeicherte Fassung (stories-cache.ts) */
export async function listOpenStories(): Promise<Story[]> {
  const rows = await prisma.omageddonCampaign.findMany({ where: { status: "offen" }, orderBy: [{ publishedAt: "desc" }], select: { id: true, version: true } });
  if (!rows.length) return [];
  const versions = await prisma.omageddonCampaignVersion.findMany({ where: { OR: rows.map((r) => ({ campaignId: r.id, version: r.version })) } });
  return rows.flatMap((r) => { const v = versions.find((x) => x.campaignId === r.id); return v ? [{ id: r.id, version: r.version, campaign: readCampaign(v.dataJson) }] : []; });
}

// ── Workshop ──

export interface CampaignRow { id: string; title: string; status: CampaignStatus; version: number; updatedAt: Date; publishedAt: Date | null; author: string | null; campaign: Campaign; /** Schon veröffentlicht, aber seitdem geändert */ changed: boolean }

export async function listCampaigns(): Promise<CampaignRow[]> {
  const rows = await prisma.omageddonCampaign.findMany({ orderBy: [{ updatedAt: "desc" }], take: MAX_CAMPAIGNS, select: { id: true, title: true, status: true, version: true, updatedAt: true, publishedAt: true, draftJson: true, author: { select: { username: true, name: true } } } });
  const out = rows.filter((r) => r.version > 0);
  const live = out.length ? await prisma.omageddonCampaignVersion.findMany({ where: { OR: out.map((r) => ({ campaignId: r.id, version: r.version })) } }) : [];
  return rows.map(({ author, status, draftJson, ...r }) => {
    const campaign = readCampaign(draftJson), v = live.find((x) => x.campaignId === r.id);
    return { ...r, status: status as CampaignStatus, author: author?.username ?? author?.name ?? null, campaign, changed: !!v && campaignPrint(readCampaign(v.dataJson)) !== campaignPrint(campaign) };
  });
}

export interface Draft { id: string; status: CampaignStatus; version: number; /** Stand, auf dem die Bearbeitung beruht */ stamp: string; campaign: Campaign; /** Weicht der Entwurf von dem ab, was Mitglieder spielen? */ changed: boolean; /** Fingerabdruck der letzten Fassung */ livePrint: string | null }

export async function getDraft(id: string): Promise<Draft | null> {
  const row = await prisma.omageddonCampaign.findUnique({ where: { id } });
  if (!row) return null;
  const live = row.version > 0 ? await getStoryVersion(id, row.version) : null, campaign = readCampaign(row.draftJson);
  return { id, status: row.status as CampaignStatus, version: row.version, stamp: row.updatedAt.toISOString(), campaign, changed: !live || JSON.stringify(live.campaign) !== JSON.stringify(campaign), livePrint: live && campaignPrint(live.campaign) };
}

/** `from`: Vorlage. Das verknüpfte Event bleibt beim Original */
export async function createCampaign(authorId: string, title: string, length: CampaignLength, from?: Campaign): Promise<{ id: string } | Failure> {
  if ((await prisma.omageddonCampaign.count({ where: {} })) >= MAX_CAMPAIGNS) return { error: `Mehr als ${MAX_CAMPAIGNS} Kampagnen gehen nicht. Lösch zuerst alte Entwürfe.`, status: 409 };
  const c = cleanCampaign(from ? { ...from, title, length, eventId: undefined } : newCampaign(title, length));
  if (c.title.length < 3) return { error: "Gib der Kampagne einen Titel mit mindestens 3 Zeichen.", status: 400 };
  const { id } = await prisma.omageddonCampaign.create({ data: { title: c.title, draftJson: JSON.stringify(c), authorId } });
  return { id };
}

export async function copyCampaign(authorId: string, id: string): Promise<{ id: string } | Failure> {
  const d = await getDraft(id), end = " (Kopie)";
  return d ? createCampaign(authorId, `${(d.campaign.title || "Ohne Titel").slice(0, LIMITS.title - end.length)}${end}`, d.campaign.length, d.campaign) : MISSING;
}

export interface Saved { stamp: string; version: number; status: CampaignStatus }

/** Entwurf speichern, auf Wunsch gleich veröffentlichen. `stamp`: Stand, auf dem die Änderung beruht */
export async function saveCampaign(id: string, raw: unknown, stamp: string, publish: boolean, now: Date = new Date()): Promise<Saved | (Failure & { problems?: string[] })> {
  const row = await prisma.omageddonCampaign.findUnique({ where: { id } });
  if (!row) return MISSING;
  if (row.updatedAt.toISOString() !== stamp) return STALE;
  const c = cleanCampaign(raw), json = JSON.stringify(c), version = publish ? row.version + 1 : row.version, status = publish ? "offen" : (row.status as CampaignStatus);
  if (publish) {
    const problems = campaignProblems(c, allyStage(await getCommunityUnlocks()) === "geheim");
    if (c.eventId && !(await getStoryEvents([c.eventId]))[c.eventId]) problems.push("Das verknüpfte Event ist für Mitglieder nicht zu sehen oder noch nicht gespielt. Wähl ein anderes oder keins.");
    if (problems.length) return { error: "Vor dem Veröffentlichen fehlt noch etwas.", status: 400, problems };
  }
  const done = await prisma.$transaction(async (tx) => {
    // Bedingung auf den Stand: Zwei Admins gleichzeitig überschreiben sich nicht
    const { count } = await tx.omageddonCampaign.updateMany({ where: { id, updatedAt: row.updatedAt }, data: { title: c.title || "Ohne Titel", draftJson: json, status, version, updatedAt: now, ...(publish && { publishedAt: row.publishedAt ?? now }) } });
    if (count && publish) await tx.omageddonCampaignVersion.create({ data: { campaignId: id, version, dataJson: json } });
    return count > 0;
  });
  return done ? { stamp: now.toISOString(), version, status } : STALE;
}

/** Mitglieder sehen sie nicht mehr. Schon begonnene Läufe zählen noch, Bestwerte bleiben */
export async function withdrawCampaign(id: string, now: Date = new Date()): Promise<{ ok: true; /** Neuer Stand: Darauf baut die nächste Änderung auf */ stamp: string } | Failure> {
  const { count } = await prisma.omageddonCampaign.updateMany({ where: { id, status: "offen" }, data: { status: "zurueckgezogen", updatedAt: now } });
  return count ? { ok: true, stamp: now.toISOString() } : MISSING;
}

/** Nur Entwürfe, die nie veröffentlicht waren: An allen anderen hängen Läufe und Bestwerte */
export async function deleteCampaign(id: string): Promise<{ ok: true } | Failure> {
  const { count } = await prisma.omageddonCampaign.deleteMany({ where: { id, version: 0 } });
  return count ? { ok: true } : { error: "Löschen geht nur bei Entwürfen, die nie veröffentlicht waren.", status: 409 };
}
