import { type CSSProperties, type ReactNode } from "react";
import { At, Box, Col } from "@/components/stories/parts";
import type { Palette } from "@/lib/content/styles";
import type { ContentSlide, SlideText } from "@/lib/content/types";
import { countLines, fitText } from "@/lib/stories/fit-text";
import { LOOK_FONTS, LOOK_TEXT_FONT, type DrawnLook } from "@/lib/stories/looks";

/** Gemeinsame Bausteine der Folien: Maße, eingepasste Texte, Fenster, Pixelbilder. Laufen in der App und in Satori. */

export type ContentFormat = "post" | "portrait";
export const CONTENT_SIZES: Record<ContentFormat, { width: number; height: number }> = {
  post: { width: 1080, height: 1350 }, portrait: { width: 1080, height: 1920 },
};

export interface Ctx { s: ContentSlide; f: SlideText; rows: SlideText[]; h: number; P: boolean; H: number; logo: string; p: Palette }
export interface Drawing {
  /** Farben als Rolle in der Palette */
  bg: keyof Palette;
  ink: keyof Palette;
  /** Schriftfarbe des Kontonamens, wenn er auf einer anderen Fläche steht */
  foot?: keyof Palette;
  /** Fläche hinter dem Inhalt, über das ganze Bild */
  back?: (c: Ctx) => ReactNode;
  draw: (c: Ctx) => ReactNode;
}

export const W = 952;
export const NIGHT = "#0c0d14", BLK = "#111111";

export type FontId = DrawnLook | "text";
export const EM: Record<FontId, number> = { plakat: 0.48, fotoalbum: 0.49, comic: 0.45, sammelkarte: 0.48, eintrittskarte: 0.6, arcade: 1.02, text: 0.54 };
export const TEXT = `'${LOOK_TEXT_FONT.name}', sans-serif`;
export const family = (f: FontId) => (f === "text" ? TEXT : `'${LOOK_FONTS[f].name}', ${TEXT}`);
export const sizeOf = (font: FontId, text: string, w: number, max: number, lines: number, min = 22) => fitText(text, { width: w, max, lines, min, em: EM[font] });

/** Text in einer Look-Schrift, der sich in Breite × Zeilen einpasst. Eigene Zeilenumbrüche bleiben. */
export function T({ font, text, w = W, max, lines = 1, min, lh = 1.08, center, right, style }: {
  font: FontId; text: string; w?: number; max: number; lines?: number; min?: number; lh?: number; center?: boolean; right?: boolean; style?: CSSProperties;
}) {
  if (!text.trim()) return null;
  const parts = text.split("\n");
  const per = Math.max(1, Math.floor(lines / parts.length));
  const size = Math.min(...parts.map(p => sizeOf(font, p, w, max, per, min)));
  return (
    <Col style={{ width: w, fontFamily: family(font), fontSize: size, lineHeight: lh, ...(font === "plakat" || font === "comic" ? { textTransform: "uppercase" } : {}), ...style }}>
      {parts.map((p, i) => <Box key={i} style={{ width: w, minHeight: size * 0.5, ...(center ? { justifyContent: "center", textAlign: "center" } : right ? { justifyContent: "flex-end", textAlign: "right" } : {}) }}>{p}</Box>)}
    </Col>
  );
}

export const bevel = (n: number, inset = false): CSSProperties => {
  const [a, b] = inset ? ["#444444", "#ffffff"] : ["#ffffff", "#444444"];
  return { borderTop: `${n}px solid ${a}`, borderLeft: `${n}px solid ${a}`, borderRight: `${n}px solid ${b}`, borderBottom: `${n}px solid ${b}` };
};
/** Fett gibt es in der Textschrift nicht (Satori hat nur eine Stärke), darum mit Schattenkante */
export const bold = (color = BLK): CSSProperties => ({ textShadow: `1px 0 0 ${color}` });
export function Win({ x, y, w, h, title, p, children }: { x: number; y: number; w: number; h: number; title: string; p: Palette; children: ReactNode }) {
  return (
    <Col style={{ position: "absolute", left: x, top: y, width: w, height: h, background: p.paper, color: p.pInk, ...bevel(6), boxShadow: "8px 8px 0 rgba(0,0,0,0.25)" }}>
      <Box style={{ background: p.a, height: 68, padding: "0 12px 0 20px", alignItems: "center", justifyContent: "space-between" }}>
        <Box style={{ fontFamily: TEXT, fontSize: 38, color: "#ffffff", ...bold("#ffffff") }}>{title}</Box>
        <Box style={{ background: p.paper, width: 52, height: 48, alignItems: "center", justifyContent: "center", ...bevel(4) }}>
          <svg width={22} height={22} viewBox="0 0 22 22"><path d="M3 3L19 19M19 3L3 19" stroke={BLK} strokeWidth={4} /></svg>
        </Box>
      </Box>
      <Col style={{ position: "relative", flex: 1 }}>{children}</Col>
    </Col>
  );
}
export const WinButton = ({ text, w, p }: { text: string; w: number; p: Palette }) => <Box style={{ width: w, height: 98, background: p.paper, alignItems: "center", justifyContent: "center", ...bevel(6) }}><T font="text" text={text} w={w - 30} max={44} center /></Box>;
/** Fließtext mit Absätzen, so groß, dass er in die Höhe passt */
export function Para({ text, w, h, max, center }: { text: string; w: number; h: number; max: number; center?: boolean }) {
  const parts = text.split("\n");
  let size = max;
  while (size > 24 && parts.reduce((a, p) => a + (p.trim() ? countLines(p, w, size, EM.text) : 0.7), 0) * size * 1.32 > h) size -= 2;
  return <Col style={{ width: w, fontFamily: TEXT, fontSize: size, lineHeight: 1.32 }}>{parts.map((p, i) => <Box key={i} style={{ width: w, minHeight: size * 0.7, ...(center ? { justifyContent: "center", textAlign: "center" } : {}) }}>{p}</Box>)}</Col>;
}

export const PIXELS: Record<string, string[]> = {
  pad: ["0111111110", "1101111011", "1000110101", "1101111011", "1111111111", "1110000111", "1100000011"],
  netz: ["0011100", "0100010", "1001001", "0010100", "0000000", "0001000"],
  herz: ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"],
  mond: ["0011110", "0111000", "1110000", "1110000", "1110001", "0111111", "0011110"],
  sonne: ["1001001", "0101010", "0011100", "1111111", "0011100", "0101010", "1001001"],
  schwert: ["00000011", "00000111", "00001110", "10011100", "11111000", "01110000", "11101000", "11000000"],
  tasse: ["0101000", "0010100", "1111110", "1111101", "1111101", "1111110", "0111100"],
  pokal: ["11111111", "10111101", "10111101", "01111110", "00111100", "00011000", "00111100"],
};
export function Pixels({ id, h, color }: { id: string; h: number; color: string }) {
  const rows = PIXELS[id] ?? PIXELS.pad, cols = rows[0].length, u = h / rows.length;
  return <svg width={cols * u} height={h} viewBox={`0 0 ${cols} ${rows.length}`} shapeRendering="crispEdges">{rows.flatMap((r, y) => [...r].map((p, x) => (p === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={color} /> : null))).filter(Boolean)}</svg>;
}
const STARS = [[0.08, 0.06], [0.91, 0.11], [0.48, 0.03], [0.03, 0.52], [0.975, 0.76], [0.02, 0.88], [0.65, 0.965], [0.97, 0.36]];
export const stars = (c: Ctx) => <>{STARS.map(([x, y], i) => <At key={i} x={x * 1080} y={y * c.H} w={14} h={14} style={{ background: c.p.pInk }} />)}</>;
/** Standard-Design: dunkler Grund mit Farbschein, oben eine Linie in der Akzentfarbe */
export const glow = (c: Ctx) => (
  <>
    <At x={0} y={0} w={1080} h={c.H} style={{ background: `linear-gradient(155deg, ${c.p.hi} 0%, ${c.p.bg} 46%, ${c.p.bg} 72%, ${c.p.paper} 100%)` }} />
    <At x={0} y={0} w={1080} h={14} style={{ background: c.p.a }} />
  </>
);
const HEX = (cx: number, cy: number, r: number) => [[0, -1], [0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5]].map(([x, y]) => `${(cx + x * r).toFixed(1)},${(cy + y * r).toFixed(1)}`).join(" ");
/** OMA Originals: Waben nach dem Sechseck im Logo, Rahmen mit gekappten Ecken und das Siegel „OMA Original“ */
export const honeycomb = (c: Ctx) => {
  const H = c.H, r = 118, dx = r * 1.732, cells: [number, number, number][] = [];
  for (let y = 0; y * r * 1.5 < H + r; y++) for (let x = 0; x < 7; x++) {
    const cx = x * dx + (y % 2 ? dx / 2 : 0), cy = y * r * 1.5, d = Math.abs(cx / 1080 + cy / H - 1);
    // Kräftig nur in den Ecken oben rechts und unten links, hinter dem Text bleibt es ruhig
    const o = Math.abs(cx / 1080 - cy / H) * 0.75 - d * 0.35;
    if (o > 0.12) cells.push([cx, cy, Math.min(0.9, o)]);
  }
  const m = 26, k = 60, x2 = 1080 - m, y2 = H - m, top = c.P ? 262 : 62;
  return (
    <>
      <svg width={1080} height={H} viewBox={`0 0 1080 ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {cells.map(([cx, cy, o], i) => <polygon key={i} points={HEX(cx, cy, r - 7)} fill={c.p.hi} fillOpacity={o * 0.75} stroke={c.p.a} strokeOpacity={o * 0.6} strokeWidth={3} />)}
        <polygon points={`${m + k},${m} ${x2 - k},${m} ${x2},${m + k} ${x2},${y2 - k} ${x2 - k},${y2} ${m + k},${y2} ${m},${y2 - k} ${m},${m + k}`} fill="none" stroke={c.p.b} strokeWidth={6} />
      </svg>
      <At x={1016 - 322} y={top} w={322} h={92} style={{ alignItems: "center", justifyContent: "center", gap: 16 }}>
        <svg width={322} height={92} viewBox="0 0 322 92" style={{ position: "absolute", left: 0, top: 0 }}><polygon points="26,3 296,3 319,46 296,89 26,89 3,46" fill={c.p.bg} stroke={c.p.b} strokeWidth={5} /></svg>
        <svg width={38} height={43} viewBox="0 0 100 112" style={{ position: "relative" }}><polygon points="50,4 95,30 95,82 50,108 5,82 5,30" fill="#9b1c24" stroke="#f4f5f5" strokeWidth={9} strokeLinejoin="round" /></svg>
        <Box style={{ position: "relative", fontFamily: family("plakat"), fontSize: 38, lineHeight: 1.2, color: c.p.ink, whiteSpace: "nowrap" }}>OMA ORIGINAL</Box>
      </At>
    </>
  );
};
/** Platte mit gekappten Ecken, liegt hinter dem Inhalt */
export function Plate({ w, h, fill, line, k = 30 }: { w: number; h: number; fill: string; line: string; k?: number }) {
  const m = 3, x2 = w - m, y2 = h - m;
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0 }}><polygon points={`${m + k},${m} ${x2 - k},${m} ${x2},${m + k} ${x2},${y2 - k} ${x2 - k},${y2} ${m + k},${y2} ${m},${y2 - k} ${m},${m + k}`} fill={fill} stroke={line} strokeWidth={6} /></svg>;
}
export const slant = (color: keyof Palette, post: number, portrait: number, rot: number) => function Slant(c: Ctx) { return <At x={-250} y={c.H * (c.P ? portrait : post)} w={1700} h={c.H} rot={rot} style={{ background: c.p[color] }} />; };
