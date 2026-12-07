import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

/**
 * Anmeldung der Desktop-App "OMA Hub Studio" (Gerätekopplung, ohne Passwort und ohne Discord in der App):
 *
 *  1. App:     POST /api/studio/pair            → { pairingId, secret, code }   (Code wird in der App angezeigt)
 *  2. Mitglied: /profile/overlay/studio (eingeloggt) → Code bestätigen
 *  3. App:     POST /api/studio/pair/poll        → einmalig { token }           (danach "Authorization: Bearer <token>")
 *
 * Der Geräte-Schlüssel gilt nur für die Studio-Routen sowie für Ergebnis-Meldungen, Nachweis-Uploads und das
 * eigene Einchecken ("Bin bereit", /api/events/[id]/checkin POST/DELETE)
 * (getStudioUser wird nur dort abgefragt) — nicht für Admin-Funktionen oder den Rest der Webseite.
 * Außerdem für die Event-Verwaltung (requireEventManager, Event-Leitung in der App): nur Events, die das
 * Mitglied auch auf der Website verwalten darf (canManageEvent) — dazu gehören Mitglieder suchen und als
 * Spieler/Zuschauer eintragen oder austragen (member-search, bulk-register, PATCH /api/admin/events removeUserId).
 * Ausnahme: Der in die App eingebettete Overlay-Editor (/studio/overlay-editor) und die Speicher-Routen
 * der Overlay-Einstellungen (siehe lib/studio/overlay-editor-auth) — die App hängt den Schlüssel dort selbst an.
 * Unter /profile/overlay/studio (Profil → OBS-Overlay) sieht das Mitglied seine Geräte und kann jedes jederzeit trennen.
 */

export const TOKEN_PREFIX = "omast_";
export const PAIRING_MINUTES = 10;
export const MAX_DEVICES_PER_USER = 10;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // ohne 0/O, 1/I

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function newSecret(prefix = "") {
  return prefix + randomBytes(32).toString("base64url");
}

export function newPairingCode() {
  let c = "";
  for (let i = 0; i < 8; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return c;
}

/** Eingabe normalisieren: Kleinbuchstaben, Leerzeichen und Bindestrich erlaubt */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const c = input.toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => CODE_ALPHABET.includes(ch)) ? c : null;
}

export const formatCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Gerätename aus der App säubern (wird dem Mitglied beim Bestätigen angezeigt) */
export function cleanDeviceName(input: unknown) {
  const s = typeof input === "string" ? input.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60) : "";
  return s || "OMA Hub Studio";
}

const USER_SELECT = { id: true, name: true, username: true, email: true, image: true, role: true, points: true, rankPoints: true } as const;

/** Mitglied zum Geräte-Schlüssel der Anfrage (oder null). Gleiche Felder wie getSessionUser(). */
export async function getStudioUser(req: Request | Headers) {
  const h = (req instanceof Headers ? req : req.headers).get("authorization") ?? "";
  const m = h.match(/^Bearer\s+(omast_[A-Za-z0-9_-]{20,100})$/);
  if (!m) return null;
  const device = await prisma.studioDevice.findUnique({ where: { tokenHash: sha256(m[1]) } });
  if (!device) return null;
  const user = await prisma.user.findFirst({ where: { id: device.userId, deletedAt: null }, select: USER_SELECT });
  if (!user) return null;
  // "zuletzt benutzt" höchstens stündlich schreiben
  if (!device.lastUsedAt || Date.now() - device.lastUsedAt.getTime() > 60 * 60 * 1000) {
    prisma.studioDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { ...user, studioDeviceId: device.id };
}
