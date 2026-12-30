import { type CSSProperties, type ReactNode } from "react";
import { At, Box, Burst, Col, Panel, Pic } from "@/components/stories/parts";
import type { ContentSlide, SlideText } from "@/lib/content/types";
import { seriesById } from "@/lib/content/types";
import type { SeriesId } from "@/lib/content/series";
import { countLines, fitText } from "@/lib/stories/fit-text";
import { LOOK_FONTS, LOOK_TEXT_FONT, type DrawnLook } from "@/lib/stories/looks";

/**
 * Eine Folie der Social-Media-Redaktion, 1080 × 1350 (Beitrag) oder 1080 × 1920 (Story, Reel). Läuft in der App (DOM)
 * und als Bild (Satori): nur Inline-Styles und Flexbox, jedes Element mit mehreren Kindern ist display:flex.
 *
 * Aufbau: Etikett oben links (in jeder Serie gleich), Inhalt in einer Fläche von 952 × h, darunter der Kontoname. Im
 * Hochformat bleibt oben und unten Platz frei, weil Instagram und TikTok dort eigene Knöpfe darüberlegen.
 */

export type ContentFormat = "post" | "portrait";
export const CONTENT_SIZES: Record<ContentFormat, { width: number; height: number }> = {
  post: { width: 1080, height: 1350 }, portrait: { width: 1080, height: 1920 },
};

interface Ctx { s: ContentSlide; f: SlideText; rows: SlideText[]; h: number; P: boolean; H: number; logo: string }
interface Drawing {
  bg: string;
  ink: string;
  /** Fläche hinter dem Inhalt, über das ganze Bild */
  back?: (c: Ctx) => ReactNode;
  draw: (c: Ctx) => ReactNode;
}

const W = 952;
const NIGHT = "#0c0d14", TEAL = "#2dd4bf", RED = "#8b2020", INK = "#2e2018", BLK = "#111111", YEL = "#ffe14d", GOLD = "#ffc93c", CREAM = "#fff6e3", CORK = "#c9a27a";

type FontId = DrawnLook | "text";
const EM: Record<FontId, number> = { plakat: 0.48, fotoalbum: 0.49, comic: 0.45, sammelkarte: 0.48, eintrittskarte: 0.6, arcade: 1.02, text: 0.54 };
const TEXT = `'${LOOK_TEXT_FONT.name}', sans-serif`;
const family = (f: FontId) => (f === "text" ? TEXT : `'${LOOK_FONTS[f].name}', ${TEXT}`);
const sizeOf = (font: FontId, text: string, w: number, max: number, lines: number, min = 22) => fitText(text, { width: w, max, lines, min, em: EM[font] });

/** Text in einer Look-Schrift, der sich in Breite × Zeilen einpasst. Eigene Zeilenumbrüche bleiben. */
function T({ font, text, w = W, max, lines = 1, min, lh = 1.08, center, right, style }: {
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

// ── Gruppenchat ───────────────────────────────────────────────────────────────────────────────────────────
const CHAT = "#dcd3f2", VIOLET = "#6a3fb0";
const chat: Drawing = {
  bg: CHAT, ink: "#14161f",
  draw: ({ f, rows: all, h }) => {
    const rows = all.filter(r => r.text.trim());
    const lines = (r: SlideText, size: number) => countLines(r.text, 660, size, EM.text);
    // Bei vielen oder langen Nachrichten rücken die Blasen enger zusammen, damit die Schrift lesbar bleibt
    const airy = { pad: 28, name: 35, gap: 30 }, tight = { pad: 18, name: 30, gap: 16 };
    const height = (r: SlideText, size: number, m: typeof airy) => m.pad * 2 + m.name * 1.2 + 8 + lines(r, size) * size * 1.16;
    const fit = (m: typeof airy, max: number) => {
      const used = (f.titel ? 66 + m.gap : 0) + (f.tippt ? 124 + m.gap : 0) - m.gap;
      let size = max;
      while (size > 24 && rows.reduce((a, r) => a + height(r, size, m) + m.gap, used) > h) size -= 1;
      return size;
    };
    const m = fit(airy, 63) < 48 ? tight : airy, size = fit(m, 63);
    return (
      <Col style={{ width: W, gap: m.gap }}>
        {f.titel && <Box style={{ width: W, justifyContent: "center" }}><Box style={{ background: "rgba(255,255,255,0.55)", borderRadius: 33, height: 66, alignItems: "center", padding: "0 40px", fontFamily: TEXT, fontSize: 33 }}>{f.titel}</Box></Box>}
        {rows.map((r, i) => {
          // Wer zuerst schreibt, steht links, alle anderen rechts
          const right = r.name.trim() !== (rows[0].name ?? "").trim();
          return (
            <Box key={i} style={{ width: W, justifyContent: right ? "flex-end" : "flex-start" }}>
              <Col style={{ position: "relative", width: 766, height: height(r, size, m), background: right ? TEAL : "#ffffff", padding: `${m.pad}px 44px`, boxShadow: "0 5px 0 rgba(0,0,0,0.1)", borderRadius: right ? "44px 44px 8px 44px" : "44px 44px 44px 8px" }}>
                <Box style={{ width: 678, justifyContent: "space-between", fontFamily: TEXT, fontSize: m.name, lineHeight: 1.2 }}><Box style={{ color: right ? "#0b5e54" : VIOLET }}>{r.name}</Box><Box style={{ opacity: 0.65 }}>{r.zeit}</Box></Box>
                <Box style={{ width: 678, fontFamily: TEXT, fontSize: size, lineHeight: 1.16, marginTop: 8 }}>{r.text}</Box>
              </Col>
            </Box>
          );
        })}
        {f.tippt && (
          <Box style={{ alignItems: "center", gap: 34 }}>
            <Box style={{ background: "#ffffff", width: 220, height: 124, borderRadius: "44px 44px 44px 8px", alignItems: "center", justifyContent: "center", gap: 18 }}>
              {[1, 0.6, 0.3].map(o => <Box key={o} style={{ width: 28, height: 28, borderRadius: 14, background: VIOLET, opacity: o }} />)}
            </Box>
            <Box style={{ fontFamily: TEXT, fontSize: 37, opacity: 0.75 }}>{`${f.tippt} schreibt …`}</Box>
          </Box>
        )}
      </Col>
    );
  },
};

// ── Alter Rechner ─────────────────────────────────────────────────────────────────────────────────────────
const GREY = "#c6c6c6";
const bevel = (n: number, inset = false): CSSProperties => {
  const [a, b] = inset ? ["#444444", "#ffffff"] : ["#ffffff", "#444444"];
  return { borderTop: `${n}px solid ${a}`, borderLeft: `${n}px solid ${a}`, borderRight: `${n}px solid ${b}`, borderBottom: `${n}px solid ${b}` };
};
/** Fett gibt es in der Textschrift nicht (Satori hat nur eine Stärke), darum mit Schattenkante */
const bold = (color = BLK): CSSProperties => ({ textShadow: `1px 0 0 ${color}` });
function Win({ x, y, w, h, title, children }: { x: number; y: number; w: number; h: number; title: string; children: ReactNode }) {
  return (
    <Col style={{ position: "absolute", left: x, top: y, width: w, height: h, background: GREY, color: BLK, ...bevel(6), boxShadow: "8px 8px 0 rgba(0,0,0,0.25)" }}>
      <Box style={{ background: "#101a86", height: 68, padding: "0 12px 0 20px", alignItems: "center", justifyContent: "space-between" }}>
        <Box style={{ fontFamily: TEXT, fontSize: 38, color: "#ffffff", ...bold("#ffffff") }}>{title}</Box>
        <Box style={{ background: GREY, width: 52, height: 48, alignItems: "center", justifyContent: "center", ...bevel(4) }}>
          <svg width={22} height={22} viewBox="0 0 22 22"><path d="M3 3L19 19M19 3L3 19" stroke={BLK} strokeWidth={4} /></svg>
        </Box>
      </Box>
      <Col style={{ position: "relative", flex: 1 }}>{children}</Col>
    </Col>
  );
}
const WinButton = ({ text, w }: { text: string; w: number }) => <Box style={{ width: w, height: 98, background: GREY, alignItems: "center", justifyContent: "center", ...bevel(6) }}><T font="text" text={text} w={w - 30} max={44} center /></Box>;
const taskbar = (c: Ctx, handle: string) => {
  const y = c.P ? 1690 : 1254;
  return (
    <Box style={{ position: "absolute", left: 0, top: y, width: 1080, height: 96, background: GREY, borderTop: "6px solid #ffffff", alignItems: "center", justifyContent: "space-between", padding: "0 18px", color: BLK, fontFamily: TEXT, fontSize: 38 }}>
      <Box style={{ width: 190, height: 70, alignItems: "center", justifyContent: "center", ...bevel(5), ...bold() }}>Los</Box>
      <Box style={{ fontSize: 34 }}>{handle}</Box>
      <Box style={{ width: 190, height: 70, alignItems: "center", justifyContent: "center", ...bevel(5, true) }}>{c.f.uhr}</Box>
    </Box>
  );
};
/** Gezeichnete LAN-Party, solange kein eigenes Foto hochgeladen ist */
function LanParty({ w, h }: { w: number; h: number }) {
  const crt = (x: number, screen: ReactNode) => (
    <g transform={`translate(${x} 196)`}>
      <path d="M0 14Q0 0 14 0H246Q260 0 260 14V186Q260 200 246 200H14Q0 200 0 186Z" fill="#e2d8bf" /><rect x="24" y="22" width="212" height="146" rx="16" fill="#12201f" />
      {screen}<rect x="206" y="178" width="24" height="10" rx="5" fill={TEAL} /><path d="M80 200H180L204 232H56Z" fill="#c8bc9e" />
    </g>
  );
  return (
    <svg width={w} height={h} viewBox="0 0 760 620" preserveAspectRatio="xMidYMid slice">
      <rect width="760" height="620" fill="#274450" /><circle cx="380" cy="60" r="250" fill="#f1c56a" opacity="0.22" />
      <path d="M380 0V56" stroke="#111111" strokeWidth="6" /><path d="M330 92Q380 20 430 92Z" fill="#e08a4f" />
      <rect y="420" width="760" height="200" fill="#8a5a35" /><rect y="420" width="760" height="16" fill="#a87045" />
      {crt(40, <g><path d="M44 140L96 84L128 112L168 60L216 140Z" fill={TEAL} /><circle cx="70" cy="58" r="13" fill={YEL} /></g>)}
      {crt(452, <g><rect x="44" y="118" width="172" height="14" fill="#ef4e4e" /><rect x="116" y="76" width="26" height="42" fill={YEL} /><rect x="56" y="50" width="48" height="12" fill="#ffffff" /></g>)}
      <path d="M170 430C240 540 330 470 390 560S560 600 590 430" fill="none" stroke="#1c1c22" strokeWidth="13" /><path d="M340 436C360 520 460 520 700 600" fill="none" stroke="#ef4e4e" strokeWidth="9" />
      <g transform="translate(322 330)"><rect width="42" height="92" rx="7" fill="#2f9e58" /><rect y="28" width="42" height="28" fill="#ffffff" /><rect x="56" y="18" width="42" height="74" rx="7" fill="#d23c3c" /><rect x="56" y="42" width="42" height="22" fill="#ffffff" /></g>
      <g transform="translate(228 520)"><ellipse cx="70" cy="34" rx="110" ry="30" fill="#f6efe0" /><path d="M4 30L70 4L136 30L70 48Z" fill="#f0b23c" /><circle cx="62" cy="26" r="8" fill="#c43a2c" /><circle cx="92" cy="30" r="8" fill="#c43a2c" /></g>
    </svg>
  );
}
const DESK = { bg: "#0b7f7c", ink: "#ffffff" };
const fehler: Drawing = {
  ...DESK,
  draw: ({ f, s, h }) => {
    const y2 = h - 530, h1 = Math.min(690, y2 + 130);
    return (
      <Box style={{ position: "relative", width: W, height: h }}>
        <Win x={0} y={0} w={860} h={h1} title={f.datei}>
          <Box style={{ margin: 12, width: 824, height: h1 - 104, overflow: "hidden", ...bevel(5, true) }}>
            {s.image ? <Pic src={s.image} w={814} h={h1 - 114} /> : <LanParty w={814} h={h1 - 114} />}
          </Box>
        </Win>
        <Win x={66} y={y2} w={886} h={530} title="Achtung">
          <Box style={{ padding: "36px 40px 0", gap: 36 }}>
            <svg width={150} height={150} viewBox="0 0 100 100" style={{ flexShrink: 0 }}><path d="M50 6L96 90H4Z" fill="#ffd800" stroke={BLK} strokeWidth={6} strokeLinejoin="round" /><path d="M50 34V62M50 72V80" stroke={BLK} strokeWidth={10} /></svg>
            <Col style={{ gap: 18 }}><T font="text" text={f.titel} w={600} max={50} lines={2} style={bold()} /><T font="text" text={f.text} w={600} max={40} lines={3} lh={1.2} /></Col>
          </Box>
          <Box style={{ position: "absolute", left: 0, bottom: 34, width: 874, justifyContent: "center", gap: 36 }}>
            {f.ja && <WinButton text={f.ja} w={300} />}{f.nein && <WinButton text={f.nein} w={330} />}
          </Box>
        </Win>
      </Box>
    );
  },
};
const frage: Drawing = {
  ...DESK,
  draw: ({ f, h }) => (
    <Box style={{ position: "relative", width: W, height: h }}>
      <Win x={0} y={0} w={W} h={470} title={f.fenster}>
        <Col style={{ padding: "30px 40px", gap: 20 }}>
          <T font="text" text={f.titel} w={850} max={56} style={bold()} />
          <Box style={{ width: 860, height: 92, background: "#ffffff", padding: 8, gap: 8, ...bevel(5, true) }}>{Array.from({ length: 7 }, (_, i) => <Box key={i} style={{ width: 52, height: 66, background: "#101a86" }} />)}</Box>
          <T font="text" text={f.zeile1} w={850} max={46} /><T font="text" text={f.zeile2} w={850} max={46} />
        </Col>
      </Win>
      <Win x={66} y={h - 530} w={886} h={530} title="Erinnerung">
        <Col style={{ padding: "34px 40px", gap: 34 }}>
          <T font="text" text={f.frage} w={790} max={66} lines={3} lh={1.15} style={bold()} />
          <Box style={{ width: 794, height: 160, background: "#ffffff", padding: "0 26px", alignItems: "center", ...bevel(5, true) }}><T font="text" text={`${f.eingabe}|`} w={730} max={50} /></Box>
        </Col>
      </Win>
    </Box>
  ),
};

// ── Comic ─────────────────────────────────────────────────────────────────────────────────────────────────
const moment: Drawing = {
  bg: "#ffffff", ink: BLK,
  draw: ({ f, s, h, logo }) => {
    const ph = h - 330;
    return (
      <Box style={{ position: "relative", width: W, height: h }}>
        <Panel w={W} h={ph} fill={TEAL}>
          {s.image ? <Pic src={s.image} w={W - 20} h={ph - 20} style={{ position: "absolute", left: 0, top: 0 }} />
            : <Box style={{ position: "relative", width: 700, height: 560, marginTop: -90, alignItems: "center", justifyContent: "center" }}><Burst w={700} h={560} fill="#ffffff" stroke={BLK} /><Pic src={logo} w={270} h={270} style={{ borderRadius: 135, position: "relative" }} /></Box>}
        </Panel>
        {f.knall && <At x={392} y={ph - 195} w={560} h={380} style={{ alignItems: "center", justifyContent: "center" }}>
          <Burst w={560} h={380} fill={YEL} stroke={BLK} points={14} /><T font="comic" text={f.knall} w={360} max={94} lines={2} center style={{ position: "relative" }} />
        </At>}
        {f.kasten && <At x={0} y={ph + 34} w={376} h={120} style={{ border: `10px solid ${BLK}`, background: "#ffffff", alignItems: "center", justifyContent: "center" }}><T font="comic" text={f.kasten} w={320} max={58} lines={2} center /></At>}
        <At x={0} y={ph + 206} w={W}><T font="comic" text={f.satz} max={82} /></At>
      </Box>
    );
  },
};
const erklaerung: Drawing = {
  bg: "#ffffff", ink: BLK,
  draw: ({ f, h }) => {
    const a = Math.round(h * 0.46), b = h - a - 28;
    return (
      <Col style={{ gap: 28 }}>
        <Panel w={W} h={a} fill="#ef4e4e"><T font="comic" text={f.titel} w={840} max={175} lines={2} center style={{ color: "#ffffff", textShadow: `7px 7px 0 ${BLK}` }} /></Panel>
        <Box style={{ width: W, height: b, border: `10px solid ${BLK}`, background: "#ffd9a8", alignItems: "center", padding: "0 54px" }}><Para text={f.text} w={820} h={b - 80} max={56} /></Box>
      </Col>
    );
  },
};
/** Fließtext mit Absätzen, so groß, dass er in die Höhe passt */
function Para({ text, w, h, max, center }: { text: string; w: number; h: number; max: number; center?: boolean }) {
  const parts = text.split("\n");
  let size = max;
  while (size > 24 && parts.reduce((a, p) => a + (p.trim() ? countLines(p, w, size, EM.text) : 0.7), 0) * size * 1.32 > h) size -= 2;
  return <Col style={{ width: w, fontFamily: TEXT, fontSize: size, lineHeight: 1.32 }}>{parts.map((p, i) => <Box key={i} style={{ width: w, minHeight: size * 0.7, ...(center ? { justifyContent: "center", textAlign: "center" } : {}) }}>{p}</Box>)}</Col>;
}

// ── Arcade ────────────────────────────────────────────────────────────────────────────────────────────────
const PINK = "#ff5a7a", SPACE = "#1b1040";
const PIXELS: Record<string, string[]> = {
  pad: ["0111111110", "1101111011", "1000110101", "1101111011", "1111111111", "1110000111", "1100000011"],
  netz: ["0011100", "0100010", "1001001", "0010100", "0000000", "0001000"],
  herz: ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"],
  mond: ["0011110", "0111000", "1110000", "1110000", "1110001", "0111111", "0011110"],
  sonne: ["1001001", "0101010", "0011100", "1111111", "0011100", "0101010", "1001001"],
  schwert: ["00000011", "00000111", "00001110", "10011100", "11111000", "01110000", "11101000", "11000000"],
  tasse: ["0101000", "0010100", "1111110", "1111101", "1111101", "1111110", "0111100"],
  pokal: ["11111111", "10111101", "10111101", "01111110", "00111100", "00011000", "00111100"],
};
function Pixels({ id, h, color }: { id: string; h: number; color: string }) {
  const rows = PIXELS[id] ?? PIXELS.pad, cols = rows[0].length, u = h / rows.length;
  return <svg width={cols * u} height={h} viewBox={`0 0 ${cols} ${rows.length}`} shapeRendering="crispEdges">{rows.flatMap((r, y) => [...r].map((p, x) => (p === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={color} /> : null))).filter(Boolean)}</svg>;
}
const STARS = [[0.08, 0.06], [0.91, 0.11], [0.48, 0.03], [0.03, 0.52], [0.975, 0.76], [0.02, 0.88], [0.65, 0.965], [0.97, 0.36]];
const stars = (c: Ctx) => <>{STARS.map(([x, y], i) => <At key={i} x={x * 1080} y={y * c.H} w={14} h={14} style={{ background: "#9d8cff" }} />)}</>;
const wahl: Drawing = {
  bg: SPACE, ink: "#ffffff", back: stars,
  draw: ({ f, h }) => {
    const bh = Math.round((h - 150) / 2);
    const side = (text: string, sym: string, color: string) => (
      <Col style={{ width: W, height: bh, border: `14px solid ${color}`, alignItems: "center", justifyContent: "center", gap: 44 }}><Pixels id={sym} h={Math.round(bh * 0.42)} color={color} /><T font="arcade" text={text} w={860} max={58} min={30} center /></Col>
    );
    return <Col>{side(f.a, f.symbolA, PINK)}<Box style={{ height: 150, alignItems: "center", justifyContent: "center" }}><T font="arcade" text="VS" w={300} max={82} center style={{ color: YEL }} /></Box>{side(f.b, f.symbolB, TEAL)}</Col>;
  },
};
/** Prozent für die erste Antwort, begrenzt auf 0–100 */
export const percent = (raw: string) => Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
const ergebnis: Drawing = {
  bg: SPACE, ink: "#ffffff", back: stars,
  draw: ({ f }) => {
    const p = percent(f.prozent);
    const bar = (name: string, v: number, color: string) => (
      <Col style={{ gap: 26 }}>
        <T font="arcade" text={name} max={46} min={28} />
        <Box style={{ width: W, justifyContent: "space-between", alignItems: "center" }}>
          <Box style={{ gap: 8 }}>{Array.from({ length: 14 }, (_, k) => <Box key={k} style={{ width: 40, height: 110, background: k < Math.round((v / 100) * 14) ? color : "#3a2b70" }} />)}</Box>
          <T font="arcade" text={`${v}%`} w={256} max={60} right style={{ color }} />
        </Box>
      </Col>
    );
    return <Col style={{ gap: 90 }}><T font="arcade" text={f.titel} max={66} lines={2} lh={1.4} style={{ color: YEL }} />{bar(f.a, p, PINK)}{bar(f.b, 100 - p, TEAL)}<T font="arcade" text={f.satz} max={38} lines={3} lh={1.6} /></Col>;
  },
};

// ── Tageskarte ────────────────────────────────────────────────────────────────────────────────────────────
const CHALK = "#f4f1e4", CHALK_Y = "#ffd36b";
const board = { bg: "#8a5a35", ink: CHALK, back: (c: Ctx) => <At x={30} y={30} w={1020} h={c.H - 60} style={{ background: "#20352d", borderRadius: 8, boxShadow: "inset 0 0 90px rgba(0,0,0,0.5)" }} /> };
const karte: Drawing = {
  ...board,
  draw: ({ f, rows, h }) => {
    const rh = Math.min(290, (h - 250) / rows.length);
    return (
      <Col style={{ width: W, height: h }}>
        <T font="fotoalbum" text={f.titel} max={170} center lh={1} />
        <Box style={{ width: W, height: 70, justifyContent: "center", alignItems: "center" }}><svg width={400} height={26} viewBox="0 0 400 26"><path d="M6 14Q100 0 200 14T394 12" fill="none" stroke={CHALK_Y} strokeWidth={7} strokeLinecap="round" /></svg></Box>
        {rows.map((r, i) => {
          const zeit = sizeOf("fotoalbum", r.zeit, 230, 70, 1);
          return (
            <Col key={i} style={{ height: rh, justifyContent: "center", padding: "0 20px" }}>
              <T font="fotoalbum" text={r.art} w={900} max={46} style={{ color: CHALK_Y }} />
              <Box style={{ width: 912, alignItems: "flex-end", gap: 16, marginTop: 4 }}>
                <Box style={{ fontFamily: family("fotoalbum"), fontSize: sizeOf("fotoalbum", r.spiel, 640, 70, 1, 34), lineHeight: 1.1, whiteSpace: "nowrap" }}>{r.spiel}</Box>
                <Box style={{ flex: 1, borderBottom: "6px dashed rgba(244,241,228,0.55)", marginBottom: 16 }} />
                <Box style={{ fontFamily: family("fotoalbum"), fontSize: zeit, lineHeight: 1.1, whiteSpace: "nowrap" }}>{r.zeit}</Box>
              </Box>
              <T font="fotoalbum" text={r.satz} w={900} max={46} style={{ opacity: 0.8, marginTop: 6 }} />
            </Col>
          );
        })}
      </Col>
    );
  },
};
const gericht: Drawing = {
  ...board,
  draw: ({ s, f, rows, h }) => {
    const ih = h - 250 - rows.length * 84 - 110;
    return (
      <Col style={{ width: W, height: h, padding: "0 20px" }}>
        <T font="fotoalbum" text={f.art} w={912} max={46} style={{ color: CHALK_Y }} />
        <T font="fotoalbum" text={f.spiel} w={912} max={104} min={50} />
        <Box style={{ width: 912, height: ih, background: "#fffdf6", padding: 16, transform: "rotate(-1deg)", margin: "30px 0 44px" }}>
          {s.image ? <Pic src={s.image} w={880} h={ih - 32} /> : <Box style={{ width: 880, height: ih - 32, background: "#d9d3c4", color: INK, alignItems: "center", justifyContent: "center" }}><T font="fotoalbum" text="Hier fehlt noch ein Bild" w={600} max={52} center /></Box>}
        </Box>
        {rows.map((r, i) => <Box key={i} style={{ width: 912, height: 84, justifyContent: "space-between", alignItems: "center" }}><T font="fotoalbum" text={r.name} w={380} max={60} style={{ opacity: 0.75 }} /><T font="fotoalbum" text={r.wert} w={520} max={60} right /></Box>)}
        <T font="fotoalbum" text={f.hinweis} w={912} max={46} lines={2} style={{ color: CHALK_Y, marginTop: 24 }} />
      </Col>
    );
  },
};

// ── Plakat ────────────────────────────────────────────────────────────────────────────────────────────────
const slant = (color: string, post: number, portrait: number, rot: number) => function Slant(c: Ctx) { return <At x={-250} y={c.H * (c.P ? portrait : post)} w={1700} h={c.H} rot={rot} style={{ background: color }} />; };
const begriff: Drawing = {
  bg: TEAL, ink: NIGHT, back: slant(RED, 0.87, 0.8, -7),
  draw: ({ f }) => <Col><T font="plakat" text={f.begriff} w={850} max={560} min={90} lines={f.begriff.trim().includes(" ") ? 2 : 1} lh={1.15} /><T font="plakat" text={f.satz} max={86} lines={2} lh={1.2} style={{ marginTop: 10 }} /></Col>,
};
const bedeutung: Drawing = {
  bg: RED, ink: "#ffffff",
  draw: ({ f }) => (
    <Col>
      <T font="text" text={f.oben} max={48} style={{ opacity: 0.8 }} /><T font="plakat" text={f.eigentlich} max={92} lines={2} lh={1.15} style={{ marginTop: 8 }} />
      <Box style={{ width: 300, height: 12, background: TEAL, margin: "50px 0" }} />
      <T font="text" text={f.unten} max={48} style={{ opacity: 0.8 }} /><T font="plakat" text={f.bei_uns} max={128} lines={3} lh={1.13} style={{ marginTop: 8, color: TEAL }} />
      <T font="text" text={f.satz} max={46} lines={3} lh={1.35} style={{ marginTop: 44 }} />
    </Col>
  ),
};
const aufmacher: Drawing = {
  bg: NIGHT, ink: "#ffffff", back: slant(TEAL, 0.68, 0.62, -6),
  draw: ({ f, h, P }) => <Col style={{ height: h, justifyContent: "space-between" }}><T font="plakat" text={f.gross} max={P ? 640 : 600} min={200} lh={1.12} style={{ color: TEAL }} /><T font="plakat" text={f.satz} max={104} lines={3} lh={1.14} style={{ color: NIGHT, marginBottom: 20 }} /></Col>,
};
const spiele: Drawing = {
  bg: NIGHT, ink: "#ffffff",
  draw: ({ rows, h }) => {
    const rh = (h - (rows.length - 1) * 40) / Math.max(1, rows.length), ih = Math.min(rh - 250, 560);
    return (
      <Col style={{ gap: 40 }}>
        {rows.map((r, i) => (
          <Col key={i} style={{ width: W }}>
            {r.image ? <Pic src={r.image} w={W} h={ih} style={{ borderRadius: 18 }} /> : <Box style={{ width: W, height: ih, background: "#1b1e2b", borderRadius: 18, alignItems: "center", justifyContent: "center", color: "#8a90a8" }}><T font="text" text="Hier fehlt noch das Spielbild" w={700} max={38} center /></Box>}
            <T font="plakat" text={r.titel} max={96} min={44} lh={1.2} style={{ color: i ? "#ffffff" : TEAL, marginTop: 14 }} />
            <T font="text" text={r.wo} max={40} lh={1.4} /><T font="text" text={r.fuer} max={40} lh={1.4} />
          </Col>
        ))}
      </Col>
    );
  },
};

// ── Fotoalbum ─────────────────────────────────────────────────────────────────────────────────────────────
const BOXES = ["#5b2a86", "#ef4e4e", TEAL, "#e08a4f", "#123f5c", "#8b2020"], TILT = [-3, 4, -2, 3, -1, 1], WIDTHS = [620, 560, 690, 570, 650, 700];
const stapel: Drawing = {
  bg: CORK, ink: INK,
  draw: ({ f, rows, h }) => (
    <Col style={{ width: W, height: h, justifyContent: "space-between" }}>
      <T font="fotoalbum" text={f.frage} max={118} lines={3} lh={1.02} style={{ marginTop: 20 }} />
      <Col style={{ width: W, alignItems: "center" }}>
        {rows.map((r, i) => <Box key={i} style={{ width: WIDTHS[i], height: 96, marginBottom: 4, marginLeft: i % 2 ? 36 : 0, background: BOXES[i], color: BOXES[i] === TEAL ? NIGHT : "#ffffff", borderRadius: 8, borderLeft: "26px solid rgba(0,0,0,0.22)", transform: `rotate(${TILT[i]}deg)`, boxShadow: "0 8px 14px rgba(0,0,0,0.27)", alignItems: "center", justifyContent: "center" }}><T font="fotoalbum" text={r.text} w={WIDTHS[i] - 80} max={48} center /></Box>)}
        <Box style={{ width: 840, height: 24, background: "#7c5432", borderRadius: 12, marginTop: 6 }} />
      </Col>
    </Col>
  ),
};
const beichte: Drawing = {
  bg: CORK, ink: INK,
  draw: ({ f, rows, h }) => {
    const ph = Math.min(h - 40, 260 + rows.length * 165);
    return (
      <Col style={{ position: "relative", width: 880, height: ph, margin: "0 36px", background: "#fffdf6", transform: "rotate(-2deg)", boxShadow: "0 16px 40px rgba(58,32,10,0.35)", padding: "60px 60px 0", gap: 30 }}>
        <At x={335} y={-28} w={210} h={58} style={{ background: "rgba(247,228,140,0.9)" }} />
        <T font="fotoalbum" text={f.titel} w={760} max={100} />
        {rows.map((r, i) => (
          <Box key={i} style={{ alignItems: "center", gap: 30, height: 130 }}>
            <svg width={72} height={72} viewBox="0 0 72 72" style={{ flexShrink: 0 }}><rect x={9} y={13} width={50} height={50} rx={8} fill="none" stroke={INK} strokeWidth={6} />{i < rows.length - 1 ? <path d="M18 38L32 52L64 10" fill="none" stroke="#ef4e4e" strokeWidth={9} strokeLinecap="round" /> : null}</svg>
            <T font="fotoalbum" text={r.text} w={650} max={70} lines={2} lh={1} />
          </Box>
        ))}
      </Col>
    );
  },
};

// ── Sammelkarte ───────────────────────────────────────────────────────────────────────────────────────────
const RIMS = [GOLD, TEAL, "#c8d3dc", "#e08a4f"], CARD = "#fff7e0", CINK = "#1a1a22";
const framed = (c: Ctx, w: number, h: number) => (
  <Box style={{ width: w, height: h, margin: "0 26px", background: GOLD, borderRadius: 56, padding: 30, transform: "rotate(-2deg)", boxShadow: "0 24px 50px rgba(0,0,0,0.4)" }}>
    {c.s.image ? <Pic src={c.s.image} w={w - 60} h={h - 60} style={{ borderRadius: 30 }} /> : <Box style={{ width: w - 60, height: h - 60, borderRadius: 30, background: CARD, alignItems: "center", justifyContent: "center" }}><Pic src={c.logo} w={320} h={320} style={{ borderRadius: 160 }} /></Box>}
  </Box>
);
const event: Drawing = {
  bg: "#123f5c", ink: "#ffffff",
  draw: c => <Col style={{ gap: 44, marginTop: 24 }}>{framed(c, 900, c.h - 400)}<Col><T font="sammelkarte" text={c.f.titel} max={c.f.titel.length > 18 ? 112 : 146} min={64} lines={c.f.titel.length > 18 ? 2 : 1} lh={0.95} /><T font="sammelkarte" text={c.f.satz} max={60} lines={2} style={{ color: GOLD, marginTop: 18 }} /></Col></Col>,
};
const foto: Drawing = { ...event, draw: c => <Col style={{ gap: 48 }}>{framed(c, 900, c.h - 220)}<T font="sammelkarte" text={c.f.satz} max={76} lines={2} center /></Col> };
const zahlen: Drawing = {
  bg: "#123f5c", ink: "#ffffff",
  draw: ({ rows, h }) => {
    const n = rows.length, wide = n === 3, gap = 34, lines = Math.ceil(n / 2), ch = Math.min(500, (h - gap * (lines - 1)) / lines);
    return (
      <Box style={{ width: W, flexWrap: "wrap", gap }}>
        {rows.map((r, i) => {
          const w = (wide && i === 0) || n === 1 ? W : (W - gap) / 2;
          return (
            <Box key={i} style={{ width: w, height: ch, background: RIMS[i], borderRadius: 50, padding: 26, transform: `rotate(${w === W ? -1 : [-2, 2, 1.5, -2][i]}deg)`, boxShadow: "0 20px 40px rgba(0,0,0,0.32)" }}>
              <Col style={{ flex: 1, background: CARD, color: CINK, borderRadius: 28, alignItems: "center", justifyContent: "center" }}><T font="sammelkarte" text={r.wert} w={w - 90} max={220} center lh={0.95} /><T font="sammelkarte" text={r.text} w={w - 90} max={56} lines={2} center lh={1} /></Col>
            </Box>
          );
        })}
      </Box>
    );
  },
};

// ── Eintrittskarte ────────────────────────────────────────────────────────────────────────────────────────
const PINKBG = "#f6b8c4";
const ticket: Drawing = {
  bg: PINKBG, ink: RED,
  draw: ({ f, s, h, logo }) => {
    const w = 920, ih = Math.round((h - 20) * 0.42), th = h - 20;
    return (
      <Col style={{ position: "relative", width: w, height: th, margin: "0 16px", background: CREAM, color: RED, borderRadius: 44, overflow: "hidden", transform: "rotate(-1.5deg)" }}>
        {s.image ? <Pic src={s.image} w={w} h={ih} /> : <Box style={{ width: w, height: ih, alignItems: "center", justifyContent: "center" }}><Pic src={logo} w={260} h={260} style={{ borderRadius: 130 }} /></Box>}
        <Col style={{ height: th - ih, borderTop: `10px dashed ${RED}`, padding: "0 56px", justifyContent: "center", gap: 26 }}>
          <T font="eintrittskarte" text={f.titel} w={808} max={104} lines={2} lh={1.05} /><T font="eintrittskarte" text={f.termin} w={808} max={60} /><Para text={f.text} w={808} h={200} max={43} />
        </Col>
        <At x={-44} y={ih - 39} w={88} h={88} style={{ background: PINKBG, borderRadius: 44 }} /><At x={w - 44} y={ih - 39} w={88} h={88} style={{ background: PINKBG, borderRadius: 44 }} />
      </Col>
    );
  },
};
const schritte: Drawing = {
  bg: RED, ink: CREAM,
  draw: ({ rows, h }) => {
    const rh = Math.min(330, (h - 40 * (rows.length - 1)) / Math.max(1, rows.length));
    return (
      <Col style={{ gap: 40 }}>
        {rows.map((r, i) => (
          <Box key={i} style={{ width: W, height: rh, background: CREAM, color: RED, borderRadius: 36, transform: `rotate(${i % 2 ? 1 : -1}deg)` }}>
            <Box style={{ width: 210, height: rh, borderRight: `9px dashed ${RED}`, alignItems: "center", justifyContent: "center", fontFamily: family("eintrittskarte"), fontSize: 140, lineHeight: 1 }}>{String(i + 1)}</Box>
            <Col style={{ justifyContent: "center", paddingLeft: 46, gap: 16 }}><T font="eintrittskarte" text={r.titel} w={660} max={60} lines={2} min={34} /><T font="text" text={r.text} w={660} max={44} lines={2} lh={1.2} /></Col>
          </Box>
        ))}
      </Col>
    );
  },
};

// ── Schild an der Haustür ─────────────────────────────────────────────────────────────────────────────────
const DOOR = "#2f4a3e";
const door = { bg: DOOR, ink: CREAM, back: (c: Ctx) => <>{[180, 360, 540, 720, 900].map(x => <At key={x} x={x - 4} y={0} w={8} h={c.H} style={{ background: "rgba(0,0,0,0.22)" }} />)}</> };
const regel: Drawing = {
  ...door,
  draw: ({ f }) => {
    const sh = 950, screw = (x: number, y: number) => <At x={x} y={y} w={34} h={34} style={{ borderRadius: 17, background: "#b9ad94", alignItems: "center", justifyContent: "center" }}><Box style={{ width: 24, height: 5, background: "#6d6350", transform: "rotate(-35deg)" }} /></At>;
    return (
      <Col style={{ position: "relative", width: 900, height: sh, margin: "0 26px", background: CREAM, color: INK, borderRadius: 40, padding: 26, boxShadow: "0 22px 44px rgba(0,0,0,0.4)" }}>
        <Col style={{ width: 848, height: sh - 52, border: `8px solid ${RED}`, borderRadius: 26, alignItems: "center", justifyContent: "center" }}>
          <T font="eintrittskarte" text="Hausordnung" w={640} max={54} center />
          <T font="eintrittskarte" text={`§ ${f.nummer}`} w={700} max={170} center lh={1.15} style={{ color: RED }} />
          <T font="plakat" text={f.regel} w={730} max={90} lines={4} center lh={1.16} style={{ marginTop: 10 }} />
          <T font="text" text={f.zusatz} w={700} max={42} lines={2} center lh={1.3} style={{ marginTop: 30 }} />
        </Col>
        {screw(52, 52)}{screw(814, 52)}{screw(52, sh - 86)}{screw(814, sh - 86)}
      </Col>
    );
  },
};

// ── Schlussbild: in jeder Serie gleich aufgebaut, Farben und Schrift der Serie ────────────────────────────────
const END: Record<SeriesId, { bg: string; ink: string; font: FontId; back?: Drawing["back"] }> = {
  kennst: { bg: CHAT, ink: "#14161f", font: "text" }, weisst: { bg: DESK.bg, ink: "#ffffff", font: "text" }, klein: { bg: YEL, ink: BLK, font: "comic" },
  entscheide: { bg: SPACE, ink: YEL, font: "arcade", back: stars }, reicht: { bg: board.bg, ink: CHALK, font: "fotoalbum", back: board.back }, erklaert: { bg: TEAL, ink: NIGHT, font: "plakat" },
  stapel: { bg: CORK, ink: INK, font: "fotoalbum" }, sowars: { bg: "#123f5c", ink: "#ffffff", font: "sammelkarte" }, gratis: { bg: NIGHT, ink: TEAL, font: "plakat" }, komm: { bg: PINKBG, ink: RED, font: "eintrittskarte" }, haus: { bg: DOOR, ink: CREAM, font: "eintrittskarte", back: door.back },
};
const outro = (series: SeriesId, link: string): Drawing => ({
  ...END[series],
  draw: ({ f, logo }) => (
    <Col style={{ width: W, alignItems: "center" }}>
      <svg width={300} height={140} viewBox="0 0 150 70"><g fill="none" stroke={END[series].ink} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round"><path d="M62 66L40 38L14 32M40 38L44 8M24 34L16 10" /><path d="M88 66L110 38L136 32M110 38L106 8M126 34L134 10" /></g></svg>
      <Pic src={logo} w={420} h={420} style={{ borderRadius: 210, background: "#ffffff", marginTop: -14 }} />
      <T font={END[series].font} text={f.satz} max={END[series].font === "text" ? 100 : 136} lines={2} center lh={1.15} style={{ marginTop: 44 }} />
      <Box style={{ background: NIGHT, color: "#ffffff", borderRadius: 50, height: 100, padding: "0 56px", alignItems: "center", fontFamily: TEXT, fontSize: 42, marginTop: 50 }}>{link}</Box>
    </Col>
  ),
});

const DRAWINGS: Record<string, Drawing> = {
  "kennst:chat": chat, "weisst:fehler": fehler, "weisst:frage": frage, "klein:moment": moment, "klein:erklaerung": erklaerung, "entscheide:wahl": wahl, "entscheide:ergebnis": ergebnis,
  "reicht:karte": karte, "reicht:gericht": gericht, "erklaert:begriff": begriff, "erklaert:bedeutung": bedeutung, "stapel:stapel": stapel, "stapel:beichte": beichte,
  "sowars:event": event, "sowars:foto": foto, "sowars:zahlen": zahlen, "gratis:aufmacher": aufmacher, "gratis:spiele": spiele, "komm:karte": ticket, "komm:schritte": schritte, "haus:regel": regel,
};
/** Alle gezeichneten Aufbauten (für den Test: jeder Aufbau aus series.ts braucht eine Zeichnung) */
export const DRAWN = Object.keys(DRAWINGS);

/** Farbe des Kontonamens dort, wo er auf einer schrägen Fläche steht */
const FOOT_INK: Record<string, string> = { "erklaert:begriff": "#ffffff", "gratis:aufmacher": NIGHT };

export default function SeriesCanvas({ series, slide, format, logo, episode, position, handle, link }: {
  series: SeriesId; slide: ContentSlide; format: ContentFormat; logo: string; episode: number | null;
  position: { index: number; total: number }; handle: string; link: string;
}) {
  const { width, height: H } = CONTENT_SIZES[format];
  const P = format === "portrait", id = `${series}:${slide.layout}`;
  const d = slide.layout === "schluss" ? outro(series, link) : DRAWINGS[id];
  const top = P ? 390 : 190, h = P ? 1170 : 1040;
  const c: Ctx = { s: slide, f: slide.f, rows: slide.rows ?? [], h, P, H, logo };
  const desk = d.bg === DESK.bg && slide.layout !== "schluss";
  const right = position.total < 2 ? "" : position.index === 0 && !P ? "Wischen →" : P ? "" : `${position.index + 1} / ${position.total}`;
  // Schlussbild und kurze Inhalte sitzen mittig, damit unten keine Lücke bleibt
  return (
    <div style={{ width, height: H, position: "relative", display: "flex", overflow: "hidden", background: d.bg, color: d.ink, fontFamily: TEXT }}>
      {d.back?.(c)}
      {desk && taskbar(c, handle)}
      <Col style={{ position: "absolute", left: 64, top, width: W, height: h, justifyContent: "center" }}>{d.draw(c)}</Col>
      <Box style={{ position: "absolute", left: 64, top: P ? 262 : 62, height: 92, background: NIGHT, borderRadius: 46, boxShadow: "0 0 0 5px #ffffff", alignItems: "center", gap: 20, padding: "0 34px 0 8px", fontSize: 40, color: "#ffffff" }}>
        <Pic src={logo} w={76} h={76} style={{ borderRadius: 38, background: "#ffffff" }} />
        <Box style={{ whiteSpace: "nowrap", textShadow: "1px 0 0 #ffffff" }}>{seriesById(series)!.name}</Box>
        {episode !== null && <Box style={{ fontFamily: family("plakat"), color: TEAL }}>{`#${episode}`}</Box>}
      </Box>
      {!desk && (
        <Box style={{ position: "absolute", left: 64, top: P ? 1590 : 1258, width: W, justifyContent: "space-between", fontSize: 34, color: FOOT_INK[id] ?? d.ink }}>
          <Box>{handle}</Box><Box>{right}</Box>
        </Box>
      )}
    </div>
  );
}

/** Schriftdateien einer Serie für Satori */
export const seriesFonts = (series: SeriesId) => [...new Set<FontId>([END[series].font, "plakat", "text"])].map(f => (f === "text" ? LOOK_TEXT_FONT : LOOK_FONTS[f]));
