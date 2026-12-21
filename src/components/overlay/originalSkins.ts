/**
 * Verzierungen und Bewegung der OMA-Original-Designs (theme.ts → ORIGINAL_PRESET_KEYS). Bewusst ohne
 * React: wird als Teil von SKIN_CSS einmal pro Overlay eingebettet.
 *
 * Ansatzpunkte in den Kacheln (alle ohne Theme unsichtbar):
 *   - `[data-oma-tile]`         jede Kachel; `::before` trägt Hintergrund-Effekte (Schnee, Konfetti, Scan-Licht)
 *   - `[data-oma-orn="a"|"b"]`  zwei Verzierungen je Kachel und Kamera-Rahmen (kommen aus TopEdge)
 *   - `[data-oma-title]`        Überschrift der großen Kacheln
 *   - `[data-oma-pause-title]`  Titel der Pausen-Szene
 * Die Partikel der Pausen-Szene (Schnee, Konfetti, Funkeln …) liegen in SkinAmbient.tsx.
 * Farben aus dem Theme kommen über `mask-image` + Hintergrundfarbe, damit Verzierungen mitfärben.
 */

/** SVG als data-URL (für Hintergründe und Masken). */
export function svgUrl(viewBox: string, body: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${viewBox}'>${body}</svg>`)}")`;
}

const A = (alpha: number) => `rgba(var(--oma-accent-rgb),${alpha})`;
const A2 = (alpha: number) => `rgba(var(--oma-accent2-rgb),${alpha})`;
const TILE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-tile]`;
const ORN = (skin: string, which: "a" | "b") => `[data-oma-skin="${skin}"] [data-oma-orn="${which}"]`;
const TITLE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-title]`;
const PAUSE = (skin: string) => `[data-oma-skin="${skin}"] [data-oma-pause-title]`;
const mask = (url: string) =>
  `-webkit-mask: ${url} center / contain no-repeat; mask: ${url} center / contain no-repeat;`;

/* ── Formen ── */
export const SHAPES = {
  heart: svgUrl("0 0 24 24", "<path d='M12 21.3S4.4 16.6 1.9 11.7C.3 8.5 2.2 4 6.3 4c2.4 0 4 1.4 5.7 3.4C13.7 5.4 15.3 4 17.7 4c4.1 0 6 4.5 4.4 7.7C19.6 16.6 12 21.3 12 21.3z'/>"),
  sparkle: svgUrl("0 0 24 24", "<path d='M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0z'/>"),
  star: svgUrl("0 0 24 24", "<path d='M12 1l3.2 6.9 7.5.8-5.6 5.1 1.6 7.4L12 17.4l-6.7 3.8 1.6-7.4L1.3 8.7l7.5-.8z'/>"),
  balloon: svgUrl("0 0 24 40", "<ellipse cx='12' cy='12' rx='10' ry='12'/><path d='M9.5 23.5h5L12 27z'/><path d='M12 27c-3 4 3 7 0 12' fill='none' stroke='#000' stroke-width='1.2'/>"),
  decoCorner: svgUrl("0 0 42 42", "<g fill='none' stroke='#000' stroke-width='1.7'><path d='M2 40V2h38'/><path d='M8 40V8h32'/><path d='M2 2l13 13'/><path d='M14 8h9M8 14v9'/></g><circle cx='18' cy='18' r='3.2'/>"),
};

/** Ein Blockstein mit Lichtkante oben links und Schatten unten rechts (wie im Spiel). */
function cell(x: number, y: number, s: number, color: string): string {
  return `<rect x='${x}' y='${y}' width='${s}' height='${s}' fill='${color}'/>`
    + `<path d='M${x} ${y + s}V${y}h${s}' fill='none' stroke='rgba(255,255,255,0.45)' stroke-width='2'/>`
    + `<path d='M${x + s} ${y}v${s}H${x}' fill='none' stroke='rgba(0,0,0,0.3)' stroke-width='2'/>`;
}
/** Teile aus je vier Blöcken in den Farben von OMA Blocks (components/blocks/render.ts). */
const PIECES: { cells: [number, number][]; color: string }[] = [
  { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], color: "#c084fc" },
  { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: "#fbbf24" },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 2]], color: "#fb923c" },
  { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: "#4ade80" },
  { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: "#fb7185" },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: "#2dd4bf" },
  { cells: [[1, 0], [1, 1], [1, 2], [0, 2]], color: "#60a5fa" },
];
export const BLOCK_PIECES = PIECES.map(p => {
  const w = Math.max(...p.cells.map(c => c[0])) + 1;
  const h = Math.max(...p.cells.map(c => c[1])) + 1;
  return { w, h, url: svgUrl(`0 0 ${w * 12} ${h * 12}`, p.cells.map(([x, y]) => cell(x * 12, y * 12, 12, p.color)).join("")) };
});
const BLOCK_STACK = svgUrl("0 0 48 24",
  cell(0, 12, 12, "#2dd4bf") + cell(12, 12, 12, "#2dd4bf") + cell(24, 12, 12, "#fbbf24") + cell(36, 12, 12, "#c084fc")
  + cell(24, 0, 12, "#fb7185") + cell(36, 0, 12, "#c084fc"));

const HOLLY = svgUrl("0 0 60 44",
  "<path d='M30 26C22 30 10 30 2 22c5-1 6-4 5-8 5 2 8 1 10-3 2 4 6 5 10 3-2 5 0 9 3 12z' fill='#2f8f57'/>"
  + "<path d='M30 26c8 4 20 4 28-4-5-1-6-4-5-8-5 2-8 1-10-3-2 4-6 5-10 3 2 5 0 9-3 12z' fill='#22714a'/>"
  + "<path d='M30 26C22 28 12 26 6 21M30 26c8 2 18 0 24-5' fill='none' stroke='#174d33' stroke-width='1.2'/>"
  + "<circle cx='27' cy='30' r='4.6' fill='#d62839'/><circle cx='34' cy='31' r='4.6' fill='#c1121f'/><circle cx='30.5' cy='37' r='4.6' fill='#e63946'/>"
  + "<circle cx='25.6' cy='28.6' r='1.3' fill='#fff' opacity='.7'/><circle cx='32.6' cy='29.6' r='1.3' fill='#fff' opacity='.7'/><circle cx='29.1' cy='35.6' r='1.3' fill='#fff' opacity='.7'/>");

const BUNTING = svgUrl("0 0 72 18",
  "<path d='M0 2Q36 7 72 2' fill='none' stroke='rgba(255,255,255,0.55)' stroke-width='1'/>"
  + "<path d='M3 3l18 1.6-9 12.4z' fill='#ff5fa8'/><path d='M27 4.6h18L36 17z' fill='#ffd23f'/><path d='M51 4.6L69 3l-9 13.4z' fill='#3fe0ff'/>");

const SNOW_LAYERS = "radial-gradient(circle, rgba(255,255,255,0.55) 1.3px, transparent 1.9px), radial-gradient(circle, rgba(255,255,255,0.35) 1px, transparent 1.6px)";
const CONFETTI_LAYERS = [
  "radial-gradient(circle, #ff5fa8 2px, transparent 2.6px)",
  "radial-gradient(circle, #ffd23f 1.8px, transparent 2.4px)",
  "radial-gradient(circle, #3fe0ff 1.6px, transparent 2.2px)",
  "radial-gradient(circle, #9bff6a 1.6px, transparent 2.2px)",
].join(", ");

export const ORIGINAL_SKIN_CSS = `
  [data-oma-orn] { display: none; pointer-events: none; z-index: 3; }
  [data-oma-skin] [data-oma-tile]::before { pointer-events: none; }
  [data-oma-skin] [data-oma-pause-title] { font-family: var(--oma-font, inherit); }

  /* ── Leaderboard: Esport-HUD ── */
  ${TILE("leaderboard")} { text-transform: uppercase; letter-spacing: 0.04em; }
  ${TILE("leaderboard")}::before {
    content: ""; position: absolute; top: 0; bottom: 0; left: -40%; width: 30%; z-index: -1;
    background: linear-gradient(90deg, transparent, ${A(0.13)}, transparent); transform: skewX(-18deg);
    animation: oma-lb-sweep 6.5s ease-in-out infinite;
  }
  @keyframes oma-lb-sweep { 0%, 55% { left: -40%; } 100% { left: 130%; } }
  ${ORN("leaderboard", "a")} { display: block; top: 8px; right: 8px; width: 16px; height: 16px; border-top: 3px solid ${A(1)}; border-right: 3px solid ${A(1)}; }
  ${ORN("leaderboard", "b")} {
    display: block; bottom: 8px; left: 12px; width: 56px; height: 5px;
    background: repeating-linear-gradient(135deg, ${A(0.9)} 0 4px, transparent 4px 8px);
  }
  ${TITLE("leaderboard")} { clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%); padding-right: 22px !important; font-style: italic; }
  ${PAUSE("leaderboard")} { text-transform: uppercase; font-style: italic; letter-spacing: 0.02em; text-shadow: 4px 4px 0 ${A(0.85)}; }

  /* ── Level-UP-League: verspielt, XP und Level ── */
  ${ORN("levelup", "a")} {
    display: block; left: 16px; right: 16px; bottom: 7px; height: 5px; border-radius: 99px;
    background: linear-gradient(90deg, ${A(1)}, #e4ff7a) 0 0 / 0% 100% no-repeat, rgba(255,255,255,0.1);
    box-shadow: 0 0 10px ${A(0.35)};
    animation: oma-lu-xp 9s ease-in-out infinite;
  }
  @keyframes oma-lu-xp { 0% { background-size: 0% 100%, auto; } 80%, 100% { background-size: 100% 100%, auto; } }
  ${ORN("levelup", "b")} {
    display: block; top: 9px; right: 11px; width: 20px; height: 20px; background: ${A2(1)}; ${mask(SHAPES.star)}
    animation: oma-lu-bob 2.6s ease-in-out infinite;
  }
  @keyframes oma-lu-bob { 0%, 100% { transform: translateY(0) rotate(-8deg); } 50% { transform: translateY(-3px) rotate(8deg); } }
  ${TITLE("levelup")} { border-radius: 999px; padding-left: 14px !important; padding-right: 14px !important; box-shadow: 0 3px 0 rgba(0,0,0,0.35); }
  ${PAUSE("levelup")} { color: ${A(1)} !important; text-shadow: 0 5px 0 rgba(0,0,0,0.35), 0 0 30px ${A(0.4)}; }

  /* ── OMA Blocks: Spielfeld und Blocksteine ── */
  ${ORN("blocks", "a")} { display: block; right: 8px; bottom: 6px; width: 40px; height: 20px; background: ${BLOCK_STACK} center / contain no-repeat; opacity: 0.9; }
  ${ORN("blocks", "b")} {
    display: block; top: 10px; right: 12px; width: 21px; height: 14px; background: ${BLOCK_PIECES[0].url} center / contain no-repeat;
    animation: oma-bl-drop 6s linear infinite;
  }
  @keyframes oma-bl-drop { 0% { transform: translateY(-26px); opacity: 0; } 4% { opacity: 1; } 20%, 100% { transform: translateY(0); opacity: 1; } }
  ${TITLE("blocks")} { box-shadow: inset -3px -3px 0 rgba(0,0,0,0.28), inset 3px 3px 0 rgba(255,255,255,0.4); }
  ${PAUSE("blocks")} { text-shadow: 5px 5px 0 ${A(0.7)}, -2px -2px 0 ${A2(0.6)}; }

  /* ── Weihnachtsfeier: Lichterkette, Stechpalme, Schnee ── */
  ${TILE("xmas")}::before {
    content: ""; position: absolute; inset: 0; z-index: -1; opacity: 0.6;
    background-image: ${SNOW_LAYERS}; background-size: 70px 70px, 45px 45px; background-position: 0 0, 20px 30px;
    animation: oma-x-snow 18s linear infinite;
  }
  @keyframes oma-x-snow { to { background-position: 0 140px, 20px 120px; } }
  ${ORN("xmas", "a")} {
    display: block; top: 3px; left: 10px; right: 46px; height: 12px;
    background:
      radial-gradient(circle, #ff5d5d 3px, transparent 3.6px) 0 0 / 48px 12px repeat-x,
      radial-gradient(circle, #ffd166 3px, transparent 3.6px) 16px 0 / 48px 12px repeat-x,
      radial-gradient(circle, #6ee7b7 3px, transparent 3.6px) 32px 0 / 48px 12px repeat-x,
      linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0.55)) 0 3px / 100% 1px no-repeat;
    animation: oma-x-twinkle 2.2s ease-in-out infinite;
  }
  @keyframes oma-x-twinkle { 0%, 100% { filter: brightness(0.85) drop-shadow(0 0 2px rgba(255,220,150,0.3)); } 50% { filter: brightness(1.35) drop-shadow(0 0 5px rgba(255,220,150,0.8)); } }
  ${ORN("xmas", "b")} { display: block; top: -5px; right: -3px; width: 48px; height: 35px; background: ${HOLLY} center / contain no-repeat; }
  ${TITLE("xmas")} { letter-spacing: 0.14em !important; }
  ${TITLE("xmas")}::before { content: "\\2605"; margin-right: 8px; color: ${A(1)}; }
  ${PAUSE("xmas")} { color: ${A(1)} !important; font-style: italic; text-shadow: 0 0 24px ${A(0.45)}, 0 3px 0 rgba(0,0,0,0.5); }

  /* ── Geburtstag: Wimpel, Ballon, Konfetti ── */
  ${TILE("birthday")}::before {
    content: ""; position: absolute; inset: 0; z-index: -1; opacity: 0.4;
    background-image: ${CONFETTI_LAYERS};
    background-size: 90px 90px, 70px 70px, 110px 110px, 60px 60px; background-position: 10px 0, 40px 30px, 70px 50px, 25px 15px;
    animation: oma-bd-confetti 20s linear infinite;
  }
  @keyframes oma-bd-confetti { to { background-position: 10px 180px, 40px 170px, 70px 160px, 25px 135px; } }
  ${ORN("birthday", "a")} {
    display: block; top: 5px; left: 0; right: 0; height: 14px; background: ${BUNTING} 0 0 / 56px 14px repeat-x;
    transform-origin: top center; animation: oma-bd-sway 3.4s ease-in-out infinite;
  }
  @keyframes oma-bd-sway { 0%, 100% { transform: rotate(-0.6deg); } 50% { transform: rotate(0.6deg); } }
  ${ORN("birthday", "b")} {
    display: block; right: 10px; bottom: 8px; width: 16px; height: 27px; background: ${A2(1)}; ${mask(SHAPES.balloon)}
    animation: oma-bd-float 3s ease-in-out infinite;
  }
  @keyframes oma-bd-float { 0%, 100% { transform: translateY(0) rotate(-5deg); } 50% { transform: translateY(-5px) rotate(5deg); } }
  ${TITLE("birthday")} { transform: rotate(-2deg); border-radius: 6px; box-shadow: 3px 3px 0 rgba(0,0,0,0.4); margin-top: 6px !important; }
  ${PAUSE("birthday")} {
    background: linear-gradient(90deg, #ff5fa8, #ffd23f, #3fe0ff, #9bff6a); -webkit-background-clip: text; background-clip: text;
    color: transparent !important; filter: drop-shadow(0 4px 0 rgba(0,0,0,0.45));
  }

  /* ── Jubiläum: Gala in Schwarz und Gold ── */
  ${TILE("jubilee")} { letter-spacing: 0.02em; }
  ${TILE("jubilee")}::before {
    content: ""; position: absolute; top: -20%; bottom: -20%; left: -60%; width: 35%; z-index: -1;
    background: linear-gradient(90deg, transparent, ${A(0.16)}, rgba(255,240,200,0.12), transparent); transform: rotate(18deg);
    animation: oma-ju-shine 8s ease-in-out infinite;
  }
  @keyframes oma-ju-shine { 0%, 65% { left: -60%; } 100% { left: 140%; } }
  ${ORN("jubilee", "a")} { display: block; top: 10px; right: 10px; width: 26px; height: 26px; background: ${A(0.95)}; ${mask(SHAPES.decoCorner)} transform: rotate(90deg); }
  ${ORN("jubilee", "b")} { display: block; bottom: 10px; left: 10px; width: 26px; height: 26px; background: ${A(0.95)}; ${mask(SHAPES.decoCorner)} transform: rotate(-90deg); }
  ${TITLE("jubilee")} { letter-spacing: 0.22em !important; }
  ${TITLE("jubilee")}::before, ${TITLE("jubilee")}::after { content: ""; display: inline-block; width: 18px; height: 1px; background: ${A(1)}; vertical-align: middle; }
  ${TITLE("jubilee")}::before { margin-right: 10px; }
  ${TITLE("jubilee")}::after { margin-left: 10px; }
  ${PAUSE("jubilee")} {
    background: linear-gradient(180deg, #fff3c4 0%, ${A(1)} 55%, #8a6a1c 100%); -webkit-background-clip: text; background-clip: text;
    color: transparent !important; letter-spacing: 0.06em; font-weight: 400 !important;
  }

  /* ── Spenden-Stream: ruhig, Herzschlag ── */
  ${ORN("charity", "a")} {
    display: block; top: 10px; right: 12px; width: 18px; height: 18px; background: ${A(1)}; ${mask(SHAPES.heart)}
    animation: oma-ch-beat 1.6s ease-in-out infinite;
  }
  @keyframes oma-ch-beat { 0%, 40%, 100% { transform: scale(1); } 15% { transform: scale(1.25); } 28% { transform: scale(1.08); } }
  ${TITLE("charity")}::before { content: "\\2665"; margin-right: 7px; color: ${A(1)}; }
  ${PAUSE("charity")} { text-shadow: 0 0 30px ${A(0.45)}; }

  .oma-lite [data-oma-tile]::before, .oma-lite [data-oma-orn] { animation: none !important; }
  @media (prefers-reduced-motion: reduce) { [data-oma-tile]::before, [data-oma-orn] { animation: none !important; } }
`;
