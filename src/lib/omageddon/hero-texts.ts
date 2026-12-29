// ============================================
// OMAgeddon — Beschreibungen der Figuren, hinter denen echte User stehen
// ============================================
// Admins passen sie in der Werkstatt an. Gespeichert wird nur, was vom Text im Spiel abweicht. Name, Besonderheit und Werte
// bleiben fest: Sie erklären, was die Figur wirklich kann.

import { HERO_LORE } from "./codex";
import { HERO_IDS, HEROES, type HeroId } from "./data";

export interface HeroText { /** Auf dem Startbildschirm */ text: string; /** Im Kodex */ lore: string; /** Bemerkung am Ende des Kodex-Eintrags */ note: string }
export type HeroTexts = Partial<Record<HeroId, Partial<HeroText>>>;

export const HERO_TEXT_LIMITS: Record<keyof HeroText, number> = { text: 100, lore: 260, note: 120 };
const FIELDS = Object.keys(HERO_TEXT_LIMITS) as (keyof HeroText)[];
export const USER_HEROES: HeroId[] = HERO_IDS.filter((id) => HEROES[id].user);

export const defaultHeroText = (id: HeroId): HeroText => ({ text: HEROES[id].text, lore: HERO_LORE[id].text, note: HERO_LORE[id].note });
export const heroText = (id: HeroId, own: HeroTexts): HeroText => ({ ...defaultHeroText(id), ...own[id] });

/** Nimmt nur bekannte Figuren und Felder an, kürzt und lässt weg, was leer ist oder dem Text im Spiel gleicht */
export function cleanHeroTexts(raw: unknown): HeroTexts {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown> | null | undefined>, out: HeroTexts = {};
  for (const id of USER_HEROES) {
    const base = defaultHeroText(id), own: Partial<HeroText> = {};
    for (const k of FIELDS) {
      const v = from[id]?.[k];
      if (typeof v !== "string") continue;
      const t = v.replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, HERO_TEXT_LIMITS[k]).trim();
      if (t && t !== base[k]) own[k] = t;
    }
    if (Object.keys(own).length) out[id] = own;
  }
  return out;
}
export function parseHeroTexts(json: string | null | undefined): HeroTexts {
  try { return cleanHeroTexts(JSON.parse(json ?? "{}")); } catch { return {}; }
}
