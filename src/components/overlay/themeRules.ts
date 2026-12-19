/**
 * Eigene Design-Regeln der Streamer: „Bei Rocket League Arena“, „Bei der Reihe X Synthwave“. Eine Regel
 * ersetzt den Grundstil, solange sie passt:
 *  - Reihe: beim Streamen eines Events dieser Reihe.
 *  - Spiel: beim Streamen eines Events mit diesem Spiel — oder ohne Event, wenn die Twitch-Kategorie
 *    des laufenden Streams das Spiel ist.
 * Reihen-Regeln gehen Spiel-Regeln vor. Den Look eines Events (eventLook.ts) betrifft das nicht: Er liegt
 * je nach Wahl darüber, bei OMA Originals immer. Bewusst ohne React (Server und Einstellungen nutzen es).
 */
import { gameKeysMatch, gameNameKey } from "@/lib/games/slug";
import { sanitizeTheme, type OverlayTheme } from "./theme";

export type ThemeRuleKind = "game" | "series";

export type ThemeRule = {
  id: string;
  kind: ThemeRuleKind;
  /** Spielname bzw. ID der Eventreihe. */
  key: string;
  /** Anzeigename (Spiel bzw. Name der Reihe zum Zeitpunkt des Anlegens). */
  label: string;
  theme: OverlayTheme;
};

export const THEME_RULES_MAX = 12;
const TEXT_MAX = 80;

/** Was gerade gestreamt wird — Grundlage für die Auswahl der Regel. */
export type ThemeRuleContext = { seriesId?: string | null; game?: string | null };

function text(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, TEXT_MAX) : "";
}

/** Gespeicherte Regeln prüfen: Unbekanntes und Doppeltes fällt still weg. */
export function sanitizeThemeRules(raw: unknown): ThemeRule[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const rules: ThemeRule[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const kind = o.kind === "game" || o.kind === "series" ? o.kind : null;
    const key = text(o.key);
    if (!kind || !key) continue;
    const dedupe = `${kind}:${kind === "game" ? gameNameKey(key) : key}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    rules.push({
      id: text(o.id) || dedupe,
      kind, key,
      label: text(o.label) || key,
      theme: sanitizeTheme(o.theme),
    });
    if (rules.length >= THEME_RULES_MAX) break;
  }
  return rules;
}

/** Die passende Regel: erst die Reihe, dann das Spiel. */
export function matchThemeRule(rules: ThemeRule[], ctx: ThemeRuleContext): ThemeRule | null {
  if (ctx.seriesId) {
    const s = rules.find(r => r.kind === "series" && r.key === ctx.seriesId);
    if (s) return s;
  }
  if (ctx.game) {
    const key = gameNameKey(ctx.game);
    const g = rules.find(r => r.kind === "game" && gameKeysMatch(gameNameKey(r.key), key));
    if (g) return g;
  }
  return null;
}

/** Grundstil des Overlays: passende Regel, sonst der eigene Stil. */
export function baseOverlayTheme(own: OverlayTheme, rules: ThemeRule[], ctx: ThemeRuleContext): { theme: OverlayTheme; rule: ThemeRule | null } {
  const rule = matchThemeRule(rules, ctx);
  return { theme: rule?.theme ?? own, rule };
}
