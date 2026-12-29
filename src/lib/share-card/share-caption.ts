/**
 * Fertiger Beitragstext zum Kopieren im Teilen-Dialog. Reine Funktionen — Namen kommen schon mit
 * Sichtbarkeit an (names null = Person möchte nicht genannt werden: Bestwerte entfallen
 * dann, auf dem Podium steht wie auf den Bildern "Mitglied").
 */
import { STORY_TAGS } from "@/lib/stories/story-slides";
import type { Tile } from "./share-stats";

export interface CaptionLine { label: string; names: string | null; value: string }
export interface CaptionPlace { place: number; name: string | null; value?: string }

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join("\n\n");
const lines = (list: (string | null)[]) => list.filter(Boolean).join("\n");

/** "Overwatch 2" → "#overwatch2" */
export function gameTag(game: string | null | undefined): string {
  const t = (game ?? "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[^a-z0-9]/g, "");
  return t.length > 1 && /[a-z]/.test(t) ? `#${t}` : "";
}

export const captionTags = (game?: string | null) => [STORY_TAGS, gameTag(game)].filter(Boolean).join(" ");

const podium = (list: CaptionPlace[]) => lines(list.filter(p => p.place <= 3).slice(0, 4)
  .map(p => `${p.place}. ${p.name ?? "Mitglied"}${p.value ? ` (${p.value})` : ""}`));
/** "Bestwert: Kills" → "Bestwert Kills", weil danach noch ein Doppelpunkt kommt */
const plain = (label: string) => label.replace(/: /g, " ");
const facts = (list: CaptionLine[], max: number) => lines(list.filter(h => h.names).slice(0, max)
  .map(h => `• ${plain(h.label)}: ${h.names}${h.value ? ` (${h.value})` : ""}`));
const own = (tiles: Tile[], max: number) => lines(tiles.slice(0, max).map(t => `• ${t.value} ${t.label}`));

export function eventCaption(e: { title: string; game: string | null; infos: { label: string; text: string }[] }): string {
  const get = (label: string) => e.infos.find(i => i.label === label)?.text;
  return join(
    `${e.title}: Sei dabei!`,
    lines([e.game ? `Spiel: ${e.game}` : null, get("WANN") ? `Wann: ${get("WANN")}` : null, get("PLÄTZE") ? `Plätze: ${get("PLÄTZE")}` : null]),
    "Neue Gesichter sind willkommen.",
  );
}

export function resultCaption(e: { title: string; players: number; ranking: CaptionPlace[]; highlights: CaptionLine[] }): string {
  return join(
    `${e.title}: Das war’s!`,
    podium(e.ranking),
    facts(e.highlights, 3),
    e.players > 1 ? `Danke an alle ${e.players}, die dabei waren.` : null,
  );
}

export function seriesCaption(s: {
  name: string; season: number | null; archived: boolean; terms: number; table: CaptionPlace[]; highlights: CaptionLine[]; next: string | null;
}): string {
  const terms = `${s.terms} ${s.terms === 1 ? "Termin" : "Terminen"}`;
  const name = s.season ? `${s.name}, Saison ${s.season}` : s.name;
  return join(
    s.archived ? `${name}: Die Saison ist entschieden!` : s.terms > 0 ? `${name}: So steht es nach ${terms}.` : `${name}: Spiel mit!`,
    podium(s.table),
    facts(s.highlights, 3),
    s.next ? `Nächster Termin: ${s.next}` : null,
  );
}

export function personalCaption(p: { title: string; place: number | null; total: number; tiles: Tile[]; moments: { label: string; value: string }[] }): string {
  return join(
    `${p.title}: Das war mein Weg.`,
    p.place ? `Platz ${p.place} von ${p.total}` : null,
    lines([own(p.tiles, 2), lines(p.moments.slice(0, 4).map(m => `• ${plain(m.label)}: ${m.value}`))]),
  );
}
