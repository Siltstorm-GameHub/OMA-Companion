/**
 * Charakter der acht Stile, die jeder Streamer wählen kann (theme.ts → USER_PRESET_KEYS): Typografie,
 * Verzierungen, Titel und leichte Bewegung. Gegenstück zu originalSkins.ts (OMA Originals), gleiche
 * Ansatzpunkte: `[data-oma-tile]`, `[data-oma-orn="a"|"b"]`, `[data-oma-title]`, `[data-oma-pause-title]`.
 * Die normalen Stile laufen in jedem Stream — Effekte bleiben deshalb dezenter als bei den Originals.
 * Partikel der Pausen-Szene: SkinAmbient.tsx, Alerts „Wie Stil“: alertSkins.ts.
 */
import { svgUrl } from "./originalSkins";

// Mit Rückfallfarben: Der Standard-Stil (OMA Glas ohne eigene Farben) setzt keine Variablen.
const A = (alpha: number) => `rgba(var(--oma-accent-rgb, 94,234,212),${alpha})`;
const A2 = (alpha: number) => `rgba(var(--oma-accent2-rgb, 196,163,255),${alpha})`;
const TILE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-tile]`;
const ORN = (skin: string, which: "a" | "b") => `[data-oma-skin="${skin}"] [data-oma-orn="${which}"]`;
const TITLE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-title]`;
const PAUSE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-pause-title]`;
const mask = (url: string) =>
  `-webkit-mask: ${url} center / contain no-repeat; mask: ${url} center / contain no-repeat;`;

/** Pixel-Münze (Retro), 8×8 Raster; Farbe kommt über die Maske. */
const PIXEL_COIN = svgUrl("0 0 8 8", "<path d='M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1zM3 2v4h2V2z'/>");
/** Pixel-Herz (Retro). */
const PIXEL_HEART = svgUrl("0 0 7 6", "<path d='M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z'/>");
/** Untergehende Sonne mit Streifen (Synthwave). */
const SUN = svgUrl("0 0 24 14",
  "<defs><mask id='m'><rect width='24' height='14' fill='#fff'/><rect y='7' width='24' height='1.2' fill='#000'/><rect y='9.5' width='24' height='1.4' fill='#000'/><rect y='12' width='24' height='1.6' fill='#000'/></mask></defs>"
  + "<path d='M0 14a12 12 0 0 1 24 0z' mask='url(#m)'/>");
/** Barcode (Glitch). */
const BARCODE = svgUrl("0 0 30 10",
  [0, 2, 3, 6, 8, 9, 12, 15, 16, 18, 21, 22, 25, 27, 28].map((x, i) => `<rect x='${x}' width='${i % 3 === 0 ? 1.6 : 0.8}' height='10'/>`).join(""));

export const STYLE_SKIN_CSS = `
  /* ── OMA Glas: Lichtreflex über dem Glas, Teal-Weinrot-Verlauf ── */
  ${TILE("glass")}::before {
    content: ""; position: absolute; top: -30%; bottom: -30%; left: -50%; width: 28%; z-index: -1; pointer-events: none;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.07), transparent); transform: rotate(20deg);
    animation: oma-gl-shine 11s ease-in-out infinite;
  }
  @keyframes oma-gl-shine { 0%, 70% { left: -50%; } 100% { left: 140%; } }
  ${ORN("glass", "a")} {
    display: block; top: 10px; right: 10px; width: 7px; height: 7px; border-radius: 99px;
    background: ${A(1)}; box-shadow: 0 0 0 3px ${A(0.18)}, 0 0 12px ${A(0.7)};
    animation: oma-gl-pulse 3.2s ease-in-out infinite;
  }
  @keyframes oma-gl-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
  ${TITLE("glass")}::before {
    content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 99px; margin-right: 8px; vertical-align: middle;
    background: linear-gradient(135deg, ${A(1)}, ${A2(1)});
  }
  ${PAUSE("glass")} {
    background: linear-gradient(90deg, #fff 0%, #fff 35%, ${A(1)} 70%, ${A2(1)} 100%); -webkit-background-clip: text; background-clip: text;
    color: transparent !important; filter: drop-shadow(0 4px 18px rgba(0,0,0,0.45));
  }

  /* ── Neon: Leuchtröhren, die gelegentlich flackern ── */
  ${TILE("neon")} { text-shadow: 0 0 8px ${A(0.45)}; }
  ${TILE("neon")}::before {
    content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
    box-shadow: inset 0 0 0 1px ${A(0.9)}, 0 0 18px ${A(0.5)};
    animation: oma-ne-flicker 9s steps(1, end) infinite;
  }
  @keyframes oma-ne-flicker {
    0%, 91%, 100% { opacity: 1; } 92% { opacity: 0.2; } 93% { opacity: 0.9; } 94% { opacity: 0.1; } 95.5% { opacity: 1; }
  }
  ${ORN("neon", "a")} {
    display: block; top: 8px; left: 8px; width: 14px; height: 14px;
    border-top: 2px solid ${A2(1)}; border-left: 2px solid ${A2(1)}; border-top-left-radius: 6px;
    filter: drop-shadow(0 0 4px ${A2(0.9)});
  }
  ${ORN("neon", "b")} {
    display: block; bottom: 8px; right: 8px; width: 14px; height: 14px;
    border-bottom: 2px solid ${A2(1)}; border-right: 2px solid ${A2(1)}; border-bottom-right-radius: 6px;
    filter: drop-shadow(0 0 4px ${A2(0.9)});
  }
  ${TITLE("neon")} { text-shadow: 0 0 6px ${A(0.9)}, 0 0 16px ${A(0.6)}; }
  ${PAUSE("neon")} {
    color: #fff !important;
    text-shadow: 0 0 4px #fff, 0 0 12px ${A(1)}, 0 0 28px ${A(0.9)}, 0 0 60px ${A(0.6)};
    animation: oma-ne-title 7s steps(1, end) infinite;
  }
  @keyframes oma-ne-title { 0%, 88%, 100% { opacity: 1; } 89% { opacity: 0.35; } 90% { opacity: 1; } 91.5% { opacity: 0.5; } 92.5% { opacity: 1; } }

  /* ── Minimal: ruhig, klare Linien, nichts bewegt sich ── */
  ${TILE("flat")} { letter-spacing: -0.005em; }
  ${ORN("flat", "a")} { display: block; top: 0; left: 0; width: 3px; height: 22px; background: ${A(0.9)}; }
  ${TITLE("flat")} { font-weight: 600 !important; letter-spacing: 0.08em !important; }
  ${PAUSE("flat")} { font-weight: 600 !important; letter-spacing: -0.03em; }
  ${PAUSE("flat")}::after { content: ""; display: block; width: 64px; height: 3px; margin: 18px auto 0; background: ${A(0.9)}; border-radius: 2px; }

  /* ── Arena: Warnstreifen, Pfeile, schräge Balken ── */
  ${TILE("arena")} { text-transform: uppercase; letter-spacing: 0.03em; }
  ${ORN("arena", "a")} {
    display: block; top: 0; right: 0; width: 34px; height: 34px;
    background: repeating-linear-gradient(-45deg, ${A(0.9)} 0 5px, transparent 5px 10px);
    clip-path: polygon(0 0, 100% 0, 100% 100%);
  }
  ${ORN("arena", "b")} {
    display: block; bottom: 8px; left: 12px; width: 30px; height: 10px; opacity: 0.85;
    background:
      linear-gradient(135deg, transparent 0 34%, ${A(1)} 34% 50%, transparent 50%) 0 0 / 10px 5px repeat-x,
      linear-gradient(45deg, transparent 0 34%, ${A(1)} 34% 50%, transparent 50%) 0 5px / 10px 5px repeat-x;
    animation: oma-ar-chev 1.8s steps(3, end) infinite;
  }
  @keyframes oma-ar-chev { from { background-position: 0 0, 0 5px; } to { background-position: 30px 0, 30px 5px; } }
  ${TITLE("arena")} { clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%); padding-right: 20px !important; font-style: italic; }
  ${PAUSE("arena")} { text-transform: uppercase; font-style: italic; letter-spacing: 0.01em; text-shadow: 5px 5px 0 ${A(0.9)}, 0 0 40px rgba(0,0,0,0.6); }

  /* ── Retro: Pixel-Münze, blinkender Cursor, Stufen-Schatten ── */
  ${ORN("retro", "a")} {
    display: block; top: 9px; right: 10px; width: 16px; height: 16px; background: ${A(1)}; ${mask(PIXEL_COIN)}
    image-rendering: pixelated; animation: oma-re-coin 1.6s steps(4, end) infinite;
  }
  @keyframes oma-re-coin { 0%, 100% { transform: scaleX(1); } 25% { transform: scaleX(0.5); } 50% { transform: scaleX(0.15); } 75% { transform: scaleX(0.5); } }
  ${ORN("retro", "b")} {
    display: block; right: 12px; bottom: 9px; width: 9px; height: 14px; background: ${A2(1)};
    animation: oma-re-blink 1.1s steps(1, end) infinite;
  }
  @keyframes oma-re-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
  ${TITLE("retro")} { box-shadow: 3px 3px 0 ${A2(0.8)}; }
  ${PAUSE("retro")} { text-shadow: 4px 4px 0 ${A2(1)}, 8px 8px 0 rgba(0,0,0,0.5); color: ${A(1)} !important; letter-spacing: 0.02em; }
  ${PAUSE("retro")}::after {
    content: ""; display: inline-block; width: 0.42em; height: 0.8em; margin-left: 0.25em; vertical-align: -0.05em;
    background: ${A(1)}; ${mask(PIXEL_HEART)} animation: oma-re-blink 1.1s steps(1, end) infinite;
  }

  /* ── Brutal: Klebeband, harte Blöcke, Großbuchstaben ── */
  ${TILE("brutal")} { text-transform: uppercase; letter-spacing: -0.01em; }
  ${ORN("brutal", "a")} {
    display: block; top: 7px; right: 12px; width: 44px; height: 12px; transform: rotate(-4deg);
    background: ${A(1)}; border: 2px solid #000; box-shadow: 3px 3px 0 #000;
  }
  ${ORN("brutal", "b")} {
    display: block; right: 10px; bottom: 10px; width: 12px; height: 12px; background: #fff; border: 2px solid #000;
  }
  ${TITLE("brutal")} { box-shadow: 4px 4px 0 #000; border: 2px solid #000; }
  ${PAUSE("brutal")} {
    text-transform: uppercase; letter-spacing: -0.02em; color: #fff !important;
    text-shadow: 6px 6px 0 ${A(1)}, 9px 9px 0 #000;
  }

  /* ── Glitch: Farbversatz, Störstreifen, Barcode ── */
  ${TILE("glitch")} { text-transform: uppercase; letter-spacing: 0.03em; text-shadow: -1.5px 0 ${A2(0.75)}, 1.5px 0 ${A(0.75)}; }
  ${TILE("glitch")}::after {
    content: ""; position: absolute; left: 0; right: 0; top: 30%; height: 12%; z-index: 2; pointer-events: none;
    background: ${A(0.22)}; mix-blend-mode: screen; opacity: 0;
    animation: oma-glitch-tear 7s steps(1, end) infinite;
  }
  @keyframes oma-glitch-tear {
    0%, 86%  { opacity: 0; }
    87%      { opacity: 1; top: 18%; height: 9%;  transform: translateX(-10px); background: ${A(0.28)}; }
    88.5%    { opacity: 1; top: 58%; height: 16%; transform: translateX(12px);  background: ${A2(0.26)}; }
    90%      { opacity: 1; top: 40%; height: 5%;  transform: translateX(-4px);  background: ${A(0.4)}; }
    91%, 100% { opacity: 0; }
  }
  ${ORN("glitch", "a")} { display: block; right: 10px; bottom: 8px; width: 34px; height: 10px; background: ${A(0.75)}; ${mask(BARCODE)} }
  ${ORN("glitch", "b")} {
    display: block; top: 8px; right: 10px; width: 8px; height: 8px; background: ${A2(1)};
    animation: oma-re-blink 1.4s steps(1, end) infinite;
  }
  ${TITLE("glitch")} { clip-path: polygon(0 0, 100% 0, 100% 70%, calc(100% - 6px) 100%, 0 100%); }
  ${PAUSE("glitch")} {
    text-transform: uppercase; letter-spacing: 0.02em;
    text-shadow: -4px 0 ${A2(0.9)}, 4px 0 ${A(0.9)};
    animation: oma-gt-title 6s steps(1, end) infinite;
  }
  @keyframes oma-gt-title {
    0%, 90%, 100% { transform: none; clip-path: none; }
    91% { transform: translateX(-8px); clip-path: inset(10% 0 55% 0); }
    92% { transform: translateX(10px); clip-path: inset(50% 0 10% 0); }
    93% { transform: translateX(-3px); clip-path: none; }
  }

  /* ── Synthwave: Sonne, Gitterboden, Chrom-Schrift ── */
  ${TILE("synthwave")} { font-style: italic; letter-spacing: 0.02em; text-shadow: 2px 2px 0 ${A(0.55)}; }
  ${TILE("synthwave")}::after {
    content: ""; position: absolute; left: -30%; right: -30%; bottom: 0; height: 55%; z-index: -1; pointer-events: none;
    background-image: linear-gradient(${A(0.4)} 1px, transparent 1px), linear-gradient(90deg, ${A(0.4)} 1px, transparent 1px);
    background-size: 44px 16px;
    transform: perspective(90px) rotateX(48deg); transform-origin: bottom;
    -webkit-mask-image: linear-gradient(transparent, #000 80%); mask-image: linear-gradient(transparent, #000 80%);
    animation: oma-synth-grid 2.4s linear infinite;
  }
  @keyframes oma-synth-grid { from { background-position: 0 0; } to { background-position: 0 16px; } }
  ${ORN("synthwave", "a")} {
    display: block; top: 8px; right: 10px; width: 26px; height: 15px;
    background: linear-gradient(180deg, #ffd23f, ${A(1)}); ${mask(SUN)}
    filter: drop-shadow(0 0 5px ${A(0.7)});
  }
  ${PAUSE("synthwave")} {
    font-style: italic; letter-spacing: 0.02em;
    background: linear-gradient(180deg, #ffffff 0%, #c9d6ff 42%, #3a2a6a 50%, #ff9de6 58%, #ffd23f 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent !important;
    filter: drop-shadow(0 0 18px ${A(0.6)}) drop-shadow(3px 3px 0 rgba(0,0,0,0.5));
  }

  .oma-lite [data-oma-tile]::after, .oma-lite [data-oma-pause-title] { animation: none !important; }
  @media (prefers-reduced-motion: reduce) { [data-oma-tile]::after, [data-oma-pause-title] { animation: none !important; } }
`;
