/**
 * Twitch-Daten im Streamer-Overlay: Kacheln (Letzter Follower, Letzter Sub, Follower-Ziel) und
 * Alerts. Voraussetzung ist der optionale Twitch-Login im Profil (lib/twitch-broadcaster.ts).
 * Ohne React/"use client" — Server (Payload, Speichern) und Client teilen sich diese Definitionen.
 */
import { DEFAULT_ROTATE_SECONDS, TILE_WIDTH, TILE_HEIGHT, type OverlayLayout } from "./types";
import type { ThemePresetKey } from "./theme";

// ── Kacheln ──────────────────────────────────────────────────────────────────

export type TwitchElementKey = "lastFollower" | "lastSub" | "followGoal";
export const TWITCH_ELEMENT_KEYS: TwitchElementKey[] = ["lastFollower", "lastSub", "followGoal"];

export const TWITCH_ELEMENT_LABELS: Record<TwitchElementKey, string> = {
  lastFollower: "Letzter Follower",
  lastSub: "Letzter Sub",
  followGoal: "Follower-Ziel",
};

export const TWITCH_ELEMENT_SIZE: Record<TwitchElementKey, { width: number; height: number }> = {
  lastFollower: { width: TILE_WIDTH, height: TILE_HEIGHT.bar },
  lastSub: { width: TILE_WIDTH, height: TILE_HEIGHT.bar },
  followGoal: { width: TILE_WIDTH, height: TILE_HEIGHT.bar },
};

/** Oben links untereinander — dort steht im Standard-Layout sonst nichts. */
export const DEFAULT_TWITCH_POSITIONS: Record<TwitchElementKey, { x: number; y: number }> = {
  lastFollower: { x: 1.5, y: 2.6 },
  lastSub: { x: 1.5, y: 12 },
  followGoal: { x: 1.5, y: 21.4 },
};

export function defaultTwitchLayout(): OverlayLayout<TwitchElementKey> {
  return {
    elements: Object.fromEntries(TWITCH_ELEMENT_KEYS.map(k => [k, { ...DEFAULT_TWITCH_POSITIONS[k] }])),
    rotateSeconds: DEFAULT_ROTATE_SECONDS,
  };
}

export const FOLLOW_GOAL_MAX = 10_000_000;

export function sanitizeFollowGoal(raw: unknown): number | null {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n > 0 ? Math.min(FOLLOW_GOAL_MAX, n) : null;
}

// ── Daten im Overlay ─────────────────────────────────────────────────────────

export type TwitchEventType = "follow" | "sub" | "gift" | "cheer" | "raid";
export const TWITCH_EVENT_TYPES: TwitchEventType[] = ["follow", "sub", "gift", "cheer", "raid"];

export type OverlayTwitchEvent = {
  id: string;
  type: TwitchEventType;
  name: string;
  /** sub: Monate, gift: Anzahl, cheer: Bits, raid: Zuschauer */
  amount: number | null;
  /** "1000" | "2000" | "3000" */
  tier: string | null;
  message: string | null;
  /** Profilbild bei Twitch (für Alerts mit Bild), null = unbekannt/anonym. */
  image: string | null;
  /** ms seit Epoch */
  at: number;
  test: boolean;
};

export type OverlayTwitch = {
  /** Streamer hat sich im Profil mit Twitch angemeldet. */
  connected: boolean;
  lastFollower: { name: string; at: number } | null;
  lastSub: { name: string; type: TwitchEventType; amount: number | null; tier: string | null; at: number } | null;
  /** Follower insgesamt — null = (noch) unbekannt. */
  followers: number | null;
  followGoal: number | null;
  /** Ereignisse der letzten Minuten, älteste zuerst — das Overlay spielt neue davon als Alert ab. */
  recent: OverlayTwitchEvent[];
};

/** Wie lange ein Ereignis als "neu" gilt (Alert wird noch abgespielt, falls die Quelle gerade
 *  neu verbunden hat, aber nicht beim Öffnen von OBS eine Stunde später). */
export const ALERT_WINDOW_MS = 90_000;

// ── Alerts ───────────────────────────────────────────────────────────────────

/** Designvorschläge — siehe AlertCard.tsx. „theme“ = Wie Stil: Kachel, Verzierungen und Farben aus dem Overlay-Stil. */
export type AlertStyle = "theme" | "glass" | "banner" | "neon" | "trophy" | "toast";
export const ALERT_STYLES: { key: AlertStyle; label: string; hint: string }[] = [
  { key: "theme", label: "Wie Stil", hint: "Passt zu deinem Overlay-Stil und wechselt mit ihm – auch bei Events" },
  { key: "glass", label: "Glas", hint: "OMA-Kachel mit Glas-Effekt und Farbkante – der Klassiker" },
  { key: "banner", label: "Banner", hint: "Breites Lower-Third, fegt von links ins Bild" },
  { key: "neon", label: "Neon", hint: "Großer Leuchtschriftzug ohne Kasten, mit Funkenregen" },
  { key: "trophy", label: "Pokal", hint: "Abzeichen mit Glanz und Konfetti – wie ein Erfolg im Spiel" },
  { key: "toast", label: "Dezent", hint: "Kleine Einblendung am Rand – stört das Gameplay kaum" },
];

export type AlertPosition = "top" | "center" | "bottom";
export const ALERT_POSITIONS: { key: AlertPosition; label: string }[] = [
  { key: "top", label: "Oben" }, { key: "center", label: "Mitte" }, { key: "bottom", label: "Unten" },
];

/** „theme“ = Wie Stil: der Ton, der zum Overlay-Stil gehört (themeAlertSound in theme.ts). */
export type AlertSound = "theme" | "none" | "chime" | "pop" | "fanfare" | "coin" | "whoosh" | "synth" | "glitch" | "bells" | "levelup" | "sparkle";
export const ALERT_SOUNDS: { key: AlertSound; label: string }[] = [
  { key: "theme", label: "Wie Stil" },
  { key: "chime", label: "Glocke" }, { key: "pop", label: "Plopp" }, { key: "fanfare", label: "Fanfare" },
  { key: "coin", label: "Münze" }, { key: "whoosh", label: "Wusch" }, { key: "synth", label: "Synthesizer" },
  { key: "glitch", label: "Störgeräusch" }, { key: "bells", label: "Schellen" }, { key: "levelup", label: "Level-Up" },
  { key: "sparkle", label: "Funkeln" }, { key: "none", label: "Aus" },
];

/** Akzentfarben zur Auswahl (frei wählbar per Farbfeld). */
export const ALERT_ACCENTS = ["#14b8a6", "#9146ff", "#f59e0b", "#ec4899", "#3b82f6", "#ef4444", "#22c55e", "#9f2b52"];

export type AlertTypeConfig = {
  enabled: boolean;
  /** Platzhalter: {name}, {amount}, {months}, {tier} */
  text: string;
  /** Erst ab dieser Menge (Bits, Zuschauer, Geschenk-Subs) — 0/1 = immer. */
  min: number;
  /** Eigene Akzentfarbe nur für diesen Typ, null = allgemeine Farbe. */
  accent: string | null;
};

export type AlertConfig = {
  enabled: boolean;
  style: AlertStyle;
  accent: string;
  position: AlertPosition;
  /** Anzeigedauer je Alert in Sekunden */
  durationSec: number;
  sound: AlertSound;
  /** 0–100 */
  volume: number;
  /** Profilbild des Followers/Subs zeigen (sofern bei Twitch vorhanden). */
  showAvatar: boolean;
  /** Nachricht zum Sub/Cheer zeigen — standardmäßig aus (ungefilterter Text im Stream). */
  showMessage: boolean;
  /** ALLY schaut über der Meldung ins Bild. Ob er schon darf, prüft der Server (lib/ally-stream.ts). */
  ally: boolean;
  types: Record<TwitchEventType, AlertTypeConfig>;
};

export const ALERT_TYPE_LABELS: Record<TwitchEventType, { label: string; eyebrow: string; amountHint: string | null }> = {
  follow: { label: "Follow", eyebrow: "Neuer Follower", amountHint: null },
  sub: { label: "Sub", eyebrow: "Neues Abo", amountHint: null },
  gift: { label: "Geschenk-Subs", eyebrow: "Subs verschenkt", amountHint: "ab so vielen Geschenk-Subs" },
  cheer: { label: "Bits", eyebrow: "Cheer", amountHint: "ab so vielen Bits" },
  raid: { label: "Raid", eyebrow: "Raid", amountHint: "ab so vielen Zuschauern" },
};

export const ALERT_TEXT_MAX = 80;

export const DEFAULT_ALERT_CONFIG: AlertConfig = {
  enabled: true,
  style: "theme",
  accent: "#14b8a6",
  position: "top",
  durationSec: 6,
  sound: "theme",
  volume: 60,
  showAvatar: true,
  showMessage: false,
  ally: false,
  types: {
    follow: { enabled: true, text: "{name} folgt jetzt!", min: 0, accent: null },
    sub: { enabled: true, text: "{name} hat abonniert!", min: 0, accent: null },
    gift: { enabled: true, text: "{name} verschenkt {amount} Subs!", min: 1, accent: null },
    cheer: { enabled: true, text: "{name} cheert {amount} Bits!", min: 1, accent: null },
    raid: { enabled: true, text: "{name} raidet mit {amount} Zuschauern!", min: 1, accent: null },
  },
};

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

function sanitizeText(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const t = raw.replace(/\s+/g, " ").trim().slice(0, ALERT_TEXT_MAX);
  return t || fallback;
}

/** Prüft gespeicherte bzw. geschickte Alert-Einstellungen; fehlende Felder behalten `base`. */
export function sanitizeAlertConfig(raw: unknown, base: AlertConfig = DEFAULT_ALERT_CONFIG): AlertConfig {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const types = (r.types && typeof r.types === "object" ? r.types : {}) as Record<string, Record<string, unknown> | undefined>;
  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : base.enabled,
    style: ALERT_STYLES.some(s => s.key === r.style) ? r.style as AlertStyle : base.style,
    accent: isHex(r.accent) ? r.accent.toLowerCase() : base.accent,
    position: ALERT_POSITIONS.some(p => p.key === r.position) ? r.position as AlertPosition : base.position,
    durationSec: "durationSec" in r ? clampInt(r.durationSec, 3, 20, base.durationSec) : base.durationSec,
    sound: ALERT_SOUNDS.some(s => s.key === r.sound) ? r.sound as AlertSound : base.sound,
    volume: "volume" in r ? clampInt(r.volume, 0, 100, base.volume) : base.volume,
    showAvatar: typeof r.showAvatar === "boolean" ? r.showAvatar : base.showAvatar,
    showMessage: typeof r.showMessage === "boolean" ? r.showMessage : base.showMessage,
    ally: typeof r.ally === "boolean" ? r.ally : base.ally,
    types: Object.fromEntries(TWITCH_EVENT_TYPES.map(t => {
      const b = base.types[t];
      const v = types[t] ?? {};
      return [t, {
        enabled: typeof v.enabled === "boolean" ? v.enabled : b.enabled,
        text: "text" in v ? sanitizeText(v.text, DEFAULT_ALERT_CONFIG.types[t].text) : b.text,
        min: "min" in v ? clampInt(v.min, 0, 1_000_000, b.min) : b.min,
        accent: "accent" in v ? (isHex(v.accent) ? v.accent.toLowerCase() : null) : b.accent,
      }];
    })) as Record<TwitchEventType, AlertTypeConfig>,
  };
}

const TIER_LABEL: Record<string, string> = { "1000": "Stufe 1", "2000": "Stufe 2", "3000": "Stufe 3" };

/** Text eines Alerts mit eingesetzten Platzhaltern. */
export function alertText(template: string, e: Pick<OverlayTwitchEvent, "name" | "amount" | "tier">): string {
  const amount = e.amount != null ? e.amount.toLocaleString("de-DE") : "";
  return template
    .replace(/\{name\}/g, e.name)
    .replace(/\{amount\}/g, amount)
    .replace(/\{months\}/g, amount)
    .replace(/\{tier\}/g, e.tier ? TIER_LABEL[e.tier] ?? "" : "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Zweite Zeile unter dem Namen (Monate, Stufe …) — kurz und ohne Platzhalter. */
export function alertDetail(e: Pick<OverlayTwitchEvent, "type" | "amount" | "tier">): string | null {
  if (e.type === "sub") {
    const parts = [e.amount && e.amount > 1 ? `${e.amount} Monate` : null, e.tier ? TIER_LABEL[e.tier] : null].filter(Boolean);
    return parts.length ? parts.join(" · ") : null;
  }
  if (e.type === "gift" && e.tier) return TIER_LABEL[e.tier] ?? null;
  return null;
}

/** Soll dieses Ereignis einen Alert auslösen? */
export function alertWanted(config: AlertConfig, e: Pick<OverlayTwitchEvent, "type" | "amount">): boolean {
  const t = config.types[e.type];
  if (!config.enabled || !t?.enabled) return false;
  return (e.amount ?? 1) >= Math.max(1, t.min);
}

/** Beispiele für Vorschau und Test-Alerts. */
export const SAMPLE_EVENTS: Record<TwitchEventType, Omit<OverlayTwitchEvent, "id" | "at" | "test">> = {
  follow: { type: "follow", name: "PixelPilot", amount: null, tier: null, message: null, image: null },
  sub: { type: "sub", name: "OmaFan92", amount: 7, tier: "1000", message: "Beste Community!", image: null },
  gift: { type: "gift", name: "Großzügig", amount: 5, tier: "1000", message: null, image: null },
  cheer: { type: "cheer", name: "BitBaron", amount: 500, tier: null, message: "GG!", image: null },
  raid: { type: "raid", name: "FreundlicherStreamer", amount: 42, tier: null, message: null, image: null },
};

/** Ton je Overlay-Stil für „Wie Stil“. */
const THEME_ALERT_SOUND: Record<ThemePresetKey, Exclude<AlertSound, "theme">> = {
  glass: "chime", neon: "whoosh", flat: "pop", arena: "fanfare", retro: "coin", brutal: "pop", glitch: "glitch", synthwave: "synth",
  leaderboard: "fanfare", levelup: "levelup", blocks: "coin", xmas: "bells", birthday: "sparkle", jubilee: "chime", charity: "sparkle",
};

/** Gespeicherter Ton → tatsächlicher Ton; „Wie Stil“ nimmt den Ton des gerade wirksamen Stils. */
export function resolveAlertSound(sound: AlertSound, preset: ThemePresetKey | null | undefined): Exclude<AlertSound, "theme"> {
  return sound === "theme" ? THEME_ALERT_SOUND[preset ?? "glass"] ?? "chime" : sound;
}
