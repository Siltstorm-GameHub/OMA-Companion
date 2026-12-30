import { At, Box, Burst, Col, LogoDisc, Panel, Pic } from "@/components/stories/parts";
import { countLines } from "@/lib/stories/fit-text";
import { LOOK_FONTS, LOOK_TEXT_FONT } from "@/lib/stories/looks";
import type { SeriesId } from "@/lib/content/series";
import { cleanLook, NATIVE_STYLE, nativeLook, paletteOf, type Palette, type StyleId } from "@/lib/content/styles";
import { seriesById, type ContentSlide, type SlideText } from "@/lib/content/types";
import { bevel, BLK, bold, CONTENT_SIZES, EM, family, glow, honeycomb, NIGHT, Para, Pixels, sizeOf, slant, stars, T, TEXT, W, Win, WinButton, type ContentFormat, type Ctx, type Drawing, type FontId } from "./kit";
import { plainOf } from "./plain";
import { RetroScene } from "./RetroScenes";
import { styleDrawing } from "./StyleDrawings";

/**
 * Eine Folie der Social-Media-Redaktion, 1080 × 1350 (Beitrag) oder 1080 × 1920 (Story, Reel). Läuft in der App (DOM)
 * und als Bild (Satori): nur Inline-Styles und Flexbox, jedes Element mit mehreren Kindern ist display:flex.
 *
 * Aufbau: Etikett oben links (in jeder Serie gleich), Inhalt in einer Fläche von 952 × h, darunter der Kontoname. Im
 * Hochformat bleibt oben und unten Platz frei, weil Instagram und TikTok dort eigene Knöpfe darüberlegen.
 */

// ── Gruppenchat ───────────────────────────────────────────────────────────────────────────────────────────
const chat: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ f, rows: all, h, p }) => {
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
        {f.titel && <Box style={{ width: W, justifyContent: "center" }}><Box style={{ background: p.hi, borderRadius: 33, height: 66, alignItems: "center", padding: "0 40px", fontFamily: TEXT, fontSize: 33 }}>{f.titel}</Box></Box>}
        {rows.map((r, i) => {
          // Wer zuerst schreibt, steht links, alle anderen rechts
          const right = r.name.trim() !== (rows[0].name ?? "").trim();
          return (
            <Box key={i} style={{ width: W, justifyContent: right ? "flex-end" : "flex-start" }}>
              <Col style={{ position: "relative", width: 766, height: height(r, size, m), background: right ? p.a : p.paper, color: right ? p.aInk : p.pInk, padding: `${m.pad}px 44px`, boxShadow: "0 5px 0 rgba(0,0,0,0.1)", borderRadius: right ? "44px 44px 8px 44px" : "44px 44px 44px 8px" }}>
                <Box style={{ width: 678, justifyContent: "space-between", fontFamily: TEXT, fontSize: m.name, lineHeight: 1.2 }}><Box style={{ color: right ? p.bInk : p.b }}>{r.name}</Box><Box style={{ opacity: 0.65 }}>{r.zeit}</Box></Box>
                <Box style={{ width: 678, fontFamily: TEXT, fontSize: size, lineHeight: 1.16, marginTop: 8 }}>{r.text}</Box>
              </Col>
            </Box>
          );
        })}
        {f.tippt && (
          <Box style={{ alignItems: "center", gap: 34 }}>
            <Box style={{ background: p.paper, width: 220, height: 124, borderRadius: "44px 44px 44px 8px", alignItems: "center", justifyContent: "center", gap: 18 }}>
              {[1, 0.6, 0.3].map(o => <Box key={o} style={{ width: 28, height: 28, borderRadius: 14, background: p.b, opacity: o }} />)}
            </Box>
            <Box style={{ fontFamily: TEXT, fontSize: 37, opacity: 0.75 }}>{`${f.tippt} schreibt …`}</Box>
          </Box>
        )}
      </Col>
    );
  },
};

// ── Alter Rechner ─────────────────────────────────────────────────────────────────────────────────────────
const taskbar = (c: Ctx, handle: string) => {
  const y = c.P ? 1690 : 1254;
  return (
    <Box style={{ position: "absolute", left: 0, top: y, width: 1080, height: 96, background: c.p.paper, borderTop: "6px solid #ffffff", alignItems: "center", justifyContent: "space-between", padding: "0 18px", color: c.p.pInk, fontFamily: TEXT, fontSize: 38 }}>
      <Box style={{ width: 190, height: 70, alignItems: "center", justifyContent: "center", ...bevel(5), ...bold() }}>Los</Box>
      <Box style={{ fontSize: 34 }}>{handle}</Box>
      <Box style={{ width: 190, height: 70, alignItems: "center", justifyContent: "center", ...bevel(5, true) }}>{c.f.uhr || "20:00"}</Box>
    </Box>
  );
};
const DESK = { bg: "bg", ink: "ink" } as const;
const fehler: Drawing = {
  ...DESK,
  draw: ({ f, s, h, p }) => {
    const y2 = h - 530, h1 = Math.min(690, y2 + 130);
    return (
      <Box style={{ position: "relative", width: W, height: h }}>
        <Win p={p} x={0} y={0} w={860} h={h1} title={f.datei}>
          <Box style={{ margin: 12, width: 824, height: h1 - 104, overflow: "hidden", ...bevel(5, true) }}>
            {s.image ? <Pic src={s.image} w={814} h={h1 - 114} /> : <RetroScene scene={f.motiv} w={814} h={h1 - 114} />}
          </Box>
        </Win>
        <Win p={p} x={66} y={y2} w={886} h={530} title="Achtung">
          <Box style={{ padding: "36px 40px 0", gap: 36 }}>
            <svg width={150} height={150} viewBox="0 0 100 100" style={{ flexShrink: 0 }}><path d="M50 6L96 90H4Z" fill={p.hi} stroke={BLK} strokeWidth={6} strokeLinejoin="round" /><path d="M50 34V62M50 72V80" stroke={BLK} strokeWidth={10} /></svg>
            <Col style={{ gap: 18 }}><T font="text" text={f.titel} w={600} max={50} lines={2} style={bold()} /><T font="text" text={f.text} w={600} max={40} lines={3} lh={1.2} /></Col>
          </Box>
          <Box style={{ position: "absolute", left: 0, bottom: 34, width: 874, justifyContent: "center", gap: 36 }}>
            {f.ja && <WinButton p={p} text={f.ja} w={300} />}{f.nein && <WinButton p={p} text={f.nein} w={330} />}
          </Box>
        </Win>
      </Box>
    );
  },
};
const frage: Drawing = {
  ...DESK,
  draw: ({ f, h, p }) => (
    <Box style={{ position: "relative", width: W, height: h }}>
      <Win p={p} x={0} y={0} w={W} h={470} title={f.fenster}>
        <Col style={{ padding: "30px 40px", gap: 20 }}>
          <T font="text" text={f.titel} w={850} max={56} style={bold()} />
          <Box style={{ width: 860, height: 92, background: "#ffffff", padding: 8, gap: 8, ...bevel(5, true) }}>{Array.from({ length: 7 }, (_, i) => <Box key={i} style={{ width: 52, height: 66, background: p.a }} />)}</Box>
          <T font="text" text={f.zeile1} w={850} max={46} /><T font="text" text={f.zeile2} w={850} max={46} />
        </Col>
      </Win>
      <Win p={p} x={66} y={h - 530} w={886} h={530} title="Erinnerung">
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
  bg: "bg", ink: "ink",
  draw: ({ f, s, h, logo, p }) => {
    const ph = h - 330;
    return (
      <Box style={{ position: "relative", width: W, height: h }}>
        <Panel w={W} h={ph} fill={p.a}>
          {s.image ? <Pic src={s.image} w={W - 20} h={ph - 20} style={{ position: "absolute", left: 0, top: 0 }} />
            : <Box style={{ position: "relative", width: 700, height: 560, marginTop: -90, alignItems: "center", justifyContent: "center" }}><Burst w={700} h={560} fill="#ffffff" stroke={BLK} /><Pic src={logo} w={270} h={270} style={{ position: "relative" }} /></Box>}
        </Panel>
        {f.knall && <At x={392} y={ph - 195} w={560} h={380} style={{ alignItems: "center", justifyContent: "center" }}>
          <Burst w={560} h={380} fill={p.hi} stroke={BLK} points={14} /><T font="comic" text={f.knall} w={360} max={94} lines={2} center style={{ position: "relative" }} />
        </At>}
        {f.kasten && <At x={0} y={ph + 34} w={376} h={120} style={{ border: `10px solid ${BLK}`, background: "#ffffff", alignItems: "center", justifyContent: "center" }}><T font="comic" text={f.kasten} w={320} max={58} lines={2} center /></At>}
        <At x={0} y={ph + 206} w={W}><T font="comic" text={f.satz} max={82} /></At>
      </Box>
    );
  },
};
const erklaerung: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ f, h, p }) => {
    const a = Math.round(h * 0.46), b = h - a - 28;
    return (
      <Col style={{ gap: 28 }}>
        <Panel w={W} h={a} fill={p.b}><T font="comic" text={f.titel} w={840} max={175} lines={2} center style={{ color: p.bInk, textShadow: `7px 7px 0 ${BLK}` }} /></Panel>
        <Box style={{ width: W, height: b, border: `10px solid ${BLK}`, background: p.paper, alignItems: "center", padding: "0 54px" }}><Para text={f.text} w={820} h={b - 80} max={56} /></Box>
      </Col>
    );
  },
};
// ── Arcade ────────────────────────────────────────────────────────────────────────────────────────────────
const wahl: Drawing = {
  bg: "bg", ink: "ink", back: stars,
  draw: ({ f, h, p }) => {
    const bh = Math.round((h - 150) / 2);
    const side = (text: string, sym: string, color: string) => (
      <Col style={{ width: W, height: bh, border: `14px solid ${color}`, alignItems: "center", justifyContent: "center", gap: 44 }}><Pixels id={sym} h={Math.round(bh * 0.42)} color={color} /><T font="arcade" text={text} w={860} max={58} min={30} center /></Col>
    );
    return <Col>{side(f.a, f.symbolA, p.a)}<Box style={{ height: 150, alignItems: "center", justifyContent: "center" }}><T font="arcade" text="VS" w={300} max={82} center style={{ color: p.hi }} /></Box>{side(f.b, f.symbolB, p.b)}</Col>;
  },
};
/** Prozent für die erste Antwort, begrenzt auf 0–100 */
export const percent = (raw: string) => Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
const ergebnis: Drawing = {
  bg: "bg", ink: "ink", back: stars,
  draw: ({ f, p }) => {
    const share = percent(f.prozent);
    const bar = (name: string, v: number, color: string) => (
      <Col style={{ gap: 26 }}>
        <T font="arcade" text={name} max={46} min={28} />
        <Box style={{ width: W, justifyContent: "space-between", alignItems: "center" }}>
          <Box style={{ gap: 8 }}>{Array.from({ length: 14 }, (_, k) => <Box key={k} style={{ width: 40, height: 110, background: k < Math.round((v / 100) * 14) ? color : p.paper }} />)}</Box>
          <T font="arcade" text={`${v}%`} w={256} max={60} right style={{ color }} />
        </Box>
      </Col>
    );
    return <Col style={{ gap: 90 }}><T font="arcade" text={f.titel} max={66} lines={2} lh={1.4} style={{ color: p.hi }} />{bar(f.a, share, p.a)}{bar(f.b, 100 - share, p.b)}<T font="arcade" text={f.satz} max={38} lines={3} lh={1.6} /></Col>;
  },
};

// ── Tageskarte ────────────────────────────────────────────────────────────────────────────────────────────
const board = { bg: "bg" as const, ink: "ink" as const, back: (c: Ctx) => <At x={30} y={30} w={1020} h={c.H - 60} style={{ background: c.p.paper, borderRadius: 8, boxShadow: "inset 0 0 90px rgba(0,0,0,0.5)" }} /> };
const karte: Drawing = {
  ...board,
  draw: ({ f, rows, h, p }) => {
    const rh = Math.min(290, (h - 250) / rows.length);
    return (
      <Col style={{ width: W, height: h }}>
        <T font="fotoalbum" text={f.titel} max={170} center lh={1} />
        <Box style={{ width: W, height: 70, justifyContent: "center", alignItems: "center" }}><svg width={400} height={26} viewBox="0 0 400 26"><path d="M6 14Q100 0 200 14T394 12" fill="none" stroke={p.hi} strokeWidth={7} strokeLinecap="round" /></svg></Box>
        {rows.map((r, i) => {
          const zeit = sizeOf("fotoalbum", r.zeit, 230, 70, 1);
          return (
            <Col key={i} style={{ height: rh, justifyContent: "center", padding: "0 20px" }}>
              <T font="fotoalbum" text={r.art} w={900} max={46} style={{ color: p.hi }} />
              <Box style={{ width: 912, alignItems: "flex-end", gap: 16, marginTop: 4 }}>
                <Box style={{ fontFamily: family("fotoalbum"), fontSize: sizeOf("fotoalbum", r.spiel, 640, 70, 1, 34), lineHeight: 1.1, whiteSpace: "nowrap" }}>{r.spiel}</Box>
                <Box style={{ flex: 1, borderBottom: `6px dashed ${p.pInk}`, opacity: 0.55, marginBottom: 16 }} />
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
  draw: ({ s, f, rows, h, p }) => {
    const ih = h - 250 - rows.length * 84 - 110;
    return (
      <Col style={{ width: W, height: h, padding: "0 20px" }}>
        <T font="fotoalbum" text={f.art} w={912} max={46} style={{ color: p.hi }} />
        <T font="fotoalbum" text={f.spiel} w={912} max={104} min={50} />
        <Box style={{ width: 912, height: ih, background: "#fffdf6", padding: 16, transform: "rotate(-1deg)", margin: "30px 0 44px" }}>
          {s.image ? <Pic src={s.image} w={880} h={ih - 32} /> : <Box style={{ width: 880, height: ih - 32, background: "#d9d3c4", color: "#2e2018", alignItems: "center", justifyContent: "center" }}><T font="fotoalbum" text="Hier fehlt noch ein Bild" w={600} max={52} center /></Box>}
        </Box>
        {rows.map((r, i) => <Box key={i} style={{ width: 912, height: 84, justifyContent: "space-between", alignItems: "center" }}><T font="fotoalbum" text={r.name} w={380} max={60} style={{ opacity: 0.75 }} /><T font="fotoalbum" text={r.wert} w={520} max={60} right /></Box>)}
        <T font="fotoalbum" text={f.hinweis} w={912} max={46} lines={2} style={{ color: p.hi, marginTop: 24 }} />
      </Col>
    );
  },
};

// ── Plakat ────────────────────────────────────────────────────────────────────────────────────────────────
const begriff: Drawing = {
  bg: "a", ink: "aInk", foot: "bInk", back: slant("b", 0.87, 0.8, -7),
  draw: ({ f }) => <Col><T font="plakat" text={f.begriff} w={850} max={560} min={90} lines={f.begriff.trim().includes(" ") ? 2 : 1} lh={1.15} /><T font="plakat" text={f.satz} max={86} lines={2} lh={1.2} style={{ marginTop: 10 }} /></Col>,
};
const bedeutung: Drawing = {
  bg: "b", ink: "bInk",
  draw: ({ f, p }) => (
    <Col>
      <T font="text" text={f.oben} max={48} style={{ opacity: 0.8 }} /><T font="plakat" text={f.eigentlich} max={92} lines={2} lh={1.15} style={{ marginTop: 8 }} />
      <Box style={{ width: 300, height: 12, background: p.a, margin: "50px 0" }} />
      <T font="text" text={f.unten} max={48} style={{ opacity: 0.8 }} /><T font="plakat" text={f.bei_uns} max={128} lines={3} lh={1.13} style={{ marginTop: 8, color: p.a }} />
      <T font="text" text={f.satz} max={46} lines={3} lh={1.35} style={{ marginTop: 44 }} />
    </Col>
  ),
};
const aufmacher: Drawing = {
  bg: "bg", ink: "ink", foot: "aInk", back: slant("a", 0.68, 0.62, -6),
  draw: ({ f, h, P, p }) => <Col style={{ height: h, justifyContent: "space-between" }}><T font="plakat" text={f.gross} max={P ? 640 : 600} min={200} lh={1.12} style={{ color: p.a }} /><T font="plakat" text={f.satz} max={104} lines={3} lh={1.14} style={{ color: p.aInk, marginBottom: 20 }} /></Col>,
};
const spiele: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ rows, h, p }) => {
    const rh = (h - (rows.length - 1) * 40) / Math.max(1, rows.length), ih = Math.min(rh - 250, 560);
    return (
      <Col style={{ gap: 40 }}>
        {rows.map((r, i) => (
          <Col key={i} style={{ width: W }}>
            {r.image ? <Pic src={r.image} w={W} h={ih} style={{ borderRadius: 18 }} /> : <Box style={{ width: W, height: ih, background: p.paper, borderRadius: 18, alignItems: "center", justifyContent: "center", color: p.pInk }}><T font="text" text="Hier fehlt noch das Spielbild" w={700} max={38} center /></Box>}
            <T font="plakat" text={r.titel} max={96} min={44} lh={1.2} style={{ color: i ? p.ink : p.a, marginTop: 14 }} />
            <T font="text" text={r.wo} max={40} lh={1.4} /><T font="text" text={r.fuer} max={40} lh={1.4} />
          </Col>
        ))}
      </Col>
    );
  },
};

// ── Fotoalbum ─────────────────────────────────────────────────────────────────────────────────────────────
const BOXES = ["#5b2a86", "#ef4e4e", "#2dd4bf", "#e08a4f", "#123f5c", "#8b2020"], TILT = [-3, 4, -2, 3, -1, 1], WIDTHS = [620, 560, 690, 570, 650, 700];
const stapel: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ f, rows, h }) => (
    <Col style={{ width: W, height: h, justifyContent: "space-between" }}>
      <T font="fotoalbum" text={f.frage} max={118} lines={3} lh={1.02} style={{ marginTop: 20 }} />
      <Col style={{ width: W, alignItems: "center" }}>
        {rows.map((r, i) => <Box key={i} style={{ width: WIDTHS[i], height: 96, marginBottom: 4, marginLeft: i % 2 ? 36 : 0, background: BOXES[i], color: BOXES[i] === "#2dd4bf" ? NIGHT : "#ffffff", borderRadius: 8, borderLeft: "26px solid rgba(0,0,0,0.22)", transform: `rotate(${TILT[i]}deg)`, boxShadow: "0 8px 14px rgba(0,0,0,0.27)", alignItems: "center", justifyContent: "center" }}><T font="fotoalbum" text={r.text} w={WIDTHS[i] - 80} max={48} center /></Box>)}
        <Box style={{ width: 840, height: 24, background: "#7c5432", borderRadius: 12, marginTop: 6 }} />
      </Col>
    </Col>
  ),
};
const beichte: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ f, rows, h, p }) => {
    const ph = Math.min(h - 40, 260 + rows.length * 165);
    return (
      <Col style={{ position: "relative", width: 880, height: ph, margin: "0 36px", background: p.paper, color: p.pInk, transform: "rotate(-2deg)", boxShadow: "0 16px 40px rgba(58,32,10,0.35)", padding: "60px 60px 0", gap: 30 }}>
        <At x={335} y={-28} w={210} h={58} style={{ background: p.hi, opacity: 0.9 }} />
        <T font="fotoalbum" text={f.titel} w={760} max={100} />
        {rows.map((r, i) => (
          <Box key={i} style={{ alignItems: "center", gap: 30, height: 130 }}>
            <svg width={72} height={72} viewBox="0 0 72 72" style={{ flexShrink: 0 }}><rect x={9} y={13} width={50} height={50} rx={8} fill="none" stroke={p.pInk} strokeWidth={6} />{i < rows.length - 1 ? <path d="M18 38L32 52L64 10" fill="none" stroke={p.a} strokeWidth={9} strokeLinecap="round" /> : null}</svg>
            <T font="fotoalbum" text={r.text} w={650} max={70} lines={2} lh={1} />
          </Box>
        ))}
      </Col>
    );
  },
};

// ── Sammelkarte ───────────────────────────────────────────────────────────────────────────────────────────
const rims = (p: Palette) => [p.a, p.b, "#c8d3dc", "#e08a4f"];
const framed = (c: Ctx, w: number, h: number) => (
  <Box style={{ width: w, height: h, margin: "0 26px", background: c.p.a, borderRadius: 56, padding: 30, transform: "rotate(-2deg)", boxShadow: "0 24px 50px rgba(0,0,0,0.4)" }}>
    {c.s.image ? <Pic src={c.s.image} w={w - 60} h={h - 60} style={{ borderRadius: 30 }} /> : <Box style={{ width: w - 60, height: h - 60, borderRadius: 30, background: c.p.paper, alignItems: "center", justifyContent: "center" }}><Pic src={c.logo} w={320} h={320} /></Box>}
  </Box>
);
const event: Drawing = {
  bg: "bg", ink: "ink",
  draw: c => <Col style={{ gap: 44, marginTop: 24 }}>{framed(c, 900, c.h - 400)}<Col><T font="sammelkarte" text={c.f.titel} max={c.f.titel.length > 18 ? 112 : 146} min={64} lines={c.f.titel.length > 18 ? 2 : 1} lh={0.95} /><T font="sammelkarte" text={c.f.satz} max={60} lines={2} style={{ color: c.p.hi, marginTop: 18 }} /></Col></Col>,
};
const foto: Drawing = { ...event, draw: c => <Col style={{ gap: 48 }}>{framed(c, 900, c.h - 220)}<T font="sammelkarte" text={c.f.satz} max={76} lines={2} center /></Col> };
const zahlen: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ rows, h, p }) => {
    const n = rows.length, wide = n === 3, gap = 34, lines = Math.ceil(n / 2), ch = Math.min(500, (h - gap * (lines - 1)) / lines);
    return (
      <Box style={{ width: W, flexWrap: "wrap", gap }}>
        {rows.map((r, i) => {
          const w = (wide && i === 0) || n === 1 ? W : (W - gap) / 2;
          return (
            <Box key={i} style={{ width: w, height: ch, background: rims(p)[i], borderRadius: 50, padding: 26, transform: `rotate(${w === W ? -1 : [-2, 2, 1.5, -2][i]}deg)`, boxShadow: "0 20px 40px rgba(0,0,0,0.32)" }}>
              <Col style={{ flex: 1, background: p.paper, color: p.pInk, borderRadius: 28, alignItems: "center", justifyContent: "center" }}><T font="sammelkarte" text={r.wert} w={w - 90} max={220} center lh={0.95} /><T font="sammelkarte" text={r.text} w={w - 90} max={56} lines={2} center lh={1} /></Col>
            </Box>
          );
        })}
      </Box>
    );
  },
};

// ── Eintrittskarte ────────────────────────────────────────────────────────────────────────────────────────
const ticket: Drawing = {
  bg: "bg", ink: "ink",
  draw: ({ f, s, h, logo, p }) => {
    const w = 920, ih = Math.round((h - 20) * 0.42), th = h - 20;
    return (
      <Col style={{ position: "relative", width: w, height: th, margin: "0 16px", background: p.paper, color: p.pInk, borderRadius: 44, overflow: "hidden", transform: "rotate(-1.5deg)" }}>
        {s.image ? <Pic src={s.image} w={w} h={ih} /> : <Box style={{ width: w, height: ih, alignItems: "center", justifyContent: "center" }}><LogoDisc src={logo} size={300} /></Box>}
        <Col style={{ height: th - ih, borderTop: `10px dashed ${p.pInk}`, padding: "0 56px", justifyContent: "center", gap: 26 }}>
          <T font="eintrittskarte" text={f.titel} w={808} max={104} lines={2} lh={1.05} /><T font="eintrittskarte" text={f.termin} w={808} max={60} /><Para text={f.text} w={808} h={200} max={43} />
        </Col>
        <At x={-44} y={ih - 39} w={88} h={88} style={{ background: p.bg, borderRadius: 44 }} /><At x={w - 44} y={ih - 39} w={88} h={88} style={{ background: p.bg, borderRadius: 44 }} />
      </Col>
    );
  },
};
const schritte: Drawing = {
  bg: "b", ink: "bInk",
  draw: ({ rows, h, p }) => {
    const rh = Math.min(330, (h - 40 * (rows.length - 1)) / Math.max(1, rows.length));
    return (
      <Col style={{ gap: 40 }}>
        {rows.map((r, i) => (
          <Box key={i} style={{ width: W, height: rh, background: p.paper, color: p.pInk, borderRadius: 36, transform: `rotate(${i % 2 ? 1 : -1}deg)` }}>
            <Box style={{ width: 210, height: rh, borderRight: `9px dashed ${p.pInk}`, alignItems: "center", justifyContent: "center", fontFamily: family("eintrittskarte"), fontSize: 140, lineHeight: 1 }}>{String(i + 1)}</Box>
            <Col style={{ justifyContent: "center", paddingLeft: 46, gap: 16 }}><T font="eintrittskarte" text={r.titel} w={660} max={60} lines={2} min={34} /><T font="text" text={r.text} w={660} max={44} lines={2} lh={1.2} /></Col>
          </Box>
        ))}
      </Col>
    );
  },
};

// ── Schild an der Haustür ─────────────────────────────────────────────────────────────────────────────────
const door = { bg: "bg" as const, ink: "ink" as const, back: (c: Ctx) => <>{[180, 360, 540, 720, 900].map(x => <At key={x} x={x - 4} y={0} w={8} h={c.H} style={{ background: "rgba(0,0,0,0.22)" }} />)}</> };
const regel: Drawing = {
  ...door,
  draw: ({ f, p }) => {
    const sh = 950, screw = (x: number, y: number) => <At x={x} y={y} w={34} h={34} style={{ borderRadius: 17, background: p.hi, alignItems: "center", justifyContent: "center" }}><Box style={{ width: 24, height: 5, background: "#6d6350", transform: "rotate(-35deg)" }} /></At>;
    return (
      <Col style={{ position: "relative", width: 900, height: sh, margin: "0 26px", background: p.paper, color: p.pInk, borderRadius: 40, padding: 26, boxShadow: "0 22px 44px rgba(0,0,0,0.4)" }}>
        <Col style={{ width: 848, height: sh - 52, border: `8px solid ${p.a}`, borderRadius: 26, alignItems: "center", justifyContent: "center" }}>
          <T font="eintrittskarte" text="Hausordnung" w={640} max={54} center />
          <T font="eintrittskarte" text={`§ ${f.nummer}`} w={700} max={170} center lh={1.15} style={{ color: p.a }} />
          <T font="plakat" text={f.regel} w={730} max={90} lines={4} center lh={1.16} style={{ marginTop: 10 }} />
          <T font="text" text={f.zusatz} w={700} max={42} lines={2} center lh={1.3} style={{ marginTop: 30 }} />
        </Col>
        {screw(52, 52)}{screw(814, 52)}{screw(52, sh - 86)}{screw(814, sh - 86)}
      </Col>
    );
  },
};

// ── Schlussbild: in jeder Serie gleich aufgebaut, Farben und Schrift der Serie ────────────────────────────────
type End = Pick<Drawing, "bg" | "ink" | "back"> & { font: FontId };
const END: Record<StyleId, End> = {
  klassisch: { bg: "bg", ink: "ink", font: "text", back: glow }, original: { bg: "bg", ink: "ink", font: "plakat", back: honeycomb },
  chat: { bg: "bg", ink: "ink", font: "text" }, rechner: { bg: "bg", ink: "ink", font: "text" }, comic: { bg: "hi", ink: "ink", font: "comic" }, arcade: { bg: "bg", ink: "hi", font: "arcade", back: stars },
  tafel: { bg: "bg", ink: "ink", font: "fotoalbum", back: board.back }, plakat: { bg: "a", ink: "aInk", font: "plakat" }, fotoalbum: { bg: "bg", ink: "ink", font: "fotoalbum" }, sammelkarte: { bg: "bg", ink: "ink", font: "sammelkarte" },
  eintrittskarte: { bg: "bg", ink: "ink", font: "eintrittskarte" }, schild: { bg: "bg", ink: "ink", font: "eintrittskarte", back: door.back },
};
const outro = (series: SeriesId, style: StyleId, link: string): Drawing => {
  const end: End = series === "gratis" && style === "plakat" ? { ...END.plakat, bg: "bg", ink: "a" } : END[style];
  return {
    ...end,
    draw: ({ f, logo, p }) => (
      <Col style={{ width: W, alignItems: "center" }}>
        <LogoDisc src={logo} size={500} />
        <T font={end.font} text={f.satz} max={end.font === "text" ? 100 : 136} lines={2} center lh={1.15} style={{ marginTop: 44 }} />
        <Box style={{ ...(style === "klassisch" || style === "original" ? { background: p.b, color: p.bInk } : { background: NIGHT, color: "#ffffff" }), borderRadius: 50, height: 100, padding: "0 56px", alignItems: "center", fontFamily: TEXT, fontSize: 42, marginTop: 50 }}>{link}</Box>
      </Col>
    ),
  };
};

const DRAWINGS: Record<string, Drawing> = {
  "kennst:chat": chat, "weisst:fehler": fehler, "weisst:frage": frage, "klein:moment": moment, "klein:erklaerung": erklaerung, "entscheide:wahl": wahl, "entscheide:ergebnis": ergebnis,
  "reicht:karte": karte, "reicht:gericht": gericht, "erklaert:begriff": begriff, "erklaert:bedeutung": bedeutung, "stapel:stapel": stapel, "stapel:beichte": beichte,
  "sowars:event": event, "sowars:foto": foto, "sowars:zahlen": zahlen, "gratis:aufmacher": aufmacher, "gratis:spiele": spiele, "komm:karte": ticket, "komm:schritte": schritte, "haus:regel": regel,
};
/** Alle gezeichneten Aufbauten (für den Test: jeder Aufbau aus series.ts braucht eine Zeichnung) */
export const DRAWN = Object.keys(DRAWINGS);

export default function SeriesCanvas({ series, slide, format, logo, episode, position, handle, link }: {
  series: SeriesId; slide: ContentSlide; format: ContentFormat; logo: string; episode: number | null;
  position: { index: number; total: number }; handle: string; link: string;
}) {
  const { width, height: H } = CONTENT_SIZES[format];
  // Das @ zeigt, dass es der Name auf den Kanälen ist
  const account = `@${handle.replace(/^@/, "")}`;
  const P = format === "portrait", id = `${series}:${slide.layout}`;
  const l = cleanLook(slide) ?? nativeLook(series), p = paletteOf(l), end = slide.layout === "schluss";
  // In ihrer eigenen Stilrichtung ist jede Folie einzeln gezeichnet, in den anderen wird sie aus Bausteinen gesetzt
  const d = end ? outro(series, l.look, link) : l.look === NATIVE_STYLE[series] ? DRAWINGS[id] : styleDrawing(l.look, plainOf(series, slide));
  const top = P ? 390 : 190, h = P ? 1170 : 1040;
  const c: Ctx = { s: slide, f: slide.f, rows: slide.rows ?? [], h, P, H, logo, p };
  const desk = l.look === "rechner" && !end;
  const right = position.total < 2 ? "" : position.index === 0 && !P ? "Wischen →" : P ? "" : `${position.index + 1} / ${position.total}`;
  // Schlussbild und kurze Inhalte sitzen mittig, damit unten keine Lücke bleibt
  return (
    <div style={{ width, height: H, position: "relative", display: "flex", overflow: "hidden", background: p[d.bg], color: p[d.ink], fontFamily: TEXT }}>
      {d.back?.(c)}
      {desk && taskbar(c, account)}
      <Col style={{ position: "absolute", left: 64, top, width: W, height: h, justifyContent: "center" }}>{d.draw(c)}</Col>
      <Box style={{ position: "absolute", left: 64, top: P ? 262 : 62, height: 92, background: NIGHT, borderRadius: 46, boxShadow: "0 0 0 5px #ffffff", alignItems: "center", gap: 20, padding: "0 34px 0 8px", fontSize: 40, color: "#ffffff" }}>
        <LogoDisc src={logo} size={76} />
        <Box style={{ whiteSpace: "nowrap", textShadow: "1px 0 0 #ffffff" }}>{seriesById(series)!.name}</Box>
        {episode !== null && <Box style={{ fontFamily: family("plakat"), color: "#2dd4bf" }}>{`#${episode}`}</Box>}
      </Box>
      {!desk && (
        <Box style={{ position: "absolute", left: 64, top: P ? 1590 : 1258, width: W, justifyContent: "space-between", fontSize: 34, color: p[d.foot ?? d.ink] }}>
          <Box>{account}</Box><Box>{right}</Box>
        </Box>
      )}
    </div>
  );
}

/** Schriftdateien einer Folie für Satori */
export const slideFonts = (series: SeriesId, slide: ContentSlide) => [...new Set<FontId>([END[(cleanLook(slide) ?? nativeLook(series)).look].font, "plakat", "text"])].map(f => (f === "text" ? LOOK_TEXT_FONT : LOOK_FONTS[f]));
