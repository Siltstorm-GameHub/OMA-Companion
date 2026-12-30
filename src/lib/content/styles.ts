/**
 * Stilrichtungen und Farbvarianten der Social-Media-Redaktion. Jede Serie hat eine eigene Stilrichtung, für die ihre Folien gezeichnet
 * sind (SeriesCanvas.tsx); in den anderen werden sie aus Bausteinen gesetzt (StyleDrawings.tsx). Client-sicher.
 */
import type { SeriesId } from "./series";
import type { ContentSlide } from "./types";

export interface Palette {
  /** Bildhintergrund und Schrift darauf */
  bg: string; ink: string;
  /** Erste und zweite Akzentfläche mit Schrift */
  a: string; aInk: string; b: string; bInk: string;
  /** Innere Fläche: Zettel, Karte, Sprechblase, Tafel */
  paper: string; pInk: string;
  /** Hervorhebung */
  hi: string;
}
export interface Tone { id: string; name: string; p: Palette }
const NIGHT = "#0c0d14", WHITE = "#ffffff", BLK = "#111111", INK = "#2e2018", CREAM = "#fff6e3";
const tone = (id: string, name: string, p: Palette): Tone => ({ id, name, p });

/** Die erste Farbvariante ist jeweils die ursprüngliche */
export const STYLES = [
  { id: "klassisch", name: "Standard", tones: [
    tone("tuerkis", "Türkis", { bg: "#0a0a10", ink: "#f4f4fa", a: "#2dd4bf", aInk: "#062a26", b: "#2dd4bf", bInk: "#062a26", paper: "#191927", pInk: "#f4f4fa", hi: "#1c5f5c" }),
    tone("violett", "Violett", { bg: "#0c0914", ink: "#f4f4fa", a: "#a78bfa", aInk: "#1a0f38", b: "#a78bfa", bInk: "#1a0f38", paper: "#1c182b", pInk: "#f4f4fa", hi: "#4c3a94" }),
    tone("gold", "Gold", { bg: "#0e0b08", ink: "#f8f5ee", a: "#fbbf24", aInk: "#2a1a02", b: "#fbbf24", bInk: "#2a1a02", paper: "#211c15", pInk: "#f8f5ee", hi: "#6e4f12" }),
    tone("rot", "Rot", { bg: "#10080b", ink: "#faf3f5", a: "#fb7185", aInk: "#340a14", b: "#fb7185", bInk: "#340a14", paper: "#24161b", pInk: "#faf3f5", hi: "#7a2236" }),
  ] },
  { id: "original", name: "OMA Originals", tones: [
    tone("logo", "Rot und Türkis", { bg: "#14070a", ink: "#ffffff", a: "#9b1c24", aInk: "#ffffff", b: "#2dd4bf", bInk: "#062a26", paper: "#2a0f14", pInk: "#ffffff", hi: "#5e1219" }),
    tone("gala", "Schwarz und Gold", { bg: "#0b0a08", ink: "#fff8e6", a: "#e3b64c", aInk: "#1f1604", b: "#e3b64c", bInk: "#1f1604", paper: "#211c10", pInk: "#fff8e6", hi: "#57431a" }),
    tone("tanne", "Tannengrün und Gold", { bg: "#06170f", ink: "#fff8e6", a: "#a8232c", aInk: "#ffffff", b: "#ecc668", bInk: "#1f1604", paper: "#0f2c1f", pInk: "#fff8e6", hi: "#1d5a3c" }),
    tone("nachtblau", "Nachtblau und Cyan", { bg: "#080d22", ink: "#ffffff", a: "#4338ca", aInk: "#ffffff", b: "#67e8f9", bInk: "#08233a", paper: "#141c40", pInk: "#ffffff", hi: "#2a2f7e" }),
  ] },
  { id: "chat", name: "Gruppenchat", tones: [
    tone("flieder", "Flieder", { bg: "#dcd3f2", ink: "#14161f", a: "#2dd4bf", aInk: "#14161f", b: "#6a3fb0", bInk: "#0b5e54", paper: WHITE, pInk: "#14161f", hi: "#efeaf9" }),
    tone("nacht", "Nacht", { bg: "#161a2b", ink: "#f2f3fa", a: "#2dd4bf", aInk: "#0c1a1a", b: "#b9a5ff", bInk: "#0a463f", paper: "#2a3048", pInk: "#f2f3fa", hi: "#2a3048" }),
    tone("pfirsich", "Pfirsich", { bg: "#ffd8c4", ink: "#3a1c12", a: "#ff8f66", aInk: "#2b1008", b: "#a83c22", bInk: "#571a08", paper: WHITE, pInk: "#3a1c12", hi: "#ffece2" }),
    tone("himmel", "Himmel", { bg: "#cbe4f8", ink: "#10263c", a: "#6bb8f5", aInk: "#0a1c2e", b: "#1d5fa5", bInk: "#0b335c", paper: WHITE, pInk: "#10263c", hi: "#e6f2fc" }),
  ] },
  { id: "rechner", name: "Alter Rechner", tones: [
    tone("petrol", "Petrol", { bg: "#0b7f7c", ink: WHITE, a: "#101a86", aInk: WHITE, b: "#101a86", bInk: WHITE, paper: "#c6c6c6", pInk: BLK, hi: "#ffd800" }),
    tone("blau", "Blau", { bg: "#3a6ea5", ink: WHITE, a: "#0a246a", aInk: WHITE, b: "#0a246a", bInk: WHITE, paper: "#d4d0c8", pInk: BLK, hi: "#ffd800" }),
    tone("pflaume", "Pflaume", { bg: "#6b3f69", ink: WHITE, a: "#4a1942", aInk: WHITE, b: "#4a1942", bInk: WHITE, paper: "#d3c9d3", pInk: BLK, hi: "#ffd800" }),
    tone("wueste", "Wüste", { bg: "#a8663a", ink: WHITE, a: "#5c2f12", aInk: WHITE, b: "#5c2f12", bInk: WHITE, paper: "#dccfb8", pInk: BLK, hi: "#ffd800" }),
  ] },
  { id: "comic", name: "Comic", tones: [
    tone("tuerkis", "Türkis", { bg: WHITE, ink: BLK, a: "#2dd4bf", aInk: BLK, b: "#ef4e4e", bInk: WHITE, paper: "#ffd9a8", pInk: BLK, hi: "#ffe14d" }),
    tone("blau", "Blau", { bg: WHITE, ink: BLK, a: "#4aa8ff", aInk: BLK, b: "#2457c5", bInk: WHITE, paper: "#d8ecff", pInk: BLK, hi: "#ffb03a" }),
    tone("lila", "Lila", { bg: WHITE, ink: BLK, a: "#b18cff", aInk: BLK, b: "#6a3fb0", bInk: WHITE, paper: "#ece1ff", pInk: BLK, hi: "#a5f06b" }),
    tone("orange", "Orange", { bg: WHITE, ink: BLK, a: "#ff9d4d", aInk: BLK, b: "#c3262e", bInk: WHITE, paper: "#ffe9c9", pInk: BLK, hi: "#8fe3ff" }),
  ] },
  { id: "arcade", name: "Arcade", tones: [
    tone("weltraum", "Weltraum", { bg: "#1b1040", ink: WHITE, a: "#ff5a7a", aInk: "#1b1040", b: "#2dd4bf", bInk: "#1b1040", paper: "#3a2b70", pInk: "#9d8cff", hi: "#ffe14d" }),
    tone("handheld", "Handheld", { bg: "#10291a", ink: "#e9ffd6", a: "#9be564", aInk: "#10291a", b: "#d3f59a", bInk: "#10291a", paper: "#24502f", pInk: "#5f9c53", hi: "#f2ffc9" }),
    tone("abendrot", "Abendrot", { bg: "#3a0f2e", ink: WHITE, a: "#ff9a3c", aInk: "#3a0f2e", b: "#ff6f91", bInk: "#3a0f2e", paper: "#642450", pInk: "#d9709f", hi: "#ffe14d" }),
    tone("eis", "Eis", { bg: "#0a2342", ink: WHITE, a: "#5fd0ff", aInk: "#0a2342", b: "#a9f0e0", bInk: "#0a2342", paper: "#1c4470", pInk: "#5f97d0", hi: "#ffffff" }),
  ] },
  { id: "tafel", name: "Tageskarte", tones: [
    tone("gruen", "Grüne Tafel", { bg: "#8a5a35", ink: "#f4f1e4", a: "#ffd36b", aInk: "#20352d", b: "#ffd36b", bInk: "#20352d", paper: "#20352d", pInk: "#f4f1e4", hi: "#ffd36b" }),
    tone("schwarz", "Schwarze Tafel", { bg: "#b98d5e", ink: "#f4f1e4", a: "#ff9f80", aInk: "#22252b", b: "#ff9f80", bInk: "#22252b", paper: "#22252b", pInk: "#f4f1e4", hi: "#ff9f80" }),
    tone("blau", "Blaue Tafel", { bg: "#d9cbb2", ink: "#f4f1e4", a: "#9ad8ff", aInk: "#1c3350", b: "#9ad8ff", bInk: "#1c3350", paper: "#1c3350", pInk: "#f4f1e4", hi: "#9ad8ff" }),
    tone("weinrot", "Weinrote Tafel", { bg: "#5b3a24", ink: "#f9efe2", a: "#ffc48a", aInk: "#4d1c27", b: "#ffc48a", bInk: "#4d1c27", paper: "#4d1c27", pInk: "#f9efe2", hi: "#ffc48a" }),
  ] },
  { id: "plakat", name: "Plakat", tones: [
    tone("tuerkis", "Türkis und Rot", { bg: NIGHT, ink: WHITE, a: "#2dd4bf", aInk: NIGHT, b: "#8b2020", bInk: WHITE, paper: "#1b1e2b", pInk: "#8a90a8", hi: "#2dd4bf" }),
    tone("gelb", "Gelb und Blau", { bg: "#0d1530", ink: WHITE, a: "#ffd23c", aInk: "#0d1530", b: "#1f3f8f", bInk: WHITE, paper: "#1b264b", pInk: "#93a0cc", hi: "#ffd23c" }),
    tone("koralle", "Koralle und Pflaume", { bg: "#1c1226", ink: WHITE, a: "#ff8f78", aInk: "#1c1226", b: "#4a1f52", bInk: WHITE, paper: "#30203f", pInk: "#a893b8", hi: "#ff8f78" }),
    tone("limette", "Limette und Violett", { bg: "#150f24", ink: WHITE, a: "#c6f04d", aInk: "#150f24", b: "#4b2a85", bInk: WHITE, paper: "#271d40", pInk: "#9c8fbd", hi: "#c6f04d" }),
  ] },
  { id: "fotoalbum", name: "Fotoalbum", tones: [
    tone("kork", "Kork", { bg: "#c9a27a", ink: INK, a: "#d63c3c", aInk: WHITE, b: "#123f5c", bInk: WHITE, paper: "#fffdf6", pInk: INK, hi: "#f7e48c" }),
    tone("rose", "Rosé", { bg: "#e9c1bb", ink: "#4a1f28", a: "#c8405c", aInk: WHITE, b: "#7a2f45", bInk: WHITE, paper: "#fffaf8", pInk: "#4a1f28", hi: "#f6e0a8" }),
    tone("salbei", "Salbei", { bg: "#b3c6a4", ink: "#22331f", a: "#c65a2e", aInk: WHITE, b: "#33552f", bInk: WHITE, paper: "#fdfdf4", pInk: "#22331f", hi: "#f3dc8e" }),
    tone("schiefer", "Schiefer", { bg: "#4d5866", ink: WHITE, a: "#cf4430", aInk: WHITE, b: "#2c5a86", bInk: WHITE, paper: "#fbfaf6", pInk: "#232a33", hi: "#cfe3f2" }),
  ] },
  { id: "sammelkarte", name: "Sammelkarte", tones: [
    tone("gold", "Blau und Gold", { bg: "#123f5c", ink: WHITE, a: "#ffc93c", aInk: "#1a1a22", b: "#2dd4bf", bInk: "#1a1a22", paper: "#fff7e0", pInk: "#1a1a22", hi: "#ffc93c" }),
    tone("silber", "Weinrot und Silber", { bg: "#5a1626", ink: WHITE, a: "#d7dee4", aInk: "#1a1a22", b: "#f0a08c", bInk: "#1a1a22", paper: "#fbfbfb", pInk: "#1a1a22", hi: "#d7dee4" }),
    tone("smaragd", "Smaragd und Kupfer", { bg: "#12442f", ink: WHITE, a: "#f0a468", aInk: "#1a1a22", b: "#9fe0b4", bInk: "#1a1a22", paper: "#fdf6ea", pInk: "#1a1a22", hi: "#f0a468" }),
    tone("holo", "Violett und Türkis", { bg: "#35205e", ink: WHITE, a: "#5fe3d2", aInk: "#1a1a22", b: "#ff9fd0", bInk: "#1a1a22", paper: "#f7f4ff", pInk: "#1a1a22", hi: "#5fe3d2" }),
  ] },
  { id: "eintrittskarte", name: "Eintrittskarte", tones: [
    tone("rosa", "Rosa", { bg: "#f6b8c4", ink: "#8b2020", a: "#8b2020", aInk: CREAM, b: "#8b2020", bInk: CREAM, paper: CREAM, pInk: "#8b2020", hi: "#f6b8c4" }),
    tone("mint", "Mint", { bg: "#b5e2cf", ink: "#14523f", a: "#14523f", aInk: "#f4fff9", b: "#14523f", bInk: "#f4fff9", paper: "#f8fff9", pInk: "#14523f", hi: "#b5e2cf" }),
    tone("sonne", "Sonnengelb", { bg: "#ffd05a", ink: "#5a2450", a: "#5a2450", aInk: "#fff8e6", b: "#5a2450", bInk: "#fff8e6", paper: "#fff8e6", pInk: "#5a2450", hi: "#ffd05a" }),
    tone("himmel", "Himmelblau", { bg: "#b7d6f2", ink: "#1d3a6e", a: "#1d3a6e", aInk: "#f5faff", b: "#1d3a6e", bInk: "#f5faff", paper: "#f7fbff", pInk: "#1d3a6e", hi: "#b7d6f2" }),
  ] },
  { id: "schild", name: "Schild", tones: [
    tone("gruen", "Grüne Tür", { bg: "#2f4a3e", ink: CREAM, a: "#8b2020", aInk: CREAM, b: "#2f4a3e", bInk: CREAM, paper: CREAM, pInk: INK, hi: "#b9ad94" }),
    tone("blau", "Blaue Tür", { bg: "#27425f", ink: CREAM, a: "#1f4f86", aInk: CREAM, b: "#27425f", bInk: CREAM, paper: "#fbf8ef", pInk: "#1c2733", hi: "#b9ad94" }),
    tone("rot", "Rote Tür", { bg: "#7c2a26", ink: CREAM, a: "#7c2a26", aInk: CREAM, b: "#7c2a26", bInk: CREAM, paper: CREAM, pInk: INK, hi: "#c9b48c" }),
    tone("holz", "Holztür", { bg: "#8a5f3d", ink: CREAM, a: "#2f5a45", aInk: CREAM, b: "#6b4527", bInk: CREAM, paper: "#fffaf0", pInk: INK, hi: "#c2ae88" }),
  ] },
] as const satisfies readonly { id: string; name: string; tones: readonly Tone[] }[];
export type StyleId = (typeof STYLES)[number]["id"];

export const NATIVE_STYLE: Record<SeriesId, StyleId> = {
  kennst: "chat", weisst: "rechner", klein: "comic", entscheide: "arcade", reicht: "tafel", erklaert: "plakat", stapel: "fotoalbum", sowars: "sammelkarte", gratis: "plakat", komm: "eintrittskarte", haus: "schild",
};

/** Gewählte Stilrichtung mit Farbvariante */
export interface Look { look: StyleId; tone: string }
export const nativeLook = (series: SeriesId): Look => ({ look: NATIVE_STYLE[series], tone: styleById(NATIVE_STYLE[series]).tones[0].id });
export const styleById = (id: StyleId) => STYLES.find(s => s.id === id)!;
/** Nur bekannte Kombinationen; eine unbekannte Farbe wird zur ersten der Stilrichtung */
export function cleanLook(raw: unknown): Look | null {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const style = STYLES.find(s => s.id === v.look);
  return style ? { look: style.id, tone: (style.tones.find(t => t.id === v.tone) ?? style.tones[0]).id } : null;
}
export const paletteOf = (l: Look): Palette => { const s = styleById(l.look); return (s.tones.find(t => t.id === l.tone) ?? s.tones[0]).p; };
export const lookLabel = (l: Look) => { const s = styleById(l.look); return `${s.name}, ${(s.tones.find(t => t.id === l.tone) ?? s.tones[0]).name}`; };

/** Eigene Wahl eines Beitrags oder einer Vorlage, null = keine getroffen. Sie steht auf jeder Folie und ist überall gleich. */
export const ownLook = (slides: Pick<ContentSlide, "look" | "tone">[]): Look | null => slides.map(cleanLook).find(Boolean) ?? null;
/** Wahl auf alle Folien schreiben, null = entfernen */
export function withLook<S extends Pick<ContentSlide, "look" | "tone">>(slides: S[], l: Look | null): S[] {
  return slides.map(s => { const { look: _l, tone: _t, ...rest } = s; void _l; void _t; return { ...rest, ...(l ?? {}) } as S; });
}

/** Vorgabe für Beiträge zu OMA Originals, geht der Voreinstellung der Serie vor. Änderbar wie bei einer Serie, Schlüssel „original“. */
export const ORIGINAL_LOOK: Look = { look: "original", tone: "logo" };

/** Voreinstellung je Serie (BotConfig): gilt für alle Ideen der Serie ohne eigene Wahl */
export const LOOKS_KEY = "content_looks";
export type LookKey = SeriesId | "original";
export type SeriesLooks = Partial<Record<LookKey, Look>>;
export const isLookKey = (v: unknown): v is LookKey => v === "original" || (typeof v === "string" && Object.hasOwn(NATIVE_STYLE, v));
export const baseLook = (key: LookKey): Look => (key === "original" ? ORIGINAL_LOOK : nativeLook(key));
export function parseLooks(json: string | null | undefined): SeriesLooks {
  let v: Record<string, unknown> = {};
  try { v = JSON.parse(json ?? "{}") ?? {}; } catch { /* unlesbar = keine Voreinstellung */ }
  return Object.fromEntries([...(Object.keys(NATIVE_STYLE) as SeriesId[]), "original" as const].flatMap(id => { const l = cleanLook(v[id]); return l ? [[id, l]] : []; }));
}
/** Folien ohne eigene Wahl bekommen die Voreinstellung ihrer Serie */
export const applyLooks = <S extends Pick<ContentSlide, "look" | "tone">>(series: SeriesId, slides: S[], looks: SeriesLooks): S[] => (ownLook(slides) || !looks[series] ? slides : withLook(slides, looks[series]!));
