/**
 * Benachrichtigungs-Einstellungen der Mitglieder — reine Logik ohne DB, nutzbar in Server und Client.
 *
 * Gespeichert als JSON in `User.notificationPrefs`:
 *   `<kategorie>`        In-App (Glocke / Benachrichtigungs-Seite)
 *   `<kategorie>_push`   Push aufs Gerät
 *   `<kategorie>_dm`     Discord-Direktnachricht
 *   `discordDm`          Hauptschalter für alle Discord-DMs
 *   `quietHours`, `quietFrom`, `quietTo`   Ruhezeit (Stunden 0–23, deutsche Zeit): kein Push, keine DM
 *
 * Fehlt ein Eintrag, ist der Kanal an. Alte Einstellungen kannten nur `<kategorie>: false` für „alles
 * aus“ — fehlt der Kanal-Eintrag, gilt dieser Wert deshalb auch für Push und DM.
 */

export type NotificationType =
  | "badge"
  | "quest"
  | "event_result"
  | "event_start"
  | "points"
  | "coins"
  | "clip"
  | "admin"
  | "server"
  | "game"
  | "event_comment"
  // Persönliche Event-Meldungen (Check-in, Auslosung, dein Match, Ergebnis …) — Schalter "Meine Events"
  | "event_personal"
  // Teams: Einladungen, Beitrittsanfragen, Aufnahme, Rollenwechsel
  | "team"
  // Community: Geburtstage, Monats- und Jahresrückblick
  | "community"
  // Community-Board & Jobs: Ideen, Coaching, Interviews, Foto- und Werbeaufträge
  | "board";

export type PrefCategory =
  | "myEvent" | "event" | "eventComment" | "team" | "game" | "server"
  | "badge" | "quest" | "points" | "clip" | "board" | "community" | "admin";

/** Typ der Meldung → Kategorie in den Einstellungen */
export const PREF_KEY: Record<NotificationType, PrefCategory> = {
  event_personal: "myEvent",
  event_start:    "event",
  event_result:   "event",
  event_comment:  "eventComment",
  team:           "team",
  game:           "game",
  server:         "server",
  badge:          "badge",
  quest:          "quest",
  points:         "points",
  coins:          "points",
  clip:           "clip",
  community:      "community",
  board:          "board",
  admin:          "admin",
};

export type Channel = "app" | "push" | "dm";
export const CHANNELS: { key: Channel; label: string }[] = [
  { key: "app",  label: "App" },
  { key: "push", label: "Push" },
  { key: "dm",   label: "Discord" },
];

export type CategoryGroup = "events" | "belohnungen" | "community";

export interface PrefCategoryInfo {
  key: PrefCategory;
  label: string;
  desc: string;
  /** Glyph-Name (components/ui/Glyph) */
  icon: string;
  group: CategoryGroup;
}

export const CATEGORY_GROUPS: { key: CategoryGroup; label: string }[] = [
  { key: "events",      label: "Events & Teams" },
  { key: "belohnungen", label: "Belohnungen & Spiele" },
  { key: "community",   label: "Community" },
];

/** Reihenfolge = Anzeige in Einstellungen und Filter der Benachrichtigungs-Seite */
export const PREF_CATEGORIES: PrefCategoryInfo[] = [
  { key: "myEvent",      group: "events", icon: "target",   label: "Meine Events",     desc: "Events, bei denen du dabei bist oder die du leitest: Erinnerung, Check-in, Auslosung, dein Match, Nachrücken, Ergebnis." },
  { key: "eventComment", group: "events", icon: "chat",     label: "Event-Absprachen", desc: "Neue Nachrichten, Erwähnungen und „komme später“ bei deinen Events." },
  { key: "event",        group: "events", icon: "calendar", label: "Neue Events",      desc: "Ankündigungen und Ergebnisse für alle Mitglieder. Deine eigenen Events laufen über „Meine Events“." },
  { key: "team",         group: "events", icon: "users",    label: "Teams",            desc: "Einladungen, Beitrittsanfragen und Neuigkeiten aus deinen Teams." },
  { key: "points",       group: "belohnungen", icon: "coins",   label: "Münzen & Belohnungen", desc: "Münzen, Rang-Punkte und Preise, z.B. aus OMA Blocks oder Clips." },
  { key: "quest",        group: "belohnungen", icon: "star",    label: "Quests",          desc: "Neue Wochenquests, geschaffte Quests und das Monatsziel." },
  { key: "badge",        group: "belohnungen", icon: "award",   label: "Battle Cards",    desc: "Stufenaufstieg deiner Community-Karte." },
  { key: "game",         group: "belohnungen", icon: "gamepad", label: "GameSwipe & Spiele", desc: "Angebote, Drop der Woche, neue Karten und Spiele-Matches." },
  { key: "server",       group: "belohnungen", icon: "server",  label: "Gameserver",      desc: "Bewerbungen auf OMA-Server: freigeschaltet, abgelehnt, neuer Server." },
  { key: "clip",         group: "community", icon: "clip",      label: "Clips",           desc: "Abstimmung und Ergebnisse von Clip des Monats und Clip des Jahres." },
  { key: "board",        group: "community", icon: "briefcase", label: "Community-Board & Jobs", desc: "Ideen und Abstimmungen, Coaching, Interviews, Foto- und Werbeaufträge, Meldungen zu deinen Beiträgen." },
  { key: "community",    group: "community", icon: "sparkles",  label: "Community",       desc: "Geburtstage, Nachricht und Umfrage des Tages, Monats- und Jahresrückblick." },
  { key: "admin",        group: "community", icon: "megaphone", label: "Nachrichten vom Team", desc: "Direkte Nachrichten und Hinweise vom Admin-Team." },
];

export const QUIET_DEFAULT = { from: 22, to: 8 } as const;

export type RawPrefs = Record<string, unknown>;

export function parsePrefs(json: string | null | undefined): RawPrefs {
  try {
    const v = JSON.parse(json || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as RawPrefs) : {};
  } catch {
    return {};
  }
}

/** Ist ein Kanal einer Kategorie an? (Ruhezeit hier NICHT berücksichtigt) */
export function channelOn(prefs: RawPrefs, cat: PrefCategory, channel: Channel): boolean {
  const base = prefs[cat];
  if (channel === "app") return base !== false;
  if (channel === "dm" && prefs.discordDm === false) return false;
  const v = prefs[`${cat}_${channel}`];
  if (typeof v === "boolean") return v;
  return base !== false; // alte Einstellung "Kategorie aus" gilt für alle Kanäle
}

/** Bekommt der User Meldungen dieser Kategorie überhaupt (irgendein Kanal an)? */
export function categoryOn(prefs: RawPrefs, cat: PrefCategory): boolean {
  return CHANNELS.some(c => channelOn(prefs, cat, c.key));
}

function hourIn(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback;
}

export function quietWindow(prefs: RawPrefs): { on: boolean; from: number; to: number } {
  return {
    on: prefs.quietHours === true,
    from: hourIn(prefs.quietFrom, QUIET_DEFAULT.from),
    to: hourIn(prefs.quietTo, QUIET_DEFAULT.to),
  };
}

/** Aktuelle Stunde in deutscher Zeit */
export function berlinHour(now: Date): number {
  const h = new Intl.DateTimeFormat("de-DE", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Berlin" }).format(now);
  return Number.parseInt(h, 10) % 24;
}

/** Liegt `now` in der Ruhezeit des Users? Fenster darf über Mitternacht gehen (22 → 8). */
export function inQuietHours(prefs: RawPrefs, now: Date): boolean {
  const q = quietWindow(prefs);
  if (!q.on || q.from === q.to) return false;
  const h = berlinHour(now);
  return q.from < q.to ? h >= q.from && h < q.to : h >= q.from || h < q.to;
}

/** Darf jetzt über diesen Kanal zugestellt werden? Push und DM schweigen in der Ruhezeit. */
export function deliverOn(prefs: RawPrefs, type: NotificationType, channel: Channel, now = new Date()): boolean {
  if (!channelOn(prefs, PREF_KEY[type], channel)) return false;
  return channel === "app" || !inQuietHours(prefs, now);
}

/** Einstellungen für die Oberfläche: jede Kategorie mit allen Kanälen, plus DM-Hauptschalter und Ruhezeit. */
export interface PrefsView {
  categories: Record<PrefCategory, Record<Channel, boolean>>;
  discordDm: boolean;
  quiet: { on: boolean; from: number; to: number };
}

export function prefsView(prefs: RawPrefs): PrefsView {
  const categories = Object.fromEntries(
    PREF_CATEGORIES.map(c => [c.key, {
      app: channelOn(prefs, c.key, "app"),
      push: channelOn(prefs, c.key, "push"),
      // Für die Anzeige ohne DM-Hauptschalter, damit die Auswahl beim Wiedereinschalten erhalten bleibt
      dm: channelOn({ ...prefs, discordDm: true }, c.key, "dm"),
    }]),
  ) as PrefsView["categories"];
  return { categories, discordDm: prefs.discordDm !== false, quiet: quietWindow(prefs) };
}

const CATEGORY_KEYS = new Set<string>(PREF_CATEGORIES.map(c => c.key));

/**
 * Änderung aus der Oberfläche prüfen und in die gespeicherten Einstellungen übernehmen. Erlaubt:
 * `{ category, channel, on }`, `{ discordDm }`, `{ quiet: { on?, from?, to? } }`. Kanal-Einträge
 * werden dabei immer ausdrücklich geschrieben, damit alte „Kategorie aus“-Werte eindeutig bleiben.
 */
export function applyPrefsChange(prefs: RawPrefs, change: unknown): RawPrefs | null {
  if (!change || typeof change !== "object") return null;
  const c = change as Record<string, unknown>;
  const next: RawPrefs = { ...prefs };

  if (typeof c.category === "string" && CATEGORY_KEYS.has(c.category) && typeof c.on === "boolean"
      && (c.channel === "app" || c.channel === "push" || c.channel === "dm")) {
    const cat = c.category as PrefCategory;
    // Vor dem Ändern alle Kanäle festschreiben (Altwert "Kategorie aus" auflösen)
    next[`${cat}_push`] = channelOn(prefs, cat, "push");
    next[`${cat}_dm`] = channelOn({ ...prefs, discordDm: true }, cat, "dm");
    next[cat] = channelOn(prefs, cat, "app");
    next[c.channel === "app" ? cat : `${cat}_${c.channel}`] = c.on;
    return next;
  }
  if (typeof c.discordDm === "boolean") {
    next.discordDm = c.discordDm;
    return next;
  }
  if (c.quiet && typeof c.quiet === "object") {
    const q = c.quiet as Record<string, unknown>;
    if (typeof q.on === "boolean") next.quietHours = q.on;
    if (q.from !== undefined) { if (hourIn(q.from, -1) < 0) return null; next.quietFrom = q.from; }
    if (q.to !== undefined) { if (hourIn(q.to, -1) < 0) return null; next.quietTo = q.to; }
    return next;
  }
  return null;
}
