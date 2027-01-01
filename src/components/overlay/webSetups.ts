/** Fertige Setups für den OBS-Link: ein Klick setzt alle Kacheln beider Ansichten. Maße in px bei 1920×1080. */
import { webPosition, type WebOverlay, type WebTiles } from "./webOverlay";
import type { LayoutEntry } from "./types";

export type WebSetup = { key: string; label: string; hint: string; profile: WebTiles; event: WebTiles };

const at = (x: number, y: number, scale?: number): LayoutEntry => ({
  x: Math.round((x / 1920) * 10000) / 100, y: Math.round((y / 1080) * 10000) / 100, ...(scale ? { scale } : {}),
});
/** Kacheln sind 460 px breit: Leisten 90 px hoch, Karten 200 px. Randabstand 28 px, dazwischen 16 px. */
const LEFT = 28, RIGHT = 1920 - 28 - 460, BOTTOM = 1080 - 28 - 90;
const big = at(1920 - 28 - 598, 28, 1.3); // XL, rechtsbündig

export const WEB_SETUPS: WebSetup[] = [
  {
    key: "standard", label: "Standard", hint: "Logo unten, Infos in den Ecken",
    profile: { brand: webPosition("profile", "brand"), nextEvent: webPosition("profile", "nextEvent"), community: webPosition("profile", "community"), lastFollower: webPosition("profile", "lastFollower") },
    event: { brand: webPosition("event", "brand"), bracket: webPosition("event", "bracket"), table: webPosition("event", "table"), seriesTable: webPosition("event", "seriesTable"), lastFollower: webPosition("event", "lastFollower") },
  },
  {
    key: "minimal", label: "Minimal", hint: "Nur Logo und letzter Follower",
    profile: { brand: at(LEFT, BOTTOM), lastFollower: at(LEFT + 476, BOTTOM) },
    event: { brand: at(LEFT, BOTTOM), lastFollower: at(LEFT + 476, BOTTOM) },
  },
  {
    key: "turnier", label: "Turnier groß", hint: "Tabelle und Turnierbaum extra groß",
    profile: { brand: at(LEFT, BOTTOM), nextEvent: at(RIGHT, 28), lastFollower: at(LEFT + 476, BOTTOM) },
    event: { brand: at(LEFT, BOTTOM), bracket: big, table: big, seriesTable: big, lastFollower: at(LEFT + 476, BOTTOM) },
  },
  {
    key: "spalte", label: "Rechte Spalte", hint: "Alles untereinander am rechten Rand",
    profile: { brand: at(RIGHT, 28), lastFollower: at(RIGHT, 134), nextEvent: at(RIGHT, 240), community: at(RIGHT, 456) },
    event: { brand: at(RIGHT, 28), lastFollower: at(RIGHT, 134), bracket: at(RIGHT, 240), table: at(RIGHT, 240), seriesTable: at(RIGHT, 240) },
  },
];

const plain = (t: WebTiles) => JSON.stringify(Object.entries(t).map(([k, e]) => [k, e!.x, e!.y, e!.scale ?? 1]).sort());
/** Welches Setup ist gerade unverändert aktiv? */
export const activeSetup = (w: WebOverlay): string | null =>
  WEB_SETUPS.find(s => plain(s.profile) === plain(w.profile) && plain(s.event) === plain(w.event))?.key ?? null;
export const applySetup = (w: WebOverlay, s: WebSetup): WebOverlay => ({ ...w, profile: { ...s.profile }, event: { ...s.event } });
