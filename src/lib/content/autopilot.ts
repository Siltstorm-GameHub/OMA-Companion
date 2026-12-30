/**
 * Autopilot der Social-Media-Redaktion: füllt feste Wochentage aus dem freigegebenen Textvorrat. Reine Funktionen, client-sicher;
 * Datenbank und Versand stehen in autopilot-run.ts.
 */
import { fromDatetimeLocalBerlin, getBerlinDateParts } from "@/lib/time";
import { OCCASIONS, upcomingOccasions, type Occasion } from "./occasions";
import { variant } from "./captions";
import { normalizeHashtags } from "./plan";
import { CAPTION_MAX, HASHTAGS_MAX, sanitizeSlides, seriesById, TITLE_MAX, type ContentSlide } from "./types";
import { withKeys, type SeriesId } from "./series";
import { applyLooks, nativeLook, ownLook, withLook, type Look, type SeriesLooks } from "./styles";
import { THEMES } from "./themes";

type Raw = Omit<ContentSlide, "key">;
const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Reihum je Posting-Tag: wiedererkennen, nützlich oder typisch OMA, mitreden */
export const GROUPS: readonly (readonly SeriesId[])[] = [["kennst", "erklaert"], ["reicht", "haus"], ["weisst", "stapel", "entscheide"]];
const AUTO_SERIES = new Set<SeriesId>(GROUPS.flat());

export interface AutopilotSettings { on: boolean; days: number[]; time: string; games: boolean; byId: string | null; lowAt: string | null;
  /** Bis dahin postet die App nichts von selbst (ISO). Nach dem Ende bleibt der Zeitpunkt stehen, damit Verpasstes nicht nachträglich rausgeht. */
  pausedUntil: string | null }
export const DEFAULT_AUTOPILOT: AutopilotSettings = { on: false, days: [1, 3, 5], time: "18:00", games: true, byId: null, lowAt: null, pausedUntil: null };
/** Mo = 1 … So = 7 */
export const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

export function parseAutopilot(json: string | null | undefined): AutopilotSettings {
  let v: Partial<AutopilotSettings> = {};
  try { v = JSON.parse(json ?? "{}") ?? {}; } catch { /* unlesbar = Voreinstellung */ }
  const days = Array.isArray(v.days) ? [...new Set(v.days.filter(d => Number.isInteger(d) && d >= 1 && d <= 7))].sort() : [];
  return {
    on: v.on === true, days: days.length ? days : DEFAULT_AUTOPILOT.days, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time ?? "") ? v.time! : DEFAULT_AUTOPILOT.time,
    games: v.games !== false, byId: typeof v.byId === "string" ? v.byId : null, lowAt: typeof v.lowAt === "string" ? v.lowAt : null,
    pausedUntil: typeof v.pausedUntil === "string" && !Number.isNaN(Date.parse(v.pausedUntil)) ? v.pausedUntil : null,
  };
}
/** Ende der laufenden Pause, null = keine */
export const pauseEnd = (s: AutopilotSettings, now: Date): Date | null => (s.pausedUntil && Date.parse(s.pausedUntil) > now.getTime() ? new Date(s.pausedUntil) : null);

// ── Vorrat ────────────────────────────────────────────────────────────────────────────────────────────────
export interface StockItem { key: string; series: SeriesId; title: string; slides: Raw[]; caption: string; hashtags: string; occasion?: Occasion }
/** Alles, was der Autopilot posten darf, sobald es freigegeben ist. Serien, die eigene Bilder oder Erlebnisse brauchen, fehlen. */
export const STOCK: StockItem[] = (() => {
  const count = new Map<SeriesId, number>();
  const add = (key: string, x: { series: SeriesId; title: string; slides: Raw[]; caption?: string }, occasion?: Occasion): StockItem => {
    const n = count.get(x.series) ?? 0, v = variant(x.series, n, seriesById(x.series)!);
    count.set(x.series, n + 1);
    return { key, series: x.series, title: x.title, slides: x.slides, caption: x.caption ?? v.caption, hashtags: normalizeHashtags(v.hashtags), ...(occasion ? { occasion } : {}) };
  };
  return [...THEMES.filter(t => AUTO_SERIES.has(t.series)).map(t => add(`thema:${t.id}`, t)), ...OCCASIONS.map(o => add(`anlass:${o.id}`, o, o))];
})();

/** Kurze Prüfsumme der Fassung (FNV-1a), damit geänderte Texte neu freigegeben werden müssen. Stilrichtung und Farbe zählen nicht mit. */
export function stockHash(i: Pick<StockItem, "title" | "slides" | "caption" | "hashtags">): string {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const c of JSON.stringify([i.title, withLook(i.slides, null), i.caption, i.hashtags])) { const n = c.codePointAt(0)!; a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ n, 0x5bd1e995) >>> 0; }
  return a.toString(36) + b.toString(36);
}

/** Eigene Fassung eines Themas: Texte oder Design geändert, Aufbau und Anzahl der Folien bleiben */
export type StockEdit = Pick<StockItem, "title" | "slides" | "caption" | "hashtags">;
export function cleanStockEdit(item: StockItem, raw: unknown): StockEdit | null {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const slides = sanitizeSlides(item.series, v.slides).map(({ key: _key, ...s }) => { void _key; return s; });
  const same = slides.length === item.slides.length && slides.every((s, i) => s.layout === item.slides[i].layout && (s.rows?.length ?? 0) === (item.slides[i].rows?.length ?? 0));
  const title = typeof v.title === "string" ? v.title.trim().slice(0, TITLE_MAX) : "";
  if (!same || !title || typeof v.caption !== "string" || typeof v.hashtags !== "string") return null;
  return { title, slides, caption: v.caption.trim().slice(0, CAPTION_MAX), hashtags: normalizeHashtags(v.hashtags.slice(0, HASHTAGS_MAX)) };
}

export type StockState = "neu" | "frei" | "gestrichen";
export interface StockEntry { item: StockItem; state: StockState; edited: boolean; /** Eigenes Design des Themas, null = wie die Serie */ own: Look | null; /** Design der Serie */ base: Look }
/** Vorrat mit eigenen Fassungen und Entscheidungen */
export function resolveStock(rows: { key: string; hash: string; ok: boolean; editJson?: string | null }[], looks: SeriesLooks = {}): StockEntry[] {
  const byKey = new Map(rows.map(r => [r.key, r]));
  return STOCK.map(base => {
    const r = byKey.get(base.key);
    let edit: StockEdit | null = null;
    if (r?.editJson) try { edit = cleanStockEdit(base, JSON.parse(r.editJson)); } catch { /* unlesbar = Fassung aus dem Code */ }
    const item = edit ? { ...base, ...edit } : base;
    const own = ownLook(item.slides);
    return { item: { ...item, slides: applyLooks(item.series, item.slides, looks) }, own, base: looks[item.series] ?? nativeLook(item.series), edited: !!edit, state: !r || r.hash !== stockHash(item) ? "neu" : r.ok ? "frei" : "gestrichen" };
  });
}

/** Ein Thema des Vorrats für die Oberfläche */
export interface StockRow { key: string; hash: string; series: SeriesId; title: string; caption: string; hashtags: string; slides: ContentSlide[]; state: StockState; edited: boolean; planned: boolean; occasion: string | null; own: Look | null; base: Look }
export const stockRow = ({ item: i, state, edited, own, base }: StockEntry, planned: boolean): StockRow => ({
  key: i.key, hash: stockHash(i), series: i.series, title: i.title, caption: i.caption, hashtags: i.hashtags, slides: withKeys(i.slides), state, edited, planned, occasion: i.occasion?.name ?? null, own, base,
});

// ── Planung ───────────────────────────────────────────────────────────────────────────────────────────────
export interface AutoPost { id: string; series: string; sourceKey: string | null; scheduledAt: Date | null; publishedAt: Date | null; auto: boolean; previewedAt: Date | null }
export interface Planned { sourceKey: string; series: SeriesId; title: string; slides: Raw[]; caption: string; hashtags: string; at: Date }
export const HORIZON_DAYS = 14;
/** So viel Vorlauf braucht ein neuer automatischer Beitrag, damit die Vorschau einen Tag vorher rausgehen kann */
export const LEAD_MS = 25 * HOUR;
const GAMES_WITHIN_DAYS = 7;
const GAMES_PAUSE_DAYS = 6;

export const berlinDay = (d: Date) => { const p = getBerlinDateParts(d); return new Date(Date.UTC(p.year, p.month - 1, p.day)).toISOString().slice(0, 10); };

/**
 * Was der Autopilot anlegen und wegnehmen soll. Eigene Beiträge gehen vor: Liegt an einem Tag einer, weicht der automatische
 * (solange seine Vorschau noch nicht raus ist) und sein Thema kommt später wieder dran.
 */
export function planAutopilot({ now, settings, posts, approved, used, free }: {
  now: Date; settings: AutopilotSettings; posts: AutoPost[];
  /** Freigegebener Vorrat */
  approved: StockItem[];
  /** Verworfene oder zurückgestellte Vorschläge (Schlüssel), nicht verplanen */
  used: Set<string>;
  /** Gratis-Spiele, die zum Zeitpunkt noch laufen */
  free: (at: Date) => Omit<Planned, "at"> | null;
}): { create: Planned[]; remove: string[] } {
  const create: Planned[] = [], remove = new Set<string>();
  const pause = pauseEnd(settings, now)?.getTime() ?? 0, min = Math.max(now.getTime() + LEAD_MS, pause);
  const at = (p: AutoPost) => p.publishedAt ?? p.scheduledAt;
  const movable = (p: AutoPost) => p.auto && !p.publishedAt && !p.previewedAt && !!p.scheduledAt && p.scheduledAt.getTime() > now.getTime();
  const live = () => posts.filter(p => !remove.has(p.id));
  const onDay = (day: string) => live().filter(p => at(p) && berlinDay(at(p)!) === day);

  for (const p of posts.filter(movable)) if (p.scheduledAt!.getTime() < pause || onDay(berlinDay(p.scheduledAt!)).some(o => !o.auto)) remove.add(p.id);

  const taken = (key: string) => used.has(key) || live().some(p => p.sourceKey === key) || create.some(c => c.sourceKey === key);
  const busy = (day: string) => onDay(day).length > 0 || create.some(c => berlinDay(c.at) === day);
  const slotAt = (day: string) => fromDatetimeLocalBerlin(`${day}T${settings.time}`);

  // Anlässe an ihrem Tag; ein gewöhnlicher automatischer Beitrag weicht dafür
  for (const o of upcomingOccasions(getBerlinDateParts(now), HORIZON_DAYS)) {
    const item = approved.find(i => i.key === `anlass:${o.occasion.id}`);
    const day = new Date(Date.UTC(o.date.year, o.date.month - 1, o.date.day)).toISOString().slice(0, 10), when = slotAt(day);
    if (!item || when.getTime() < min || taken(o.key)) continue;
    const there = onDay(day);
    if (there.some(p => !movable(p)) || create.some(c => berlinDay(c.at) === day)) continue;
    there.forEach(p => remove.add(p.id));
    create.push({ sourceKey: o.key, series: item.series, title: item.title, slides: item.slides, caption: item.caption, hashtags: item.hashtags, at: when });
  }

  const today = Date.parse(`${berlinDay(now)}T00:00:00Z`);
  const slots = Array.from({ length: HORIZON_DAYS + 1 }, (_, i) => new Date(today + i * DAY)).flatMap(d => {
    const order = settings.days.indexOf(d.getUTCDay() || 7), day = d.toISOString().slice(0, 10);
    return order >= 0 && slotAt(day).getTime() >= min ? [{ day, at: slotAt(day), group: GROUPS[order % GROUPS.length] }] : [];
  });

  // Gratis-Spiele laufen ab, darum nehmen sie den nächsten passenden Platz
  const lastGames = Math.max(0, ...live().filter(p => p.series === "gratis" && at(p)).map(p => at(p)!.getTime()));
  if (settings.games) for (const s of slots) {
    if (s.at.getTime() > now.getTime() + GAMES_WITHIN_DAYS * DAY) break;
    if (Math.abs(s.at.getTime() - lastGames) < GAMES_PAUSE_DAYS * DAY || create.some(c => berlinDay(c.at) === s.day)) continue;
    const there = onDay(s.day);
    if (there.some(p => !movable(p) || p.sourceKey?.startsWith("anlass:"))) continue;
    const game = free(s.at);
    if (!game || taken(game.sourceKey)) continue;
    there.forEach(p => remove.add(p.id));
    create.push({ ...game, at: s.at });
    break;
  }

  for (const s of slots) {
    if (busy(s.day)) continue;
    const lastUse = (series: string) => Math.max(0, ...live().filter(p => p.series === series && at(p)).map(p => at(p)!.getTime()), ...create.filter(c => c.series === series).map(c => c.at.getTime()));
    const pick = (group: readonly SeriesId[]) => [...group].sort((a, b) => lastUse(a) - lastUse(b)).map(series => approved.find(i => !i.occasion && i.series === series && !taken(i.key))).find(Boolean);
    const item = pick(s.group) ?? pick(GROUPS.flat());
    if (!item) break;
    create.push({ sourceKey: item.key, series: item.series, title: item.title, slides: item.slides, caption: item.caption, hashtags: item.hashtags, at: s.at });
  }
  return { create, remove: [...remove] };
}

/** Freigegebene Themen (ohne Anlässe), die noch nicht verplant sind */
export const stockLeft = (approved: StockItem[], used: Set<string>) => approved.filter(i => !i.occasion && !used.has(i.key)).length;
/** Ab so vielen Wochen Restvorrat meldet sich die App */
export const LOW_WEEKS = 4;
