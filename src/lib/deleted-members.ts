// Sperrliste für gelöschte Konten: Abgleich (lib/member-sync.ts) und Bot legen diese Discord-Mitglieder
// nicht wieder an. Nur ein eigener Login hebt die Sperre auf (src/auth.ts).
import { createHmac, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Schlüssel liegt in der Datenbank, weil App und Bot getrennt laufen und keine gemeinsame Umgebungsvariable haben. */
const KEY_NAME = "deleted_members_key";

type Db = Pick<PrismaClient, "botConfig" | "deletedDiscordMember">;

export function memberFingerprint(discordId: string, key: string): string {
  return createHmac("sha256", key).update(discordId).digest("hex");
}

async function loadKey(db: Db): Promise<string | null> {
  return (await db.botConfig.findUnique({ where: { key: KEY_NAME } }))?.value ?? null;
}

async function ensureKey(db: Db): Promise<string> {
  const existing = await loadKey(db);
  if (existing) return existing;
  // Zwei Löschungen gleichzeitig: der erste Schlüssel gewinnt, beide lesen ihn danach
  await db.botConfig.createMany({ data: [{ key: KEY_NAME, value: randomBytes(32).toString("hex") }], skipDuplicates: true });
  return (await loadKey(db))!;
}

/** Fingerabdrücke zum Eintragen beim Löschen (die Einträge selbst laufen in derselben Transaktion wie die Löschung). */
export async function fingerprintsFor(discordIds: string[], db: Db = prisma): Promise<{ hash: string }[]> {
  if (discordIds.length === 0) return [];
  const key = await ensureKey(db);
  return [...new Set(discordIds)].map((id) => ({ hash: memberFingerprint(id, key) }));
}

/** Lädt die Sperrliste einmal und liefert die Prüfung dazu. */
export async function loadDeletedMembers(db: Db = prisma): Promise<(discordId: string) => boolean> {
  const key = await loadKey(db);
  if (!key) return () => false;
  const hashes = new Set((await db.deletedDiscordMember.findMany()).map((d) => d.hash));
  return (discordId) => hashes.has(memberFingerprint(discordId, key));
}

export async function isDeletedMember(discordId: string, db: Db = prisma): Promise<boolean> {
  const key = await loadKey(db);
  if (!key) return false;
  return (await db.deletedDiscordMember.count({ where: { hash: memberFingerprint(discordId, key) } })) > 0;
}

/** Nach einem eigenen Login: Die Person ist wieder dabei. */
export async function liftDeletedMember(discordId: string, db: Db = prisma): Promise<void> {
  const key = await loadKey(db);
  if (key) await db.deletedDiscordMember.deleteMany({ where: { hash: memberFingerprint(discordId, key) } });
}
