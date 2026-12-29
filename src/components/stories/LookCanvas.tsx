/* eslint-disable @next/next/no-img-element -- wird auch von Satori (next/og) gerendert */
import { type CSSProperties, type ReactNode } from "react";
import type { AvatarFn } from "@/components/news/NewsSlideCanvas";
import { NEWS_FORMATS, type NewsFormat, type NewsItem, type NewsSlide } from "@/lib/news/types";
import { countLines, fitText } from "@/lib/stories/fit-text";
import { LOOK_FONTS, LOOK_TEXT_FONT, type DrawnLook } from "@/lib/stories/looks";

/**
 * Eine Folie der OMA Stories in einem der sechs Looks (Auswahl und Zweck: lib/stories/looks.ts). Wird wie
 * NewsSlideCanvas in der App (DOM) und als Bild (Satori) gezeichnet — also nur Inline-Styles und Flexbox, jedes
 * Element mit mehreren Kindern ist display:flex, gedrehte Teile bekommen die Animation auf ein eigenes Element.
 *
 * Aufbau: Kopfzeile, dann entweder ein „Aufmacher“ (nur Text, evtl. Bild) oder Überschrift + Inhalt, dann Fußzeile.
 * Jeder Look beschreibt nur seine eigenen Teile (interface Look).
 */

interface Props {
  slide: NewsSlide; look: DrawnLook; format: NewsFormat; height: number; logo: string; animate: boolean; showCta: boolean;
  position?: { index: number; total: number }; footer: string; renderValue?: (v: number) => ReactNode; renderAvatar: AvatarFn;
}

interface Ctx {
  s: NewsSlide; P: boolean; post: boolean; W: number; H: number; logo: string;
  /** Fläche für Inhalt (Listen, Zahlen) */
  bw: number; bh: number;
  /** Fläche für den Aufmacher */
  hw: number; hh: number;
  font: string; em: number;
  num: (v: number) => ReactNode;
  av: AvatarFn;
  /** Einblenden nacheinander (nur App) */
  In: typeof Still;
}

interface Look {
  /** Mittlere Zeichenbreite der Schrift in em (gemessen, mit etwas Reserve) */
  em: number;
  upper?: boolean;
  /** Farben je Folie */
  colors: (s: NewsSlide) => { bg: string; ink: string; soft?: string };
  back?: (c: Ctx) => ReactNode;
  /** Überschrift über einem Inhalt (Standard: Text in Look-Schrift) */
  titleMax: number;
  hero: (c: Ctx) => ReactNode;
  stats: (c: Ctx) => ReactNode;
  items: (c: Ctx) => ReactNode;
  value: (c: Ctx) => ReactNode;
  people: (c: Ctx) => ReactNode;
}

const fmt = (n: number) => n.toLocaleString("de-DE");
const TEXT = `'${LOOK_TEXT_FONT.name}', sans-serif`;
const digits = (v: number) => fmt(v).length;

/** Kasten mit display:flex — Satori verlangt das überall */
function Box({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  return <div style={{ display: "flex", ...style }}>{children}</div>;
}
const Col = ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => <Box style={{ flexDirection: "column", ...style }}>{children}</Box>;
const At = ({ x, y, w, h, rot, children, style }: { x: number; y: number; w: number; h?: number; rot?: number; children?: ReactNode; style?: CSSProperties }) => (
  <Box style={{ position: "absolute", left: x, top: y, width: w, ...(h === undefined ? {} : { height: h }), ...(rot ? { transform: `rotate(${rot}deg)` } : {}), ...style }}>{children}</Box>
);
const Pic = ({ src, w, h, style }: { src: string; w: number; h: number; style?: CSSProperties }) => (
  <img src={src} alt="" width={Math.round(w)} height={Math.round(h)} style={{ width: Math.round(w), height: Math.round(h), objectFit: "cover", flexShrink: 0, ...style }} />
);

/** Text, der sich in Breite × Zeilen einpasst */
function Fit({ c, text, width, max, lines, min, em, style }: { c: Ctx; text: string; width: number; max: number; lines: number; min?: number; em?: number; style?: CSSProperties }) {
  const size = fitText(text, { width, max, lines, min, em: em ?? c.em });
  return <Box style={{ width, fontSize: size, lineHeight: 1.05, ...style }}>{text}</Box>;
}
/** Kleiner Text in der gut lesbaren Schrift */
const Small = ({ text, size, width, style }: { text: string; size: number; width?: number; style?: CSSProperties }) => (
  <Box style={{ fontFamily: TEXT, fontSize: size, lineHeight: 1.35, letterSpacing: 0, textTransform: "none", ...(width ? { width } : {}), ...style }}>{text}</Box>
);

/** Unterzeile, möglichst einzeilig */
const Sub = ({ text, max, width, style }: { text: string; max: number; width: number; style?: CSSProperties }) => (
  <Small text={text} size={fitText(text, { width, max, min: 24, lines: 1, em: 0.52 })} width={width} style={style} />
);

/** n Felder in w × h; bei ungerader Zahl ist das erste so breit wie die Fläche */
function cells(n: number, w: number, h: number, gap: number, maxH = 9999, cols = 2) {
  const wide = cols === 2 && n % 2 === 1;
  const rows = cols === 1 ? n : Math.ceil(n / 2);
  const ch = Math.min(maxH, (h - gap * (rows - 1)) / rows), cw = cols === 1 ? w : (w - gap) / 2;
  return Array.from({ length: n }, (_, i) => {
    if (cols === 1) return { x: 0, y: i * (ch + gap), w, h: ch };
    if (wide && i === 0) return { x: 0, y: 0, w, h: ch };
    const k = wide ? i + 1 : i;
    return { x: (k % 2) * (cw + gap), y: Math.floor(k / 2) * (ch + gap), w: cw, h: ch };
  });
}
const bottom = (cs: { y: number; h: number }[]) => Math.max(...cs.map(r => r.y + r.h));

/** Zackenstern als Vektor */
function Burst({ w, h, fill, stroke, points = 16, inner = 0.76, line = 10 }: { w: number; h: number; fill: string; stroke?: string; points?: number; inner?: number; line?: number }) {
  const pts = Array.from({ length: points * 2 }, (_, i) => {
    const a = (i * Math.PI) / points, r = i % 2 ? inner : 1;
    return `${(w / 2 + r * (w / 2 - line) * Math.sin(a)).toFixed(1)},${(h / 2 - r * (h / 2 - line) * Math.cos(a)).toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <polygon points={pts} fill={fill} stroke={stroke ?? fill} strokeWidth={stroke ? line : 0} strokeLinejoin="round" />
    </svg>
  );
}

/** Einblenden in der App. Feste Komponenten, damit die Animation beim Neuzeichnen (Zeitleiste) nicht neu startet. */
const Still = ({ children }: { children: ReactNode; n?: number }) => <Box>{children}</Box>;
const Moving = ({ children, n = 1 }: { children: ReactNode; n?: number }) => (
  <div className="story-in" style={{ display: "flex", animationDelay: `${n * 130}ms` }}>{children}</div>
);

const seed = (key: string) => [...key].reduce((a, ch) => a + ch.charCodeAt(0), 0);
const isEdge = (s: NewsSlide) => s.kind === "cover" || s.kind === "outro";
const thumb = (it: NewsItem) => it.image ?? null;
const itemSub = (it: NewsItem) => it.subtitle ?? it.people?.map(p => p.name).join(", ") ?? "";
/** Personen mit Profilbild und Namen, nebeneinander */
function peopleGrid(c: Ctx, draw: (i: number, size: number, w: number) => ReactNode) {
  const n = Math.min(4, c.s.people!.length);
  const cols = n === 1 ? 1 : 2, w = Math.min(cols === 1 ? 460 : 420, (c.bw - 40 * (cols - 1)) / cols);
  return <Box style={{ width: c.bw, flexWrap: "wrap", gap: 40 }}>{c.s.people!.slice(0, 4).map((_, i) => <c.In key={i} n={i + 2}>{draw(i, n > 2 && !c.P ? 150 : 230, w)}</c.In>)}</Box>;
}
const faces = (c: Ctx, ring: string) => c.s.faces && c.s.faces.length > 0 && !c.s.image ? (
  <Box style={{ marginTop: 36 }}>{c.s.faces.slice(0, 8).map((p, i) => <Box key={i} style={{ marginLeft: i ? -22 : 0 }}>{c.av(p, 112, ring)}</Box>)}</Box>
) : null;

// ── Plakat ────────────────────────────────────────────────────────────────────────────────────────────────
const TEAL = "#2dd4bf", RED = "#8b2020", NIGHT = "#0c0d14";
const plakatTone = (s: NewsSlide) => isEdge(s) ? "teal" : s.kind === "numbers" || s.value !== undefined ? "red" : s.items?.some(thumb) ? "night" : (["red", "night", "teal"] as const)[seed(s.key) % 3];
const plakatAccent = (s: NewsSlide) => (plakatTone(s) === "teal" ? RED : TEAL);
/** Höhe des Bildes oben (Hochformat) — mit Liste darunter kleiner */
const plakatPic = (c: Ctx) => (c.s.items ? (c.post ? 340 : 560) : c.post ? 470 : 780);
const plakat: Look = {
  em: 0.48, upper: true, titleMax: 118,
  colors: s => ({ teal: { bg: TEAL, ink: NIGHT }, red: { bg: RED, ink: "#fff" }, night: { bg: NIGHT, ink: "#fff" } })[plakatTone(s)],
  back: c => {
    const photo = c.s.image && !c.s.stats && c.s.value === undefined;
    if (photo && c.P) return (
      <>
        <Pic src={c.s.image!} w={c.W} h={plakatPic(c)} style={{ position: "absolute", left: 0, top: 0 }} />
        <At x={-80} y={plakatPic(c) - 55} w={c.W + 160} h={120} rot={-4} style={{ background: plakatTone(c.s) === "teal" ? RED : TEAL }} />
        <At x={-80} y={plakatPic(c) + 15} w={c.W + 160} h={c.H} style={{ background: plakat.colors(c.s).bg }} rot={-4} />
      </>
    );
    if (photo) return (
      <>
        <Pic src={c.s.image!} w={900} h={c.H} style={{ position: "absolute", right: 0, top: 0 }} />
        <At x={940} y={-100} w={110} h={c.H + 200} rot={6} style={{ background: plakatTone(c.s) === "teal" ? RED : TEAL }} />
        <At x={0} y={-100} w={985} h={c.H + 200} rot={6} style={{ background: plakat.colors(c.s).bg }} />
        <At x={0} y={0} w={700} h={c.H} style={{ background: plakat.colors(c.s).bg }} />
      </>
    );
    return isEdge(c.s) ? <At x={-200} y={c.H - (c.post ? 185 : c.P ? 300 : 215)} w={c.W + 500} h={620} rot={c.P ? -8 : -4} style={{ background: RED }} /> : null;
  },
  hero: c => (
    <Col style={{ ...(isEdge(c.s) ? { marginBottom: c.P ? 120 : 80 } : {}), ...(c.s.image ? c.P ? { marginTop: plakatPic(c) - (c.post ? 90 : 160) } : { width: 720 } : {}) }}>
      <c.In><Fit c={c} text={c.s.title} width={c.s.image && !c.P ? 700 : c.hw} max={c.s.image ? (c.P ? 170 : 140) : c.post ? 200 : c.P ? 320 : c.s.faces?.length ? 190 : 240} lines={c.P && !c.post ? 4 : 3} style={{ lineHeight: 1.12 }} /></c.In>
      {c.s.text && <c.In><Small text={c.s.text} size={c.P ? 44 : 40} width={c.s.image && !c.P ? 700 : Math.min(c.hw, 900)} style={{ marginTop: 28 }} /></c.In>}
      {faces(c, plakatAccent(c.s))}
    </Col>
  ),
  value: c => <c.In><Box style={{ fontSize: Math.min(c.bh * 0.62, c.bw / (digits(c.s.value!) * 0.5)), lineHeight: 1.15, color: plakatAccent(c.s) }}>{c.num(c.s.value!)}</Box></c.In>,
  stats: c => {
    const [first, ...rest] = c.s.stats!;
    const big = Math.min(c.bh * (rest.length > 2 ? 0.36 : 0.45), (c.bw * 0.96) / (digits(first.value) * 0.5));
    return (
      <Col style={{ width: c.bw }}>
        <c.In><Box style={{ fontSize: big, lineHeight: 1.1, color: plakatAccent(c.s) }}>{c.num(first.value)}</Box></c.In>
        <c.In><Fit c={c} text={first.label} width={c.bw} max={c.P && !c.post ? 120 : 84} lines={1} /></c.In>
        <Box style={{ flexWrap: "wrap", marginTop: 40, gap: "26px 54px" }}>
          {rest.slice(0, 4).map((x, i) => <c.In key={i} n={i + 2}><Col><Box style={{ fontSize: c.P && !c.post ? 130 : 84, lineHeight: 1.12 }}>{c.num(x.value)}</Box><Small text={x.label} size={c.P && !c.post ? 38 : 32} /></Col></c.In>)}
        </Box>
      </Col>
    );
  },
  items: c => {
    const w = c.s.image && !c.P ? 660 : c.bw;
    return (
      <Col style={{ width: w, gap: c.P && !c.post ? 22 : 12 }}>
        {c.s.items!.slice(0, 4).map((it, i) => (
          <c.In key={i} n={i + 2}><Col>
            <Fit c={c} text={it.title} width={w} max={(c.post || !c.P ? c.s.image ? [66, 58, 52, 48] : [84, 72, 64, 58] : [116, 96, 84, 76])[i]} lines={1} min={34} style={{ lineHeight: 1.18, color: i === 0 ? plakatAccent(c.s) : undefined }} />
            {itemSub(it) && <Small text={itemSub(it)} size={c.P ? 34 : 28} width={w} style={{ opacity: 0.85 }} />}
          </Col></c.In>
        ))}
      </Col>
    );
  },
  people: c => peopleGrid(c, (i, size, w) => <Col style={{ width: w, gap: 16 }}>{c.av(c.s.people![i], size, plakatAccent(c.s))}<Fit c={c} text={c.s.people![i].name} width={w} max={76} lines={1} /></Col>),
};

// ── Fotoalbum ─────────────────────────────────────────────────────────────────────────────────────────────
const PAPER = "#fffdf6", INK = "#2e2018", NOTES = ["#fff3a8", PAPER, "#bfeee4", "#ffd9d0"];
const TILT = [-3, 2.5, 2, -2.5];
const Tape = ({ x, y, rot }: { x: number; y: number; rot: number }) => <At x={x} y={y} w={210} h={58} rot={rot} style={{ background: "rgba(247,228,140,0.82)" }} />;
function Polaroid({ c, src, w, h, label, node }: { c: Ctx; src?: string | null; w: number; h: number; label: string; node?: ReactNode }) {
  const pad = Math.max(18, w * 0.045), cap = Math.min(120, Math.max(66, h * 0.2));
  return (
    <Col style={{ width: w, height: h, background: PAPER, padding: `${pad}px ${pad}px 0`, boxShadow: "0 16px 40px rgba(58,32,10,0.35)" }}>
      {src ? <Pic src={src} w={w - pad * 2} h={h - pad - cap} /> : <Box style={{ height: h - pad - cap, alignItems: "center", justifyContent: "center" }}>{node}</Box>}
      <Box style={{ height: cap, alignItems: "center", justifyContent: "center", textAlign: "center" }}><Fit c={c} text={label} width={w - pad * 2} max={cap * 0.52} lines={1} min={24} style={{ justifyContent: "center" }} /></Box>
    </Col>
  );
}
const fotoalbum: Look = {
  em: 0.49, titleMax: 128,
  colors: () => ({ bg: "#c9a27a", ink: INK, soft: "#4d3626" }),
  hero: c => {
    const pw = c.P ? Math.min(820, c.hw) : 780, ph = c.post ? 540 : c.P ? 760 : 690;
    const text = (
      <Col style={{ width: c.P || !c.s.image ? c.hw : c.hw - pw - 90 }}>
        <c.In><Fit c={c} text={c.s.title} width={c.P || !c.s.image ? c.hw : c.hw - pw - 90} max={c.s.image ? (c.post ? 124 : 160) : 210} lines={c.post ? 2 : 3} style={{ lineHeight: 0.98 }} /></c.In>
        {c.s.text && <c.In><Fit c={c} text={c.s.text} width={c.P || !c.s.image ? c.hw : c.hw - pw - 90} max={c.post ? 52 : 62} lines={5} style={{ marginTop: 30, lineHeight: 1.15 }} /></c.In>}
        {faces(c, PAPER)}
      </Col>
    );
    if (!c.s.image) return text;
    return (
      <Box style={{ flexDirection: c.P ? "column" : "row", alignItems: c.P ? "flex-start" : "center", gap: c.P ? 70 : 90 }}>
        <c.In><Box style={{ position: "relative", width: pw, height: ph, transform: "rotate(-3deg)" }}>
          <Polaroid c={c} src={c.s.image} w={pw} h={ph} label={c.s.ownImage ? "" : "Old Masters Allies"} />
          <Tape x={pw / 2 - 105} y={-28} rot={2} />
        </Box></c.In>
        {text}
      </Box>
    );
  },
  value: c => <c.In><Box style={{ width: Math.min(c.bw, 720), height: 500, background: NOTES[0], transform: "rotate(-3deg)", alignItems: "center", justifyContent: "center", fontSize: Math.min(380, 640 / (digits(c.s.value!) * 0.5)), lineHeight: 1, boxShadow: "0 16px 40px rgba(58,32,10,0.35)" }}>{c.num(c.s.value!)}</Box></c.In>,
  stats: c => {
    const cs = cells(Math.min(4, c.s.stats!.length), c.bw, c.bh, 40, 410);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {c.s.stats!.slice(0, 4).map((x, i) => {
          const r = cs[i];
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}>
            <Col style={{ width: r.w, height: r.h, background: NOTES[i], transform: `rotate(${r.w > c.bw / 2 + 50 ? -1.5 : TILT[i]}deg)`, alignItems: "center", justifyContent: "center", boxShadow: "0 12px 28px rgba(58,32,10,0.3)" }}>
              <Box style={{ fontSize: Math.min(r.h * 0.55, (r.w * 0.82) / (digits(x.value) * 0.52)), lineHeight: 1 }}>{c.num(x.value)}</Box>
              <Fit c={c} text={x.label} width={r.w - 60} max={58} lines={2} style={{ justifyContent: "center", textAlign: "center", marginTop: 10 }} />
            </Col></c.In></At>;
        })}
      </Box>
    );
  },
  items: c => {
    const list = c.s.items!.slice(0, 4), photos = list.every(thumb);
    const cs = cells(list.length, c.bw, c.bh, photos ? 44 : 34, photos ? 470 : 230, photos ? 2 : 1);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {list.map((it, i) => {
          const r = cs[i], rot = photos ? TILT[i] : TILT[i] / 2.4;
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Box style={{ position: "relative", width: r.w, height: r.h, transform: `rotate(${rot}deg)` }}>
            {photos ? <Polaroid c={c} src={it.image} w={r.w} h={r.h} label={it.title} /> : (
              <Box style={{ width: r.w, height: r.h, background: NOTES[i], alignItems: "center", padding: "0 40px", gap: 30, boxShadow: "0 12px 28px rgba(58,32,10,0.3)" }}>
                {thumb(it) && <Pic src={it.image!} w={220} h={Math.min(150, r.h - 50)} />}
                <Col><Fit c={c} text={it.title} width={r.w - (thumb(it) ? 330 : 80)} max={70} lines={1} />
                  {itemSub(it) && <Fit c={c} text={itemSub(it)} width={r.w - (thumb(it) ? 330 : 80)} max={44} lines={r.h < 190 ? 1 : 2} min={24} style={{ color: "#4d3626", marginTop: 8 }} />}</Col>
              </Box>
            )}
            {photos && <Tape x={r.w / 2 - 105} y={-26} rot={-rot} />}
          </Box></c.In></At>;
        })}
      </Box>
    );
  },
  people: c => peopleGrid(c, (i, size, w) => <Box style={{ transform: `rotate(${TILT[i]}deg)` }}><Polaroid c={c} w={w} h={size + 170} label={c.s.people![i].name} node={c.av(c.s.people![i], size, INK)} /></Box>),
};

// ── Comic ─────────────────────────────────────────────────────────────────────────────────────────────────
const YEL = "#ffe14d", COM = ["#ef4e4e", YEL, TEAL, "#8fc7ff"], BLK = "#111111";
/** Rasterpunkte: runde Striche der Länge null, das zeichnen Browser und Bildexport gleich */
function Panel({ w, h, fill, children }: { w: number; h: number; fill: string; children?: ReactNode }) {
  const iw = Math.round(w - 20), ih = Math.round(h - 20);
  const rows = Array.from({ length: Math.ceil(ih / 30) }, (_, i) => `M14 ${14 + i * 30}H${iw}`).join("");
  return (
    <Box style={{ position: "relative", width: w, height: h, border: `10px solid ${BLK}`, background: fill, overflow: "hidden" }}>
      <svg width={iw} height={ih} viewBox={`0 0 ${iw} ${ih}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={rows} stroke="#000000" strokeOpacity={0.14} strokeWidth={14} strokeLinecap="round" strokeDasharray="0.01 30" fill="none" />
      </svg>
      <Box style={{ position: "relative", width: iw, height: ih, alignItems: "center", justifyContent: "center" }}>{children}</Box>
    </Box>
  );
}
const comic: Look = {
  em: 0.45, upper: true, titleMax: 100,
  colors: () => ({ bg: "#ffffff", ink: BLK, soft: "#333333" }),
  hero: c => {
    const side = !!c.s.image && !c.P;
    const bigW = side ? c.hw / 2 - 20 : c.hw, low = c.P ? (c.post ? 300 : 430) : c.s.image ? 0 : 0;
    const picW = c.s.image ? c.hw * 0.42 : 300;
    const bigH = c.P ? c.hh - low - (low ? 28 : 0) - 20 : c.hh;
    const fill = COM[isEdge(c.s) ? 2 : seed(c.s.key) % 4], star = fill === YEL ? "#ffffff" : YEL;
    const burst = (w: number, h: number) => (
      <Panel w={w} h={h} fill={fill}>
        <Box style={{ position: "relative", width: w - 60, height: h - 60, alignItems: "center", justifyContent: "center" }}>
          <Burst w={w - 60} h={h - 60} fill={star} stroke={BLK} />
          <Fit c={c} text={c.s.title} width={(w - 60) * 0.56} max={h * (w > h * 1.6 ? 0.26 : 0.19)} lines={w > h * 1.6 ? 2 : 4} style={{ position: "relative", justifyContent: "center", textAlign: "center", lineHeight: 1.05 }} />
        </Box>
      </Panel>
    );
    const caption = c.s.text ? <Small text={c.s.text} size={fitText(c.s.text, { width: bigW - 90, max: 32, lines: 3, em: 0.54 })} width={bigW - 90} /> : null;
    if (c.P) return (
      <Col style={{ gap: 28 }}>
        <c.In>{burst(bigW, bigH)}</c.In>
        <Box style={{ gap: 28 }}>
          <c.In><Panel w={picW} h={low} fill="#ef4e4e">{c.s.image ? <Pic src={c.s.image} w={picW - 20} h={low - 20} style={{ position: "absolute", left: 0, top: 0 }} /> : <Pic src={c.logo} w={210} h={210} style={{ borderRadius: 105 }} />}</Panel></c.In>
          <c.In><Box style={{ width: c.hw - 28 - picW, height: low, border: `10px solid ${BLK}`, background: "#ffd9a8", padding: "0 26px", alignItems: "center" }}>{caption ? <Small text={c.s.text!} size={fitText(c.s.text!, { width: c.hw - 110 - picW, max: c.post ? 31 : 40, lines: c.post ? 5 : 6, em: 0.52 })} /> : <Box style={{ fontSize: 64 }}>Old Masters Allies</Box>}</Box></c.In>
        </Box>
      </Col>
    );
    const textH = c.s.text ? 170 : 0;
    return (
      <Box style={{ gap: 40 }}>
        {side && <c.In><Panel w={bigW} h={bigH} fill={fill}><Pic src={c.s.image!} w={bigW - 20} h={bigH - 20} style={{ position: "absolute", left: 0, top: 0 }} /></Panel></c.In>}
        <Col style={{ gap: 28 }}>
          <c.In>{burst(bigW, bigH - textH - (textH ? 28 : 0))}</c.In>
          {caption && <c.In><Box style={{ width: bigW, height: textH, border: `10px solid ${BLK}`, background: "#ffd9a8", padding: "0 34px", alignItems: "center" }}>{caption}</Box></c.In>}
        </Col>
      </Box>
    );
  },
  value: c => <c.In><Panel w={c.bw} h={Math.min(c.bh, 820)} fill={COM[0]}><Box style={{ position: "relative", width: c.bw - 80, height: Math.min(c.bh, 820) - 60, alignItems: "center", justifyContent: "center" }}><Burst w={c.bw - 80} h={Math.min(c.bh, 820) - 60} fill={YEL} stroke={BLK} /><Box style={{ position: "relative", fontSize: Math.min(330, c.bw * 0.5 / (digits(c.s.value!) * 0.45)), lineHeight: 1 }}>{c.num(c.s.value!)}</Box></Box></Panel></c.In>,
  stats: c => {
    const cs = cells(Math.min(5, c.s.stats!.length), c.bw, c.bh, 28, 440);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {c.s.stats!.slice(0, 5).map((x, i) => {
          const r = cs[i];
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Panel w={r.w} h={r.h} fill={COM[i % 4]}><Col style={{ alignItems: "center" }}>
            <Box style={{ fontSize: Math.min(r.h * 0.55, (r.w * 0.8) / (digits(x.value) * 0.46)), lineHeight: 1.05 }}>{c.num(x.value)}</Box>
            <Fit c={c} text={x.label} width={r.w - 60} max={64} lines={1} style={{ justifyContent: "center" }} />
          </Col></Panel></c.In></At>;
        })}
      </Box>
    );
  },
  items: c => {
    const list = c.s.items!.slice(0, 4);
    const cs = cells(list.length, c.bw, c.bh, 26, 320, list.length > 3 && list.every(thumb) ? 2 : 1);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {list.map((it, i) => {
          const r = cs[i], sub = itemSub(it);
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Panel w={r.w} h={r.h} fill={COM[i % 4]}>
            {thumb(it) ? (
              <Box style={{ position: "absolute", left: 0, top: 0, width: r.w - 20, height: r.h - 20 }}>
                <Pic src={it.image!} w={r.w - 20} h={r.h - 20} style={{ position: "absolute", left: 0, top: 0 }} />
                <Col style={{ position: "absolute", left: -8, bottom: -8, background: YEL, border: `8px solid ${BLK}`, padding: "10px 24px 12px" }}>
                  <Box style={{ fontSize: fitText(it.title, { width: r.w - 100, max: 52, lines: 1, em: 0.44, min: 26 }), lineHeight: 1.1 }}>{it.title}</Box>
                  {sub && <Small text={sub} size={26} />}
                </Col>
              </Box>
            ) : (
              <Col style={{ width: r.w - 90 }}><Fit c={c} text={it.title} width={r.w - 90} max={76} lines={1} />{sub && <Sub text={sub} max={c.P ? 36 : 32} width={r.w - 90} style={{ marginTop: 6 }} />}</Col>
            )}
          </Panel></c.In></At>;
        })}
      </Box>
    );
  },
  people: c => peopleGrid(c, (i, size, w) => <Panel w={w} h={size + 150} fill={COM[i % 4]}><Col style={{ alignItems: "center", gap: 14 }}>{c.av(c.s.people![i], size, BLK)}<Fit c={c} text={c.s.people![i].name} width={w - 60} max={62} lines={1} style={{ justifyContent: "center" }} /></Col></Panel>),
};

// ── Sammelkarte ───────────────────────────────────────────────────────────────────────────────────────────
const GOLD = "#ffc93c", RIMS = [GOLD, TEAL, "#c8d3dc", "#e08a4f"], CARD = "#fff7e0", CINK = "#1a1a22";
function Card({ w, h, rim, rot, children, pad = 26, edge = 26 }: { w: number; h?: number; rim: string; rot: number; children: ReactNode; pad?: number; edge?: number }) {
  return (
    <Box style={{ width: w, ...(h ? { height: h } : {}), background: rim, borderRadius: 48, padding: edge, transform: `rotate(${rot}deg)`, boxShadow: "0 24px 50px rgba(0,0,0,0.35)" }}>
      <Col style={{ flex: 1, background: CARD, color: CINK, borderRadius: 26, padding: pad, overflow: "hidden", justifyContent: "center" }}>{children}</Col>
    </Box>
  );
}
const sammelkarte: Look = {
  em: 0.48, titleMax: 132,
  colors: s => ({ bg: isEdge(s) ? "#5b2a86" : ["#a3242b", "#123f5c", "#5b2a86"][seed(s.key) % 3], ink: "#ffffff" }),
  back: c => isEdge(c.s) ? <At x={c.P ? -250 : 700} y={-250} w={1580} h={1580}><Burst w={1580} h={1580} fill="#7a3fb0" points={18} inner={0.46} line={0} /></At> : null,
  hero: c => {
    const cw = c.P ? (c.post ? 700 : 780) : 760, ih = c.post ? 330 : c.P ? 470 : 460, tw = c.P || !c.s.image ? c.hw : c.hw - cw - 100;
    const text = (
      <Col style={{ width: tw }}>
        <c.In><Fit c={c} text={c.s.title} width={tw} max={c.s.image ? (c.post ? 130 : 190) : 250} lines={c.post ? 2 : 3} style={{ lineHeight: 0.95 }} /></c.In>
        {c.s.text && <c.In><Small text={c.s.text} size={c.post ? 34 : 40} width={tw} style={{ marginTop: 26 }} /></c.In>}
        {faces(c, GOLD)}
      </Col>
    );
    if (!c.s.image) return text;
    return (
      <Box style={{ flexDirection: c.P ? "column" : "row", alignItems: c.P ? "flex-start" : "center", gap: c.P ? 60 : 100 }}>
        <c.In><Card w={cw} rim={GOLD} rot={-3}><Pic src={c.s.image} w={cw - 104} h={ih} style={{ borderRadius: 16 }} /><Fit c={c} text="Old Masters Allies" width={cw - 104} max={70} lines={1} style={{ marginTop: 18 }} /></Card></c.In>
        {text}
      </Box>
    );
  },
  value: c => <c.In><Card w={Math.min(620, c.bw)} h={700} rim={GOLD} rot={-3}><Box style={{ justifyContent: "center", fontSize: Math.min(400, 470 / (digits(c.s.value!) * 0.5)), lineHeight: 1 }}>{c.num(c.s.value!)}</Box></Card></c.In>,
  stats: c => {
    const cs = cells(Math.min(4, c.s.stats!.length), c.bw, c.bh, 40, 480);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {c.s.stats!.slice(0, 4).map((x, i) => {
          const r = cs[i];
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Card w={r.w} h={r.h} rim={RIMS[i]} rot={r.w > c.bw / 2 + 50 ? -1 : TILT[i] * 0.8}>
            <Box style={{ justifyContent: "center", fontSize: Math.min(r.h * 0.5, (r.w * 0.72) / (digits(x.value) * 0.5)), lineHeight: 1 }}>{c.num(x.value)}</Box>
            <Fit c={c} text={x.label} width={r.w - 104} max={60} lines={2} style={{ justifyContent: "center", textAlign: "center" }} />
          </Card></c.In></At>;
        })}
      </Box>
    );
  },
  items: c => {
    const list = c.s.items!.slice(0, 4), photos = list.every(thumb);
    const cs = cells(list.length, c.bw, c.bh, 34, photos ? 520 : 240, photos ? 2 : 1);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {list.map((it, i) => {
          const r = cs[i], wide = r.w > c.bw / 2 + 50, sub = itemSub(it), iw = r.w - 88;
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Card w={r.w} h={r.h} rim={RIMS[i]} rot={wide ? (i % 2 ? 0.8 : -0.8) : TILT[i] * 0.8} pad={photos ? 18 : 8} edge={photos ? 26 : 18}>
            {photos && <Pic src={it.image!} w={iw} h={r.h - 88 - (sub ? 116 : 76)} style={{ borderRadius: 14 }} />}
            <Fit c={c} text={it.title} width={iw} max={photos ? 54 : Math.min(70, r.h * 0.32)} lines={1} min={28} style={{ marginTop: photos ? 12 : 0, ...(photos ? {} : { paddingLeft: 14 }) }} />
            {sub && <Sub text={sub} max={photos ? (wide ? 32 : 26) : Math.min(36, r.h * 0.19)} width={photos ? iw : iw - 14} style={photos ? {} : { paddingLeft: 14, marginTop: 4 }} />}
          </Card></c.In></At>;
        })}
      </Box>
    );
  },
  people: c => peopleGrid(c, (i, size, w) => <Card w={w} h={size + 200} rim={RIMS[i]} rot={TILT[i] * 0.8}><Col style={{ alignItems: "center", gap: 14 }}>{c.av(c.s.people![i], size, RIMS[i])}<Fit c={c} text={c.s.people![i].name} width={w - 104} max={62} lines={1} style={{ justifyContent: "center" }} /></Col></Card>),
};

// ── Eintrittskarte ────────────────────────────────────────────────────────────────────────────────────────
const CREAM = "#fff6e3", WINE = "#8b2020";
const ticketTone = (s: NewsSlide) => isEdge(s) ? 0 : 1 + (seed(s.key) % 2);
/** Ticket mit Abriss: links der Abschnitt, rechts der Rest, dazwischen die gestrichelte Linie mit Kerben */
function Ticket({ c, w, h, stub, stubW, children, rot }: { c: Ctx; w: number; h: number; stub: ReactNode; stubW: number; children: ReactNode; rot: number }) {
  const bg = eintrittskarte.colors(c.s).bg;
  return (
    <Box style={{ position: "relative", width: w, height: h, background: CREAM, color: WINE, borderRadius: 30, transform: `rotate(${rot}deg)`, overflow: "hidden" }}>
      <Box style={{ width: stubW, height: h, alignItems: "center", justifyContent: "center", borderRight: `8px dashed ${WINE}`, flexShrink: 0 }}>{stub}</Box>
      <Box style={{ width: w - stubW, height: h }}>{children}</Box>
      <At x={stubW - 30} y={-26} w={52} h={52} style={{ background: bg, borderRadius: 26 }} />
      <At x={stubW - 30} y={h - 26} w={52} h={52} style={{ background: bg, borderRadius: 26 }} />
    </Box>
  );
}
const eintrittskarte: Look = {
  em: 0.6, titleMax: 100,
  colors: s => [{ bg: "#f6b8c4", ink: WINE }, { bg: WINE, ink: CREAM }, { bg: "#ffd23f", ink: WINE }][ticketTone(s)],
  hero: c => {
    const bg = eintrittskarte.colors(c.s).bg, img = c.s.image, w = c.hw, h = c.P ? c.hh - 40 : Math.min(c.hh, 760);
    const line = c.P ? (img ? h * 0.42 : h * 0.68) : 0;
    const title = (tw: number, max: number) => <Fit c={c} text={c.s.title} width={tw} max={max} lines={c.P ? 4 : 3} style={{ ...(c.P && !img ? { justifyContent: "center", textAlign: "center" } : {}), lineHeight: 1.08 }} />;
    const text = (tw: number, th: number, center: boolean) => c.s.text ? <Small text={c.s.text} size={fitText(c.s.text, { width: tw, max: 46, min: 26, lines: Math.max(2, Math.floor(th / 60)), em: 0.52 })} width={tw} style={center ? { justifyContent: "center", textAlign: "center" } : {}} /> : null;
    if (c.P) return (
      <c.In><Col style={{ position: "relative", width: w, height: h, background: CREAM, color: WINE, borderRadius: 40, overflow: "hidden", transform: "rotate(-1.5deg)" }}>
        {img ? <Pic src={img} w={w} h={line} /> : (
          <Col style={{ height: line, alignItems: "center", justifyContent: "center", gap: 40 }}>
            <Pic src={c.logo} w={c.post ? 170 : 240} h={c.post ? 170 : 240} style={{ borderRadius: 120 }} />{title(w - 120, c.post ? 130 : 180)}
          </Col>
        )}
        <Col style={{ height: h - line, borderTop: `10px dashed ${WINE}`, alignItems: "center", justifyContent: "center", padding: "0 60px", gap: 30 }}>
          {img && title(w - 120, c.post ? 90 : 130)}{text(w - 140, img ? 260 : h - line - 60, !img)}{c.s.faces?.length && !img ? <Box style={{ marginTop: -36 }}>{faces(c, WINE)}</Box> : null}
        </Col>
        <At x={-44} y={line - 38} w={86} h={86} style={{ background: bg, borderRadius: 43 }} />
        <At x={w - 42} y={line - 38} w={86} h={86} style={{ background: bg, borderRadius: 43 }} />
      </Col></c.In>
    );
    const sw = img ? 780 : 480;
    return <c.In><Ticket c={c} w={w} h={h} stubW={sw} rot={-1} stub={img ? <Pic src={img} w={sw - 8} h={h} /> : <Pic src={c.logo} w={300} h={300} style={{ borderRadius: 150 }} />}>
      <Col style={{ width: w - sw, height: h, justifyContent: "center", padding: "0 80px", gap: 36 }}>{title(w - sw - 160, c.s.faces?.length ? 110 : 150)}{text(w - sw - 160, 240, false)}{faces(c, WINE)}</Col>
    </Ticket></c.In>;
  },
  value: c => <c.In><Ticket c={c} w={c.bw} h={420} stubW={250} rot={-2} stub={<Pic src={c.logo} w={170} h={170} style={{ borderRadius: 85 }} />}><Box style={{ flex: 1, alignItems: "center", justifyContent: "center", fontSize: Math.min(280, (c.bw - 330) / (digits(c.s.value!) * 0.68)) }}>{c.num(c.s.value!)}</Box></Ticket></c.In>,
  stats: c => {
    const list = c.s.stats!.slice(0, 5), cs = cells(list.length, c.bw, c.bh, 30, 240, 1);
    return <Col style={{ gap: 30 }}>{list.map((x, i) => <c.In key={i} n={i + 2}><Ticket c={c} w={c.bw} h={cs[i].h} stubW={c.bw * 0.44} rot={i % 2 ? 0.8 : -0.8} stub={<Box style={{ fontSize: Math.min(cs[i].h * 0.62, (c.bw * 0.36) / (digits(x.value) * 0.68)), lineHeight: 1 }}>{c.num(x.value)}</Box>}><Box style={{ alignItems: "center", paddingLeft: 40 }}><Fit c={c} text={x.label} width={c.bw * 0.56 - 70} max={56} lines={2} /></Box></Ticket></c.In>)}</Col>;
  },
  items: c => {
    const list = c.s.items!.slice(0, 4), cs = cells(list.length, c.bw, c.bh, 30, 250, 1), sw = list.some(thumb) ? 340 : 150;
    return <Col style={{ gap: 30 }}>{list.map((it, i) => <c.In key={i} n={i + 2}><Ticket c={c} w={c.bw} h={cs[i].h} stubW={sw} rot={i % 2 ? 0.8 : -0.8} stub={thumb(it) ? <Pic src={it.image!} w={sw - 8} h={cs[i].h} /> : <Box style={{ fontSize: 84 }}>{String(i + 1)}</Box>}>
      <Col style={{ justifyContent: "center", paddingLeft: 40, gap: 8 }}><Fit c={c} text={it.title} width={c.bw - sw - 70} max={cs[i].h < 190 ? 42 : 54} lines={2} min={26} />{itemSub(it) && <Sub text={itemSub(it)} max={c.P ? 32 : 28} width={c.bw - sw - 70} />}</Col>
    </Ticket></c.In>)}</Col>;
  },
  people: c => peopleGrid(c, (i, size, w) => <Col style={{ width: w, height: size + 160, background: CREAM, color: WINE, borderRadius: 30, alignItems: "center", justifyContent: "center", gap: 18, transform: `rotate(${TILT[i] * 0.6}deg)` }}>{c.av(c.s.people![i], size, WINE)}<Fit c={c} text={c.s.people![i].name} width={w - 50} max={54} lines={1} style={{ justifyContent: "center" }} /></Col>),
};

// ── Arcade ────────────────────────────────────────────────────────────────────────────────────────────────
const PIX = ["#ff5a7a", TEAL, "#ffffff", "#ffe14d"];
const STARS = [[0.1, 0.05], [0.88, 0.09], [0.55, 0.03], [0.95, 0.42], [0.03, 0.5], [0.97, 0.72], [0.02, 0.8], [0.4, 0.97], [0.9, 0.96], [0.04, 0.28]];
/** Pixelfigur aus unserem Logo: Fernseher mit Geweih */
const TV_FIGURE = ["1001000001001", "1101000001011", "0111000001110", "0011100011100", "2222222222222", "2333333333442", "2353335333442", "2333333333222", "2355553333442", "2333333333222", "2222222222222", "0022000002200"];
const TV_COLORS: Record<string, string> = { 1: "#ffe14d", 2: "#ff5a7a", 3: TEAL, 4: "#ffffff", 5: "#1b1040" };
const Figure = ({ u }: { u: number }) => (
  <svg width={13 * u} height={12 * u} viewBox="0 0 13 12" shapeRendering="crispEdges">
    {TV_FIGURE.flatMap((row, y) => [...row].map((p, x) => p === "0" ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={TV_COLORS[p]} />)).filter(Boolean)}
  </svg>
);
const arcade: Look = {
  em: 1.02, titleMax: 72,
  colors: () => ({ bg: "#1b1040", ink: "#ffffff" }),
  back: c => <>{STARS.map(([x, y], i) => <At key={i} x={x * c.W} y={y * c.H} w={14} h={14} style={{ background: "#9d8cff" }} />)}</>,
  hero: c => {
    const img = c.s.image, side = !c.P, figure = !img && (isEdge(c.s) || !c.s.faces?.length), pw = side ? 760 : c.hw;
    const tw = side && (img || figure) ? c.hw - pw - 90 : c.hw;
    const pic = img ? <Box style={{ border: "12px solid #ffe14d", width: pw, height: side ? 520 : c.post ? 400 : 580 }}><Pic src={img} w={pw - 24} h={(side ? 520 : c.post ? 400 : 580) - 24} /></Box>
      : figure ? <Box style={{ width: pw, justifyContent: "center" }}><Figure u={c.post ? 30 : c.P ? 44 : 46} /></Box> : null;
    return (
      <Box style={{ flexDirection: side ? "row" : "column", alignItems: side ? "center" : "flex-start", gap: side ? 90 : c.post ? 50 : 90 }}>
        {pic && <c.In>{pic}</c.In>}
        <Col style={{ width: tw }}>
          <c.In><Fit c={c} text={c.s.title} width={tw} max={c.post ? 84 : 110} lines={c.P ? 4 : tw === c.hw ? 2 : 3} min={36} style={{ lineHeight: 1.35, color: "#ffe14d" }} /></c.In>
          {c.s.text && <c.In><Fit c={c} text={c.s.text} width={tw} max={c.post ? 32 : 36} lines={c.post ? 6 : 8} min={20} style={{ marginTop: 34, lineHeight: 1.7 }} /></c.In>}
          {faces(c, "#ffe14d")}
        </Col>
      </Box>
    );
  },
  value: c => <c.In><Box style={{ fontSize: Math.min(340, c.bw / (digits(c.s.value!) * 1.02)), lineHeight: 1.1, color: "#ff5a7a" }}>{c.num(c.s.value!)}</Box></c.In>,
  stats: c => {
    const cs = cells(Math.min(4, c.s.stats!.length), c.bw, c.bh, 40, 330);
    return (
      <Box style={{ position: "relative", width: c.bw, height: bottom(cs) }}>
        {c.s.stats!.slice(0, 4).map((x, i) => {
          const r = cs[i];
          return <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}><c.In n={i + 2}><Col style={{ width: r.w, height: r.h, border: `12px solid ${PIX[i]}`, justifyContent: "center", padding: "0 34px", gap: 26 }}>
            <Box style={{ fontSize: Math.min(130, (r.w - 100) / (digits(x.value) * 1.02)), lineHeight: 1, color: PIX[i] }}>{c.num(x.value)}</Box>
            <Fit c={c} text={x.label} width={r.w - 92} max={36} lines={2} min={18} style={{ lineHeight: 1.4 }} />
          </Col></c.In></At>;
        })}
      </Box>
    );
  },
  items: c => {
    const list = c.s.items!.slice(0, 4), h = Math.min(c.P ? 210 : 160, (c.bh - 30 * (list.length - 1)) / list.length), pw = h * 1.5;
    return <Col style={{ gap: 30 }}>{list.map((it, i) => {
      const tw = c.bw - (thumb(it) ? pw + 40 : 110);
      return <c.In key={i} n={i + 2}><Box style={{ alignItems: "center", gap: 40, height: h }}>
        {thumb(it) ? <Box style={{ border: `10px solid ${PIX[(i + 3) % 4]}`, width: pw, height: h, flexShrink: 0 }}><Pic src={it.image!} w={pw - 20} h={h - 20} /></Box>
          : <Box style={{ width: 70, fontSize: 64, color: PIX[(i + 3) % 4], flexShrink: 0 }}>{String(i + 1)}</Box>}
        <Col style={{ width: tw, gap: 14 }}><Fit c={c} text={it.title} width={tw} max={42} lines={1} min={26} style={{ lineHeight: 1.35, color: thumb(it) ? "#ffffff" : PIX[(i + 3) % 4] }} />
          {itemSub(it) && <Fit c={c} text={itemSub(it)} width={tw} max={28} lines={2} min={18} style={{ lineHeight: 1.5, color: thumb(it) ? TEAL : "#ffffff" }} />}</Col>
      </Box></c.In>;
    })}</Col>;
  },
  people: c => peopleGrid(c, (i, size, w) => <Col style={{ width: w, gap: 22 }}>{c.av(c.s.people![i], size, PIX[(i + 3) % 4])}<Fit c={c} text={c.s.people![i].name} width={w} max={44} lines={1} /></Col>),
};

const LOOKS: Record<DrawnLook, Look> = { plakat, fotoalbum, comic, sammelkarte, eintrittskarte, arcade };

export default function LookCanvas({ slide: s, look: id, format, height, logo, animate, showCta, position, footer, renderValue, renderAvatar }: Props) {
  const look = LOOKS[id];
  const W = NEWS_FORMATS[format].width, H = height;
  const post = format === "post", P = format !== "landscape";
  const { bg, ink } = look.colors(s);
  const pad = P ? 80 : 100, top = post ? 54 : P ? 130 : 60, base = post ? 50 : P ? 140 : 54;
  const font = `'${LOOK_FONTS[id].name}', ${TEXT}`;
  const hasBody = !!(s.stats?.length || s.items?.length || s.people?.length || s.value !== undefined);

  const In = animate ? Moving : Still;
  // Kopf (~90) und Fuß (~70) abgezogen; der Rest teilt sich in Überschrift und Inhalt
  const room = H - top - base - 90 - 70;
  const plakatPhoto = id === "plakat" && !!s.image && !s.stats && s.value === undefined;
  const bw = P ? W - pad * 2 : 900, titleW = P ? bw : plakatPhoto ? 700 : W - pad * 2 - bw - 80;
  const titleLh = id === "arcade" ? 1.4 : 1.1, photoWide = plakatPhoto && !P, textSize = photoWide ? 26 : post ? 32 : 36;
  const titleSize = fitText(s.title, { width: titleW, max: look.titleMax * (P && !post ? 1 : plakatPhoto ? 0.7 : post ? 0.85 : 0.95), lines: P || photoWide ? 2 : 4, min: 32, em: look.em });
  const titleH = countLines(s.title, titleW, titleSize, look.em) * titleSize * titleLh + (s.text ? 14 + countLines(s.text, titleW, textSize, 0.54) * textSize * 1.35 : 0);
  const gap = post ? 34 : 54;
  const c: Ctx = {
    s, P, post, W, H, logo, font, em: look.em, av: renderAvatar, num: v => (renderValue ? renderValue(v) : fmt(v)), In,
    bw, bh: P ? Math.min(room - titleH - gap - 30, 1000) : room - 60,
    hw: W - pad * 2, hh: P ? Math.min(room - 50, 1500) : room - 40,
  };

  const title = hasBody && (
    <Col style={{ width: titleW }}>
      <In><Box style={{ width: titleW, fontSize: titleSize, lineHeight: titleLh, ...(id === "arcade" ? { color: "#ffe14d" } : {}) }}>{s.title}</Box></In>
      {s.text && <In><Small text={s.text} size={textSize} width={titleW} style={{ marginTop: 14, opacity: 0.9 }} /></In>}
    </Col>
  );
  const body = !hasBody ? look.hero(c) : s.value !== undefined && !s.stats?.length ? look.value(c) : s.stats?.length ? look.stats(c) : s.items?.length ? look.items(c) : look.people(c);

  // Plakat mit Bild: Kopfzeile liegt auf dem Bild, Text beginnt darunter
  const headInk = plakatPhoto && P ? "#ffffff" : ink;
  return (
    <div style={{ width: W, height: H, position: "relative", display: "flex", flexDirection: "column", overflow: "hidden", background: bg, color: ink, fontFamily: font, ...(look.upper ? { textTransform: "uppercase" } : {}) }}>
      {look.back?.(c)}
      {plakatPhoto && P && <Box style={{ position: "absolute", left: 0, top: 0, width: W, height: 300, background: "linear-gradient(to bottom, rgba(0,0,0,0.75), rgba(0,0,0,0))" }} />}
      <Col style={{ position: "relative", flex: 1, padding: `${top}px ${pad}px ${base}px` }}>
        <Box style={{ alignItems: "center", gap: 22, height: 90, color: headInk }}>
          <Pic src={logo} w={80} h={80} style={{ borderRadius: 40 }} />
          <Box style={{ fontSize: id === "arcade" ? 26 : id === "eintrittskarte" ? 34 : 42, lineHeight: 1.1 }}>Old Masters Allies</Box>
        </Box>
        {P ? (
          <Col style={{ flex: 1, justifyContent: plakatPhoto && hasBody ? "flex-end" : "center", gap, ...(plakatPhoto && hasBody ? { paddingBottom: post ? 20 : 60 } : {}) }}>{title}{body}</Col>
        ) : (
          <Box style={{ flex: 1, alignItems: "center", justifyContent: "space-between", ...(plakatPhoto && hasBody ? { flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 30 } : {}) }}>{title}{body}</Box>
        )}
        <Box style={{ alignItems: "center", justifyContent: "space-between", height: 70, ...(id === "plakat" && isEdge(s) && !plakatPhoto ? { color: "#ffffff" } : {}) }}>
          <Box style={showCta && s.cta ? { background: id === "plakat" ? NIGHT : id === "arcade" ? "#ffe14d" : ink, color: id === "arcade" ? "#1b1040" : id === "plakat" ? "#fff" : bg, padding: "12px 30px 14px", borderRadius: id === "arcade" || id === "comic" ? 0 : 40, fontSize: id === "arcade" ? 26 : 36, textTransform: "none" } : { fontFamily: TEXT, fontSize: 30, textTransform: "none" }}>
            {showCta && s.cta ? s.cta.label : footer}
          </Box>
          {position && <Box style={{ fontFamily: TEXT, fontSize: 30, ...(photoWide ? { color: "#ffffff", textShadow: "0 2px 10px rgba(0,0,0,0.9)" } : {}) }}>{`${position.index + 1} / ${position.total}`}</Box>}
        </Box>
      </Col>
    </div>
  );
}
