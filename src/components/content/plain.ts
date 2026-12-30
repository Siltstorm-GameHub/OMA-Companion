import type { SeriesId } from "@/lib/content/series";
import type { ContentSlide, SlideText } from "@/lib/content/types";

/** Eine Folie ohne Gestaltung: was darauf steht, in einer Form, die jede Stilrichtung setzen kann (StyleDrawings.tsx) */
export interface PlainRow { top?: string; main: string; side?: string; sub?: string; image?: string; missing?: string }
export interface Plain {
  kicker?: string; title?: string; text?: string;
  /** Bild: eigenes, gezeichnete Szene, sonst unser Logo oder ein Platzhalter */
  pic?: { src?: string; scene?: string; missing?: string };
  rows?: PlainRow[];
  /** Zwei Möglichkeiten zum Abstimmen */
  options?: { text: string; symbol: string }[];
  buttons?: string[];
  foot?: string;
}
type Make = (f: SlideText, rows: SlideText[], s: ContentSlide) => Plain;
const percent = (raw: string) => Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
const lines = (...v: string[]) => v.filter(x => x?.trim()).join("\n");

const PLAIN: Record<string, Make> = {
  "kennst:chat": (f, rows) => ({ kicker: f.titel, rows: rows.map(r => ({ top: r.name, main: r.text, side: r.zeit })), foot: f.tippt ? `${f.tippt} schreibt …` : "" }),
  "weisst:fehler": (f, _r, s) => ({ pic: { src: s.image, scene: f.motiv || "lan" }, title: f.titel, text: f.text, buttons: [f.ja, f.nein].filter(Boolean) }),
  "weisst:frage": f => ({ kicker: f.titel, text: lines(f.zeile1, f.zeile2), title: f.frage }),
  "klein:moment": (f, _r, s) => ({ kicker: f.kasten, title: f.knall, pic: { src: s.image }, text: f.satz }),
  "klein:erklaerung": f => ({ title: f.titel, text: f.text }),
  "entscheide:wahl": f => ({ options: [{ text: f.a, symbol: f.symbolA }, { text: f.b, symbol: f.symbolB }] }),
  "entscheide:ergebnis": f => ({ title: f.titel, rows: [{ main: f.a, side: `${percent(f.prozent)}%` }, { main: f.b, side: `${100 - percent(f.prozent)}%` }], foot: f.satz }),
  "reicht:karte": (f, rows) => ({ title: f.titel, rows: rows.map(r => ({ top: r.art, main: r.spiel, side: r.zeit, sub: r.satz })) }),
  "reicht:gericht": (f, rows, s) => ({ kicker: f.art, title: f.spiel, pic: { src: s.image, missing: "Hier fehlt noch ein Bild" }, rows: rows.map(r => ({ main: r.name, side: r.wert })), foot: f.hinweis }),
  "erklaert:begriff": f => ({ title: f.begriff, text: f.satz }),
  "erklaert:bedeutung": f => ({ rows: [{ top: f.oben, main: f.eigentlich }, { top: f.unten, main: f.bei_uns }], foot: f.satz }),
  "stapel:stapel": (f, rows) => ({ title: f.frage, rows: rows.map(r => ({ main: r.text })) }),
  "stapel:beichte": (f, rows) => ({ title: f.titel, rows: rows.map(r => ({ main: r.text })) }),
  "sowars:event": (f, _r, s) => ({ pic: { src: s.image }, title: f.titel, text: f.satz }),
  "sowars:foto": (f, _r, s) => ({ pic: { src: s.image }, text: f.satz }),
  "sowars:zahlen": (_f, rows) => ({ rows: rows.map(r => ({ main: r.text, side: r.wert })) }),
  "gratis:aufmacher": f => ({ title: f.gross, text: f.satz }),
  "gratis:spiele": (_f, rows) => ({ rows: rows.map(r => ({ main: r.titel, sub: lines(r.wo, r.fuer), image: r.image, missing: "Hier fehlt noch das Spielbild" })) }),
  "komm:karte": (f, _r, s) => ({ pic: { src: s.image }, title: f.titel, kicker: f.termin, text: f.text }),
  "komm:schritte": (_f, rows) => ({ rows: rows.map((r, i) => ({ top: `Schritt ${i + 1}`, main: r.titel, sub: r.text })) }),
  "haus:regel": f => ({ kicker: `Hausordnung § ${f.nummer}`, title: f.regel, text: f.zusatz }),
};
/** Für den Test: jeder Aufbau aus series.ts braucht eine schlichte Fassung */
export const PLAIN_KEYS = Object.keys(PLAIN);
export const plainOf = (series: SeriesId, s: ContentSlide): Plain => PLAIN[`${series}:${s.layout}`](s.f, s.rows ?? [], s);
