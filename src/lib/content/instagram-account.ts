import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { appBaseUrl } from "@/lib/brand";
import { prisma } from "@/lib/prisma";
import { igRefresh, type IgAccess, type IgLogin } from "./instagram";

/** Verbundenes Instagram-Konto der Community. Das Zugriffstoken liegt AES-256-GCM-verschlüsselt (Schlüssel aus AUTH_SECRET) in BotConfig. */
const KEY = "content_instagram", APP_KEY = "content_instagram_app";
export const IG_STATE_COOKIE = "oma_ig_state";
/** Muss in der Meta-App als Weiterleitungsadresse eingetragen sein */
export const igRedirectUri = () => `${appBaseUrl()}/api/admin/content/instagram/callback`;
interface Stored { igId: string; username: string; accountType: string; sealed: string; expiresAt: string; refreshedAt: string; warnedAt?: string }
export interface IgAccount { username: string; accountType: string; expiresAt: Date; valid: boolean }

function key(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET fehlt");
  return createHash("sha256").update(`${secret}:content-instagram`).digest();
}
export function sealToken(token: string): string {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(b => b.toString("base64url")).join(".");
}
export function unsealToken(value: string): string | null {
  try {
    const [iv, tag, data] = value.split(".").map(p => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8") || null;
  } catch { return null; }
}

export interface IgApp { id: string; secret: string }
/** Eingegebene Zugangsdaten prüfen; Rückgabe ist die Meldung für den Admin oder die bereinigten Werte */
export function cleanIgApp(id: unknown, secret: unknown): IgApp | string {
  const a = typeof id === "string" ? id.trim() : "", b = typeof secret === "string" ? secret.trim() : "";
  if (!/^\d{8,25}$/.test(a)) return "Die App-ID besteht nur aus Ziffern. Kopiere die „Instagram App ID“, nicht den Namen der App.";
  if (!/^[a-f0-9]{32}$/i.test(b)) return "Das App-Secret hat 32 Zeichen aus Ziffern und den Buchstaben a bis f. Klick bei Meta erst auf „Anzeigen“ und kopiere es dann.";
  return { id: a, secret: b };
}
/** Zugangsdaten der Meta-App: auf der Autopilot-Seite eingetragen, sonst aus der Umgebung */
export async function igApp(): Promise<IgApp | null> {
  const row = await prisma.botConfig.findUnique({ where: { key: APP_KEY } });
  if (row) try {
    const v = JSON.parse(row.value) as { id?: unknown; sealed?: unknown }, secret = typeof v.sealed === "string" ? unsealToken(v.sealed) : null;
    if (typeof v.id === "string" && secret) return { id: v.id, secret };
  } catch { /* unlesbar = nicht eingetragen */ }
  const id = process.env.INSTAGRAM_APP_ID?.trim(), secret = process.env.INSTAGRAM_APP_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}
export async function saveIgApp(app: IgApp): Promise<void> {
  const value = JSON.stringify({ id: app.id, sealed: sealToken(app.secret) });
  await prisma.botConfig.upsert({ where: { key: APP_KEY }, create: { key: APP_KEY, value }, update: { value } });
}

async function load(): Promise<Stored | null> {
  const row = await prisma.botConfig.findUnique({ where: { key: KEY } });
  try { const v = JSON.parse(row?.value ?? "null") as Stored | null; return v?.igId && v.sealed ? v : null; } catch { return null; }
}
async function store(v: Stored) {
  const value = JSON.stringify(v);
  await prisma.botConfig.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

export async function igAccount(now = new Date()): Promise<IgAccount | null> {
  const v = await load();
  if (!v) return null;
  const expiresAt = new Date(v.expiresAt);
  return { username: v.username, accountType: v.accountType, expiresAt, valid: expiresAt > now && !!unsealToken(v.sealed) };
}
/** Zugang zum Posten, null = nicht verbunden oder abgelaufen */
export async function igAccess(now = new Date()): Promise<IgAccess | null> {
  const v = await load();
  const token = v && new Date(v.expiresAt) > now ? unsealToken(v.sealed) : null;
  return v && token ? { igId: v.igId, token } : null;
}
export async function saveIgLogin(l: IgLogin): Promise<void> {
  await store({ igId: l.igId, username: l.username, accountType: l.accountType, sealed: sealToken(l.token), expiresAt: l.expiresAt.toISOString(), refreshedAt: new Date().toISOString() });
}
export async function disconnectIg(): Promise<void> {
  await prisma.botConfig.deleteMany({ where: { key: KEY } });
}

const DAY = 86_400_000;
/** Zugang rechtzeitig verlängern (gilt 60 Tage). Gibt eine Warnung zurück, wenn es knapp wird, höchstens alle drei Tage. */
export async function keepIgAlive(now = new Date()): Promise<string | null> {
  const v = await load();
  if (!v) return null;
  const left = Date.parse(v.expiresAt) - now.getTime(), token = unsealToken(v.sealed);
  if (left > 0 && token && now.getTime() - Date.parse(v.refreshedAt) > 7 * DAY) {
    try {
      const r = await igRefresh(token);
      await store({ ...v, sealed: sealToken(r.token), expiresAt: r.expiresAt.toISOString(), refreshedAt: now.toISOString(), warnedAt: undefined });
      return null;
    } catch (err) { console.warn("[redaktion] Instagram-Zugang nicht verlängert:", err instanceof Error ? err.message : err); }
  }
  if ((left > 14 * DAY && token) || (v.warnedAt && now.getTime() - Date.parse(v.warnedAt) < 3 * DAY)) return null;
  await store({ ...v, warnedAt: now.toISOString() });
  return left > 0 && token ? `Der Zugang zu Instagram läuft in ${Math.ceil(left / DAY)} Tagen ab und ließ sich nicht verlängern. Melde das Konto neu an.`
    : "Der Zugang zu Instagram ist abgelaufen. Bis du das Konto neu anmeldest, postet die App nichts automatisch.";
}
