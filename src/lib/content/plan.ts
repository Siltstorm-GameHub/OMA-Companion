/** Redaktionsplan: Status, Hinweise und Begleittexte. Reine Funktionen, client-sicher. */
import { CHANNELS, cleanChannels, seriesById, type ChannelId, type ContentSlide } from "./types";

export type PostStatus = "entwurf" | "frei" | "geplant" | "gepostet";
export const STATUS_LABELS: Record<PostStatus, string> = { entwurf: "Entwurf", frei: "Freigegeben", geplant: "Geplant", gepostet: "Gepostet" };

export function postStatus(p: { approvedAt: unknown; scheduledAt: unknown; publishedAt: unknown }): PostStatus {
  if (p.publishedAt) return "gepostet";
  if (!p.approvedAt) return "entwurf";
  return p.scheduledAt ? "geplant" : "frei";
}

interface OnChannels { channels: string[]; doneOn: string[]; publishedAt: unknown }
/** Kanäle eines Beitrags; ältere Beiträge ohne Angabe gelten für alle */
export const channelsOf = (p: Pick<OnChannels, "channels">): ChannelId[] => (p.channels.length ? cleanChannels(p.channels) : CHANNELS.map(c => c.id));
/** Wo ein schon erschienener Beitrag noch fehlt (ältere, pauschal abgehakte Beiträge gelten als erledigt) */
export const openChannels = (p: OnChannels): ChannelId[] => (p.publishedAt && p.doneOn.length ? channelsOf(p).filter(c => !p.doneOn.includes(c)) : []);

export interface PlanPost {
  id: string; series: string; title: string;
  scheduledAt: Date | null; approvedAt: Date | null; publishedAt: Date | null;
  /** Gezeigte Mitglieder ohne Einwilligung */
  blocked: string[];
  /** Stand beim automatischen Posten auf Instagram */
  igState?: string | null;
  instagram?: boolean;
  doneOn?: string[];
}
/** Automatisches Posten ist gescheitert und der Beitrag fehlt dort noch */
export const igFailed = (p: Pick<PlanPost, "igState" | "instagram" | "doneOn">) => p.igState === "fehler" && p.instagram !== false && !p.doneOn?.includes("instagram");
export interface PlanNote { level: "wichtig" | "hinweis"; text: string; postId?: string }

const DAY = 86_400_000;
export const GAP_DAYS = 5;
const REPEAT_DAYS = 6;
const LOOKAHEAD_DAYS = 14;
const when = (p: PlanPost) => p.publishedAt ?? p.scheduledAt;
const quote = (p: PlanPost) => `„${p.title}“`;

/** Was im Plan auffällt: fehlende Einwilligung, verpasste oder nicht freigegebene Termine, Lücken, Wiederholungen, zu viel Eigenes. */
export function planNotes(posts: PlanPost[], now: Date, pausedUntil: Date | null = null): PlanNote[] {
  const notes: PlanNote[] = [];
  const t = now.getTime();
  const open = posts.filter(p => !p.publishedAt);
  for (const p of posts.filter(x => x.blocked.length > 0)) {
    const names = p.blocked.join(", ");
    notes.push({ level: "wichtig", postId: p.id, text: p.publishedAt
      ? `${quote(p)} ist gepostet, aber ohne Einwilligung von ${names}. Lösche den Beitrag auf euren Kanälen.`
      : `${quote(p)} zeigt oder nennt ${names} ohne Einwilligung und kann so nicht raus.` });
  }
  for (const p of posts) if (igFailed(p)) notes.push({ level: "wichtig", postId: p.id, text: `${quote(p)} ließ sich nicht automatisch auf Instagram posten.` });
  for (const p of open) {
    if (igFailed(p)) continue;
    if (!p.scheduledAt) continue;
    const left = p.scheduledAt.getTime() - t;
    if (left < -3 * 3_600_000 && p.approvedAt) notes.push({ level: "wichtig", postId: p.id, text: `${quote(p)} sollte schon raus sein. Hast du ihn gepostet?` });
    else if (left < 2 * DAY && !p.approvedAt) notes.push({ level: "wichtig", postId: p.id, text: left < 0 ? `Der Termin von ${quote(p)} ist vorbei, der Beitrag ist aber noch ein Entwurf.` : `${quote(p)} ist bald dran, aber noch nicht freigegeben.` });
  }

  const dated = posts.filter(p => when(p) && (p.publishedAt || p.scheduledAt!.getTime() >= t)).sort((a, b) => when(a)!.getTime() - when(b)!.getTime());
  for (let i = 0; i < dated.length; i++) {
    const p = dated[i];
    if (p.publishedAt) continue;
    const prev = dated.slice(0, i).reverse().find(q => q.series === p.series);
    if (prev && when(p)!.getTime() - when(prev)!.getTime() < REPEAT_DAYS * DAY) {
      notes.push({ level: "hinweis", postId: p.id, text: `${quote(p)}: Die Serie „${seriesById(p.series)?.name ?? p.series}“ läuft hier zweimal in einer Woche.` });
    }
  }

  // Lücken: vom letzten Beitrag bzw. von heute bis zum Ende der nächsten zwei Wochen
  const last = dated.filter(p => p.publishedAt).at(-1);
  let from = Math.max(t, last ? when(last)!.getTime() : 0, pausedUntil?.getTime() ?? 0);
  const end = t + LOOKAHEAD_DAYS * DAY;
  for (const next of [...dated.filter(p => !p.publishedAt).map(p => when(p)!.getTime()).filter(x => x < end), end]) {
    if (next - from >= GAP_DAYS * DAY) {
      notes.push({ level: "hinweis", text: `Vom ${dayLabel(from)} bis ${dayLabel(next)} ist nichts geplant.` });
    }
    from = next;
  }

  const recent = dated.slice(-10);
  const own = recent.filter(p => seriesById(p.series)?.own).length;
  if (recent.length >= 5 && own / recent.length > 0.5) {
    notes.push({ level: "hinweis", text: `${own} der letzten ${recent.length} Beiträge handeln von euch selbst. Für neue Leute lohnt sich mehr aus den anderen Serien.` });
  }
  return notes;
}

const dayLabel = (ms: number) => new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "numeric", month: "numeric" }).format(ms);

/** Hashtags vereinheitlichen: Leerzeichen getrennt, je mit #, ohne Doppelte */
export function normalizeHashtags(raw: string): string {
  const seen = new Set<string>();
  return raw.split(/[\s,]+/).map(x => x.replace(/[^\p{L}\p{N}_]/gu, "")).filter(x => {
    const k = x.toLowerCase();
    if (!x || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map(x => `#${x}`).join(" ");
}

export interface Caption { key: string; channel: ChannelId; label: string; text: string }
/** Begleittexte je Plattform. Links sind bei Instagram und TikTok nicht anklickbar, bei YouTube schon. */
export function postCaptions(p: { title: string; caption: string; hashtags: string }, link: string): Caption[] {
  const text = p.caption.trim(), tags = normalizeHashtags(p.hashtags);
  const join = (...parts: string[]) => parts.filter(Boolean).join("\n\n");
  return [
    { key: "instagram", channel: "instagram", label: "Text", text: join(text, tags) },
    { key: "tiktok", channel: "tiktok", label: "Text", text: join(text, tags) },
    { key: "youtube-titel", channel: "youtube", label: "Titel", text: p.title.slice(0, 100) },
    { key: "youtube", channel: "youtube", label: "Beschreibung", text: join(text, `https://${link}`, tags) },
  ];
}

export interface NamedMember { id: string; names: string[] }
/** Mitglieder, deren Name im Text steht. Kurze Namen (unter 4 Zeichen) werden nicht gesucht. */
export function findMembers(text: string, members: NamedMember[]): string[] {
  const hay = text.toLowerCase();
  const word = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
  return members.filter(m => m.names.some(n => {
    const needle = n.trim().toLowerCase();
    if (needle.length < 4) return false;
    for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + 1)) {
      if (!word(hay[i - 1]) && !word(hay[i + needle.length])) return true;
    }
    return false;
  })).map(m => m.id);
}

/** Steht irgendwo nur ein Fragezeichen? Vorschläge setzen es dort, wo eine Zahl fehlt. */
export const openPlaceholders = (slides: ContentSlide[]) => slides.some(s => [...Object.values(s.f), ...(s.rows ?? []).flatMap(r => Object.values(r))].some(v => v.trim() === "?"));

/** Passt der Text bei Instagram? null = ja */
export function instagramTextProblem(caption: string, hashtags: string): string | null {
  const text = postCaptions({ title: "", caption, hashtags }, "").find(c => c.key === "instagram")!.text;
  return text.length > 2200 || (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30 ? "Für Instagram ist der Text zu lang: höchstens 2200 Zeichen mit Hashtags und 30 Hashtags." : null;
}
