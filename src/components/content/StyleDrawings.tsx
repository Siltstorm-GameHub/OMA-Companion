import { type CSSProperties, type ReactNode } from "react";
import { At, Box, Col, LogoDisc, Panel, Pic } from "@/components/stories/parts";
import type { Palette, StyleId } from "@/lib/content/styles";
import { countLines } from "@/lib/stories/fit-text";
import { bevel, BLK, bold, EM, family, glow, honeycomb, NIGHT, Pixels, Plate, slant, stars, W, Win, type Ctx, type Drawing, type FontId } from "./kit";
import type { Plain } from "./plain";
import { RetroScene } from "./RetroScenes";

/**
 * Setzt eine Folie in einer Stilrichtung, für die ihre Serie nicht gezeichnet ist. Der Inhalt kommt als schlichte Fassung (plain.ts) und
 * wird aus Bausteinen gestapelt: Jeder kennt seine Höhe bei einem Maßstab, gewählt wird der größte, bei dem alles in die Fläche passt.
 */
type Kind = "kicker" | "title" | "pic" | "text" | "row" | "option" | "button" | "foot";
/** Kasten um einen Baustein: Innenabstand und Aussehen */
interface Deco { px?: number; py?: number; w?: number; right?: boolean; dots?: string; plate?: { fill: string; line: string }; hug?: boolean; style?: CSSProperties; color?: string; accent?: string }
interface Skin {
  title: FontId; main: FontId; body: FontId;
  titleMax: number; mainMax: number; bodyMax: number;
  accent: string; titleColor?: string; center?: boolean; titleCenter?: boolean; gap: number;
  /** Punktlinie zwischen Eintrag und Angabe */
  leader?: boolean;
  deco?: (kind: Kind, i: number) => Deco | undefined;
  /** Abrisslinie nach Bild oder Überschrift */
  cut?: (w: number) => { h: number; node: ReactNode };
  titleStyle?: CSSProperties; picStyle?: CSSProperties;
}
interface Block { h: (s: number) => number; el: (s: number) => ReactNode; flex?: boolean }

const LH: Partial<Record<FontId, number>> = { arcade: 1.42, plakat: 1.18, text: 1.24, comic: 1.12 };
const lh = (f: FontId) => LH[f] ?? 1.1;
/** Mittlere Zeichenbreite. Hier etwas vorsichtiger, weil die Texte beliebig kombiniert werden */
const em = (f: FontId) => (f === "sammelkarte" ? 0.56 : f === "eintrittskarte" ? 0.64 : EM[f]);
/** Kleiner wird Text am Handy unleserlich */
const MIN = 30;
/** Größe, bei der ein kurzer Text in einer Zeile bleibt */
const oneLine = (f: FontId, t: string, w: number, max: number) => Math.min(max, w / (Math.max(1, t.length) * em(f) * 1.08));
const chars = (x: Plain) => [x.kicker, x.title, x.text, x.foot, ...(x.rows ?? []).flatMap(r => [r.top, r.main, r.side, r.sub])].join("").length;
interface Fit { size: number; height: number }
/** Größe und Höhe eines Textes: höchstens `max`, lange Wörter passen immer in eine Zeile */
function fit(font: FontId, text: string, w: number, max: number): Fit {
  const longest = Math.max(1, ...text.split(/\s+/).map(x => x.length));
  const size = Math.floor(Math.min(max, w / (longest * em(font))));
  return { size, height: text.split("\n").reduce((a, p) => a + (p.trim() ? countLines(p, w, size, em(font)) : 0.6), 0) * size * lh(font) };
}
function Txt({ font, text, w, max, center, right, style }: { font: FontId; text: string; w: number; max: number; center?: boolean; right?: boolean; style?: CSSProperties }) {
  const { size } = fit(font, text, w, max);
  return (
    <Col style={{ width: w, fontFamily: family(font), fontSize: size, lineHeight: lh(font), ...(font === "plakat" || font === "comic" ? { textTransform: "uppercase" } : {}), ...style }}>
      {text.split("\n").map((p, i) => <Box key={i} style={{ width: w, minHeight: size * 0.6, ...(center ? { justifyContent: "center", textAlign: "center" } : right ? { justifyContent: "flex-end", textAlign: "right" } : {}) }}>{p}</Box>)}
    </Col>
  );
}

function blocks(x: Plain, k: Skin, w: number, p: Palette, logo: string): Block[] {
  const out: Block[] = [];
  /** inner bekommt die nutzbare Breite und den Maßstab */
  const add = (kind: Kind, i: number, inner: (iw: number, s: number, d: Deco) => { h: number; node: ReactNode }) => {
    const d = k.deco?.(kind, i) ?? {}, px = d.px ?? 0, pad = (s: number) => (d.py ?? 0) * Math.min(1, Math.max(0.45, s)), bw = Math.min(w, d.w ?? w), iw = bw - px * 2;
    out.push({
      h: s => inner(iw, s, d).h + pad(s) * 2,
      el: s => {
        const { h, node } = inner(iw, s, d), bh = h + pad(s) * 2;
        const body = <Col style={{ position: "relative", ...(d.hug ? {} : { width: bw }), height: bh, padding: `0 ${px}px`, justifyContent: "center", ...(d.color ? { color: d.color } : {}), ...d.style }}>
          {d.dots && <At x={0} y={0} w={bw}><Panel w={bw} h={bh} fill={d.dots} /></At>}{d.plate && <Plate w={bw} h={bh} fill={d.plate.fill} line={d.plate.line} />}{node}
        </Col>;
        return <Box style={{ width: w, justifyContent: d.right ? "flex-end" : k.center || d.hug ? (k.center ? "center" : "flex-start") : "flex-start" }}>{body}</Box>;
      },
    });
  };
  const text = (kind: Kind, i: number, value: string | undefined, font: FontId, max: number, style?: CSSProperties) => {
    const v = value?.trim();
    if (v) add(kind, i, (iw, s, d) => {
      const top = Math.max(MIN, max * s), m = fit(font, v, iw, top);
      // Kästen, die sich dem Text anpassen, brauchen dessen Breite
      const tw = d.hug ? Math.min(iw, Math.ceil(Math.max(...v.split("\n").map(l => l.length)) * m.size * em(font) * 1.15)) : iw;
      return { h: fit(font, v, tw, top).height, node: <Txt font={font} text={v} w={tw} max={top} center={k.center || d.hug || (kind === "title" && k.titleCenter)} style={{ position: "relative", ...style }} /> };
    });
  };
  const pic = (src: string | undefined, pw: number, ph: number, scene?: string, missing?: string) => src ? <Pic src={src} w={pw} h={ph} style={k.picStyle?.borderRadius ? { borderRadius: k.picStyle.borderRadius } : {}} />
    : scene ? <RetroScene scene={scene} w={pw} h={ph} />
    : <Box style={{ width: pw, height: ph, background: missing ? "#d9d5cc" : "#ffffff", color: "#3b3a38", alignItems: "center", justifyContent: "center" }}>{missing ? <Txt font="text" text={missing} w={Math.min(pw - 40, 620)} max={36} center /> : <LogoDisc src={logo} size={Math.min(pw, ph) * 0.86} />}</Box>;

  text("kicker", 0, x.kicker, k.main, k.mainMax * 0.72, k.deco?.("kicker", 0)?.color ? undefined : { color: k.accent });
  const title = () => text("title", 0, x.title, k.title, k.titleMax * ((x.title?.trim().length ?? 9) <= 6 ? 1.6 : 1), { ...(k.titleColor ? { color: k.titleColor } : {}), ...k.titleStyle });
  const image = () => {
    if (!x.pic) return;
    const d = k.deco?.("pic", 0) ?? {}, px = d.px ?? 0, py = d.py ?? 0;
    // Das Bild nimmt den Platz, den die Texte lassen
    out.push({ flex: true, h: () => 0, el: h => <Box style={{ width: w, height: h, padding: `${py}px ${px}px`, ...d.style }}><Box style={{ overflow: "hidden", width: w - px * 2, height: h - py * 2, ...k.picStyle }}>{pic(x.pic!.src, w - px * 2, h - py * 2, x.pic!.scene, x.pic!.missing)}</Box></Box> });
  };
  const cut = () => { if (k.cut) { const c = k.cut(w); out.push({ h: () => c.h, el: () => c.node }); } };
  const more = !!(x.text || x.rows?.length || x.buttons?.length);
  if (k.cut && x.pic) { image(); cut(); title(); } else { title(); if (x.title && more) cut(); image(); }
  text("text", 0, x.text, k.body, k.bodyMax);
  x.options?.forEach((o, i) => {
    if (i) add("foot", 9, (iw, s) => ({ h: 70 * s, node: <Txt font={k.main} text="oder" w={iw} max={56 * s} center style={{ color: k.accent }} /> }));
    add("option", i, (iw, s, d) => {
      const m = fit(k.title, o.text, iw, Math.min(k.titleMax, 120) * s);
      return { h: 190 * s + 36 + m.height, node: <Col style={{ alignItems: "center", gap: 36 }}><Pixels id={o.symbol} h={190 * s} color={d.accent ?? k.accent} /><Txt font={k.title} text={o.text} w={iw} max={Math.min(k.titleMax, 120) * s} center style={{ position: "relative" }} /></Col> };
    });
  });
  if (x.buttons?.length) {
    const n = x.buttons.length, bw = Math.min(400, (w - 30 * (n - 1)) / n), d = k.deco?.("button", 0) ?? {};
    out.push({ h: s => 104 * s, el: s => <Box style={{ width: w, gap: 30, ...(k.center ? { justifyContent: "center" } : {}) }}>{x.buttons!.map((b, i) => <Box key={i} style={{ width: bw, height: 104 * s, alignItems: "center", justifyContent: "center", border: `6px solid ${k.accent}`, ...(d.color ? { color: d.color } : {}), ...d.style }}><Txt font={k.main} text={b} w={bw - 40} max={oneLine(k.main, b, bw - 40, Math.min(54, k.mainMax) * s)} style={{ whiteSpace: "nowrap" }} center /></Box>)}</Box> });
  }
  // Lange Angaben passen nicht neben den Eintrag und rücken darunter
  x.rows?.filter(r => r.main.trim() || r.image).map(r => ((r.side?.trim().length ?? 0) > 12 ? { ...r, side: "", sub: [r.side, r.sub].filter(Boolean).join("\n") } : r)).forEach((r, i) => add("row", i, (iw, s, d) => {
    const small = Math.max(MIN, k.bodyMax * 0.78 * s), accent = d.accent ?? k.accent;
    // Eine Uhrzeit steht klein neben dem Namen, andere Angaben groß neben dem Eintrag
    const clock = !!r.top && !!r.side && /^\d{1,2}:\d{2}$/.test(r.side.trim()), side = clock ? "" : r.side?.trim() ?? "";
    const sideW = side ? Math.min(iw * 0.42, Math.ceil(side.length * k.mainMax * s * em(k.main) * 1.3)) : 0, mw = iw - (side ? sideW + 24 : 0);
    const big = Math.max(MIN, k.mainMax * s), ih = r.image || r.missing ? Math.round(300 * s) : 0;
    const main = fit(k.main, r.main, mw, big), top = r.top?.trim() ? fit(k.body, r.top, clock ? iw * 0.74 : iw, small) : null, sub = r.sub?.trim() ? fit(k.body, r.sub, iw, small) : null;
    const h = (ih ? ih + 18 : 0) + (top ? top.height + 6 : 0) + main.height + (sub ? sub.height + 6 : 0);
    return { h, node: (
      <Col style={{ position: "relative", width: iw }}>
        {ih > 0 && <Box style={{ width: iw, height: ih, marginBottom: 18, overflow: "hidden", ...k.picStyle }}>{pic(r.image, iw, ih, undefined, r.missing)}</Box>}
        {top && <Box style={{ width: iw, justifyContent: "space-between", marginBottom: 6 }}><Txt font={k.body} text={r.top!} w={clock ? iw * 0.74 : iw} max={small} center={k.center && !clock} style={{ color: accent }} />{clock && <Txt font={k.body} text={r.side!} w={iw * 0.24} max={small} right style={{ opacity: 0.7 }} />}</Box>}
        <Box style={{ width: iw, alignItems: "flex-end", justifyContent: "space-between" }}>
          <Txt font={k.main} text={r.main} w={mw} max={big} center={k.center && !side} />
          {side && <Txt font={k.main} text={side} w={sideW} max={oneLine(k.main, side, sideW, big)} right style={{ color: accent, whiteSpace: "nowrap" }} />}
        </Box>
        {sub && <Txt font={k.body} text={r.sub!} w={iw} max={small} center={k.center} style={{ marginTop: 6, opacity: 0.85 }} />}
        {k.leader && <Box style={{ width: iw, borderBottom: `5px dashed ${p.pInk}`, opacity: 0.35, marginTop: 10, height: 5 }} />}
      </Col>
    ) };
  }));
  text("foot", 0, x.foot, k.body, k.bodyMax * 0.85);
  return out;
}

const PIC_MIN = 300;
/** Bausteine stapeln: größter Maßstab, bei dem alles in w × h passt; ein Bild füllt den Rest */
function flow(x: Plain, k: Skin, w: number, h: number, p: Palette, logo: string): { height: number; node: ReactNode } {
  const list = blocks(x, k, w, p, logo), flex = list.some(b => b.flex);
  // Wenig Text darf größer werden, soll die Fläche aber nicht ganz füllen
  let s = flex ? 1 : 1.5, used = 0;
  for (; ; s -= 0.02) {
    const gaps = Math.max(0, list.length - 1) * k.gap * Math.max(0.5, s);
    used = list.reduce((a, b) => a + b.h(s), gaps);
    if (used + (flex ? PIC_MIN : 0) <= h * (s > 1 ? 0.84 : 1) || s <= 0.3) break;
  }
  const ph = flex ? Math.max(120, Math.min(h - used, w * 0.86)) : 0;
  return { height: used + ph, node: <Col style={{ width: w, gap: k.gap * Math.max(0.5, s) }}>{list.map((b, i) => <Box key={i} style={{ width: w, flexShrink: 0 }}>{b.el(b.flex ? ph : s)}</Box>)}</Col> };
}

type Frame = Omit<Drawing, "draw"> & { draw: (c: Ctx, x: Plain) => ReactNode };
const BUBBLE = 44;
const FRAMES: Record<StyleId, (x: Plain) => Frame> = {
  klassisch: () => ({
    bg: "bg", ink: "ink", back: glow,
    draw: ({ p, h, logo }, x) => {
      const card = { background: p.paper, border: "3px solid rgba(255,255,255,0.12)", borderRadius: 34 };
      return flow(x, { title: "text", main: "text", body: "text", titleMax: 124, mainMax: 60, bodyMax: 50, accent: p.a, gap: 32, titleStyle: { textShadow: `3px 0 0 ${p.ink}` }, picStyle: { borderRadius: 36 },
        deco: (kind, i) => kind === "row" ? { px: 40, py: 28, style: { ...card, borderLeft: `14px solid ${p.a}` } } : kind === "option" ? { px: 40, py: 38, color: i ? p.pInk : p.aInk, accent: i ? p.a : p.aInk, style: i ? card : { background: p.a, borderRadius: 34 } }
          : kind === "button" ? { color: p.aInk, style: { background: p.a, border: "none", borderRadius: 52 } } : undefined }, W, h, p, logo).node;
    },
  }),
  original: () => ({
    bg: "bg", ink: "ink", back: honeycomb,
    draw: ({ p, h, logo }, x) => flow(x, { title: "plakat", main: "plakat", body: "text", titleMax: 210, mainMax: 88, bodyMax: 54, accent: p.b, gap: 36, picStyle: { border: `8px solid ${p.b}` },
      deco: (kind, i) => kind === "row" ? { px: 46, py: 28, plate: { fill: p.paper, line: i % 2 ? p.b : p.a } } : kind === "option" ? { px: 46, py: 38, color: i ? p.pInk : p.aInk, accent: i ? p.b : p.aInk, plate: { fill: i ? p.paper : p.a, line: p.b } }
        : kind === "button" ? { color: p.aInk, style: { background: p.a, border: `6px solid ${p.b}` } } : undefined }, W, h - 20, p, logo).node,
  }),
  chat: () => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }, x) => {
      const bubble = (right: boolean): Deco => ({ w: 800, px: 44, py: 30, right, color: right ? p.aInk : p.pInk, accent: right ? p.bInk : p.b, style: { background: right ? p.a : p.paper, borderRadius: right ? `${BUBBLE}px ${BUBBLE}px 8px ${BUBBLE}px` : `${BUBBLE}px ${BUBBLE}px ${BUBBLE}px 8px`, boxShadow: "0 5px 0 rgba(0,0,0,0.1)" } });
      return flow(x, { title: "text", main: "text", body: "text", titleMax: 92, mainMax: 58, bodyMax: 50, accent: p.b, gap: 28, picStyle: { borderRadius: BUBBLE },
        deco: (kind, i) => kind === "kicker" ? { hug: true, px: 40, py: 14, color: p.ink, style: { background: p.hi, borderRadius: 40 } } : kind === "title" ? bubble(false) : kind === "text" ? bubble(true) : kind === "row" || kind === "option" ? bubble(i % 2 === 1)
          : kind === "button" ? { color: p.aInk, style: { background: p.a, border: "none", borderRadius: 52 } } : undefined }, W, h, p, logo).node;
    },
  }),
  rechner: () => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }, x) => {
      const w = W - 12, { kicker, ...rest } = x, inset: CSSProperties = { background: "#ffffff", ...bevel(5, true) };
      const f = flow(rest, { title: "text", main: "text", body: "text", titleMax: 100, mainMax: 58, bodyMax: 50, accent: p.a, gap: 28, picStyle: bevel(5, true), titleStyle: bold(p.pInk),
        deco: kind => kind === "row" ? { px: 30, py: 24, style: inset } : kind === "option" ? { px: 30, py: 30, style: { background: p.paper, ...bevel(7) } } : kind === "button" ? { style: { background: p.paper, ...bevel(6) } } : undefined }, w - 80, h - 160, p, logo);
      return <Box style={{ position: "relative", width: W, height: f.height + 160 }}><Win p={p} x={0} y={0} w={W} h={f.height + 160} title={kicker && kicker.length < 34 ? kicker : "Hinweis"}><Col style={{ padding: "40px 40px 0" }}>{f.node}</Col></Win></Box>;
    },
  }),
  comic: () => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }, x) => {
      const line = `10px solid ${BLK}`;
      return flow(x, { title: "comic", main: "comic", body: "text", titleMax: 190, mainMax: 88, bodyMax: 54, accent: p.b, gap: 26, picStyle: { border: line },
        titleColor: p.bInk, titleCenter: true, titleStyle: { textShadow: `6px 6px 0 ${BLK}` },
        deco: (kind, i) => kind === "title" ? { dots: p.b, px: 50, py: 54 } : kind === "kicker" ? { hug: true, px: 34, py: 18, color: BLK, style: { background: p.hi, border: line } } : kind === "text" ? { px: 44, py: 38, style: { background: p.paper, border: line } }
          : kind === "row" ? { px: 40, py: 26, style: { background: [p.paper, "#ffffff", p.hi][i % 3], border: line }, accent: BLK } : kind === "option" ? { px: 40, py: 36, dots: i ? p.a : p.hi, accent: BLK } : kind === "button" ? { color: BLK, style: { background: p.hi, border: line } } : undefined }, W, h, p, logo).node;
    },
  }),
  arcade: () => ({
    bg: "bg", ink: "ink", back: stars,
    draw: ({ p, h, logo }, x) => flow(x, { title: "arcade", main: chars(x) > 260 ? "text" : "arcade", body: chars(x) > 260 ? "text" : "arcade", titleMax: 100, mainMax: 50, bodyMax: 40, accent: p.b, titleColor: p.hi, gap: 44, picStyle: { border: `12px solid ${p.b}` },
      deco: (kind, i) => kind === "row" || kind === "option" ? { px: 40, py: 34, accent: i % 2 ? p.b : p.a, style: { border: `12px solid ${i % 2 ? p.b : p.a}` } } : kind === "button" ? { color: p.hi, style: { border: `10px solid ${p.a}` } } : undefined }, W, h, p, logo).node,
  }),
  tafel: () => ({
    bg: "bg", ink: "ink", back: c => <At x={30} y={30} w={1020} h={c.H - 60} style={{ background: c.p.paper, borderRadius: 8, boxShadow: "inset 0 0 90px rgba(0,0,0,0.5)" }} />,
    draw: ({ p, h, logo }, x) => {
      const one = (x.rows ?? []).every(r => !r.side);
      const f = flow(x, { title: "fotoalbum", main: "fotoalbum", body: "fotoalbum", titleMax: 200, mainMax: 80, bodyMax: 62, accent: p.hi, gap: 38, center: one, leader: true, picStyle: { border: "14px solid #fffdf6" }, titleCenter: true,
        deco: kind => kind === "option" ? { px: 30, py: 30, style: { border: `6px dashed ${p.hi}`, borderRadius: 30 } } : kind === "button" ? { style: { border: `6px dashed ${p.hi}`, borderRadius: 24 } } : undefined }, 900, h - 10, p, logo);
      return <Box style={{ width: W, justifyContent: "center" }}>{f.node}</Box>;
    },
  }),
  plakat: x => {
    const cover = !!x.title && !x.rows?.length && !x.pic && !x.buttons?.length;
    return {
      ...(cover ? { bg: "a", ink: "aInk", foot: "bInk", back: slant("b", 0.87, 0.8, -7) } : { bg: "b", ink: "bInk" }) as Pick<Frame, "bg" | "ink" | "foot" | "back">,
      draw: ({ p, h, logo }, y) => flow(y, { title: "plakat", main: "plakat", body: "text", titleMax: cover ? 330 : 170, mainMax: cover ? 150 : 104, bodyMax: cover ? 100 : 54, accent: cover ? p.aInk : p.a, titleColor: cover ? undefined : p.a, gap: 40, picStyle: { borderRadius: 18 },
        deco: (kind, i) => kind === "option" ? { px: 40, py: 40, color: i ? p.ink : p.aInk, accent: i ? p.a : p.aInk, style: { background: i ? p.bg : p.a, borderRadius: 18 } } : kind === "button" ? { color: p.aInk, style: { background: p.a, border: "none", borderRadius: 14 } } : undefined }, W, cover ? h - 170 : h, p, logo).node,
    };
  },
  fotoalbum: x => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }) => {
      const f = flow(x, { title: "fotoalbum", main: "fotoalbum", body: "fotoalbum", titleMax: 180, mainMax: 80, bodyMax: 62, accent: p.a, gap: 34, leader: true, picStyle: { borderRadius: 4 },
        deco: (kind, i) => kind === "option" ? { px: 30, py: 30, color: i ? p.bInk : p.aInk, accent: "#ffffff", style: { background: i ? p.b : p.a, borderRadius: 10 } } : kind === "button" ? { style: { border: `6px solid ${p.a}`, borderRadius: 30 } } : undefined }, 760, h - 170, p, logo);
      return (
        <Col style={{ position: "relative", width: 880, height: f.height + 150, margin: "0 36px", background: p.paper, color: p.pInk, transform: "rotate(-1.5deg)", boxShadow: "0 16px 40px rgba(30,20,10,0.35)", padding: "80px 60px 0" }}>
          <At x={335} y={-28} w={210} h={58} style={{ background: p.hi, opacity: 0.9 }} />{f.node}
        </Col>
      );
    },
  }),
  sammelkarte: x => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }) => {
      const iw = 840, f = flow(x, { title: "sammelkarte", main: "sammelkarte", body: "text", titleMax: 190, mainMax: 80, bodyMax: 50, accent: p.pInk, center: !(x.rows ?? []).some(r => r.side), gap: 30, picStyle: { borderRadius: 26 },
        deco: (kind, i) => kind === "row" ? { px: 36, py: 26, accent: "#1a1a22", style: { background: i % 2 ? p.b : p.a, color: "#1a1a22", borderRadius: 26 } } : kind === "option" ? { px: 30, py: 34, accent: "#1a1a22", style: { background: i ? p.b : p.a, borderRadius: 30 } } : kind === "kicker" ? { hug: true, px: 34, py: 12, color: p.aInk, style: { background: p.a, borderRadius: 40 } } : kind === "button" ? { style: { border: `8px solid ${p.a}`, borderRadius: 30 } } : undefined }, iw - 90, h - 150, p, logo);
      return (
        <Box style={{ width: iw + 60, margin: "0 26px", height: f.height + 150, background: p.a, borderRadius: 56, padding: 30, transform: "rotate(-1.5deg)", boxShadow: "0 24px 50px rgba(0,0,0,0.4)" }}>
          <Col style={{ width: iw, height: f.height + 90, background: p.paper, color: p.pInk, borderRadius: 30, padding: "45px 45px 0" }}>{f.node}</Col>
        </Box>
      );
    },
  }),
  eintrittskarte: x => ({
    bg: "bg", ink: "ink",
    draw: ({ p, h, logo }) => {
      const w = 920, pad = 56;
      const f = flow(x, { title: "eintrittskarte", main: "eintrittskarte", body: "text", titleMax: 150, mainMax: 60, bodyMax: 48, accent: p.pInk, gap: 34, picStyle: { borderRadius: 20 },
        cut: () => ({ h: 88, node: <Box style={{ position: "relative", width: w - pad * 2, height: 88 }}><At x={-pad} y={39} w={w} h={10} style={{ borderTop: `10px dashed ${p.pInk}` }} /><At x={-pad - 44} y={0} w={88} h={88} style={{ background: p.bg, borderRadius: 44 }} /><At x={w - pad - 44} y={0} w={88} h={88} style={{ background: p.bg, borderRadius: 44 }} /></Box> }),
        deco: (kind, i) => kind === "option" ? { px: 30, py: 34, color: i ? p.pInk : p.aInk, accent: i ? p.pInk : p.aInk, style: i ? { border: `9px dashed ${p.pInk}`, borderRadius: 26 } : { background: p.a, borderRadius: 26 } } : kind === "button" ? { style: { border: `7px solid ${p.pInk}`, borderRadius: 20 } } : undefined }, w - pad * 2, h - 120, p, logo);
      return <Col style={{ position: "relative", width: w, height: f.height + 110, margin: "0 16px", background: p.paper, color: p.pInk, borderRadius: 44, overflow: "hidden", transform: "rotate(-1.5deg)", padding: `55px ${pad}px 0` }}>{f.node}</Col>;
    },
  }),
  schild: x => ({
    bg: "bg", ink: "ink", back: c => <>{[180, 360, 540, 720, 900].map(v => <At key={v} x={v - 4} y={0} w={8} h={c.H} style={{ background: "rgba(0,0,0,0.22)" }} />)}</>,
    draw: ({ p, h, logo }) => {
      const f = flow(x, { title: "plakat", main: "plakat", body: "text", titleMax: 170, mainMax: 82, bodyMax: 48, accent: p.a, center: !(x.rows ?? []).some(r => r.side), gap: 34, picStyle: { borderRadius: 14 },
        deco: (kind, i) => kind === "option" ? { px: 30, py: 30, color: i ? p.pInk : p.aInk, accent: i ? p.a : p.aInk, style: i ? { border: `8px solid ${p.a}`, borderRadius: 22 } : { background: p.a, borderRadius: 22 } } : kind === "button" ? { color: p.aInk, style: { background: p.a, border: "none", borderRadius: 18 } } : undefined }, 716, h - 220, p, logo);
      const sh = f.height + 210;
      const screw = (sx: number, sy: number) => <At x={sx} y={sy} w={34} h={34} style={{ borderRadius: 17, background: p.hi, alignItems: "center", justifyContent: "center" }}><Box style={{ width: 24, height: 5, background: NIGHT, opacity: 0.5, transform: "rotate(-35deg)" }} /></At>;
      return (
        <Col style={{ position: "relative", width: 900, height: sh, margin: "0 26px", background: p.paper, color: p.pInk, borderRadius: 40, padding: 26, boxShadow: "0 22px 44px rgba(0,0,0,0.4)" }}>
          <Col style={{ width: 848, height: sh - 52, border: `8px solid ${p.a}`, borderRadius: 26, alignItems: "center", justifyContent: "center" }}>{f.node}</Col>
          {screw(50, 50)}{screw(816, 50)}{screw(50, sh - 84)}{screw(816, sh - 84)}
        </Col>
      );
    },
  }),
};

export function styleDrawing(style: StyleId, x: Plain): Drawing {
  const f = FRAMES[style](x);
  return { bg: f.bg, ink: f.ink, foot: f.foot, back: f.back, draw: c => f.draw(c, x) };
}
