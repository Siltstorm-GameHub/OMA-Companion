/**
 * Alert „Wie Stil“ (AlertCard.tsx, ThemedAlert): Partikel und Auftritt je Overlay-Stil. Die Kachel selbst
 * kommt aus dem Stil (Fläche, Kante, Verzierungen über [data-oma-tile]); hier steht nur, was ein Alert
 * zusätzlich tut. Grundform: runde Funken in den Stilfarben, weicher Auftritt.
 */
import { SHAPES } from "./originalSkins";

const SKIN = (skin: string) => `[data-oma-skin="${skin}"]`;
const P = (skin: string) => `${SKIN(skin)} .oma-al-p`;
const IN = (skin: string) => `${SKIN(skin)} .oma-al-themed-in`;
const mask = (shape: string) => `-webkit-mask: ${shape} center / contain no-repeat; mask: ${shape} center / contain no-repeat; border-radius: 0;`;

export const ALERT_SKIN_CSS = `
  .oma-al-themed { position: relative; }
  .oma-al-burst { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; z-index: 3; }
  .oma-al-p {
    position: absolute; left: 0; top: 0; width: 9px; height: 9px; border-radius: 999px;
    background: var(--oma-accent, #2dd4bf); box-shadow: 0 0 10px rgba(var(--oma-accent-rgb, 45,212,191),0.8);
    animation: oma-al-p 1300ms cubic-bezier(0.16,1,0.3,1) both;
  }
  .oma-al-p:nth-child(3n) { background: var(--oma-accent2, #c4a3ff); box-shadow: 0 0 10px rgba(var(--oma-accent2-rgb, 196,163,255),0.8); }
  .oma-al-p:nth-child(4n) { background: #fff; }
  @keyframes oma-al-p {
    0% { transform: rotate(var(--a)) translateY(0) scale(0.4); opacity: 0; }
    15% { opacity: 1; }
    100% { transform: rotate(var(--a)) translateY(calc(-1 * var(--d))) scale(1); opacity: 0; }
  }
  @keyframes oma-al-themed-in { 0% { opacity: 0; transform: translateY(-36px) scale(0.92); } 60% { opacity: 1; transform: translateY(5px) scale(1.02); } 100% { transform: none; } }
  @keyframes oma-al-themed-out { to { opacity: 0; transform: translateY(-20px) scale(0.96); } }
  .oma-al-themed-in { animation: oma-al-themed-in 750ms cubic-bezier(0.16,1,0.3,1) both; }
  .oma-al-themed-out { animation: oma-al-themed-out 650ms ease-in both; }

  /* OMA Glas: weiche Lichtpunkte, schärft sich aus dem Unscharfen */
  ${P("glass")} { width: 12px; height: 12px; filter: blur(1px); opacity: 0.85; }
  @keyframes oma-al-focus { 0% { opacity: 0; transform: scale(1.06); filter: blur(10px); } 100% { opacity: 1; transform: none; filter: none; } }
  ${IN("glass")} { animation: oma-al-focus 700ms cubic-bezier(0.16,1,0.3,1) both; }

  /* Neon: Leuchtröhre springt flackernd an */
  ${P("neon")} { width: 6px; height: 6px; box-shadow: 0 0 12px 3px rgba(var(--oma-accent-rgb, 244,114,182),0.9); }
  @keyframes oma-al-flicker { 0% { opacity: 0; } 10% { opacity: 1; } 18% { opacity: 0.15; } 26% { opacity: 1; } 34% { opacity: 0.3; } 46%, 100% { opacity: 1; } }
  ${IN("neon")} { animation: oma-al-flicker 700ms steps(1, end) both; }

  /* Minimal: kein Feuerwerk, gleitet ruhig herein */
  ${P("flat")} { display: none; }
  @keyframes oma-al-slide { 0% { opacity: 0; transform: translateY(-14px); } 100% { opacity: 1; transform: none; } }
  ${IN("flat")} { animation: oma-al-slide 450ms ease-out both; }

  /* Arena: Splitter, schlägt schräg ein */
  ${P("arena")} { width: 12px; height: 16px; border-radius: 0; box-shadow: none; clip-path: polygon(50% 0, 100% 100%, 0 100%); }
  @keyframes oma-al-strike { 0% { opacity: 0; transform: translateX(160px) skewX(-14deg); } 65% { opacity: 1; transform: translateX(-10px) skewX(4deg); } 100% { transform: none; } }
  ${IN("arena")} { animation: oma-al-strike 520ms cubic-bezier(0.16,1,0.3,1) both; }

  /* Retro: Pixel-Würfel, ploppt in Stufen auf */
  ${P("retro")} { width: 12px; height: 12px; border-radius: 0; box-shadow: none; animation-timing-function: steps(8, end); }
  @keyframes oma-al-pixel { 0% { opacity: 0; transform: scale(0.2); } 40% { opacity: 1; transform: scale(1.15); } 100% { transform: none; } }
  ${IN("retro")} { animation: oma-al-pixel 480ms steps(5, end) both; }

  /* Brutal: knallt ohne Funken ins Bild */
  ${P("brutal")} { display: none; }
  @keyframes oma-al-slam { 0% { opacity: 0; transform: scale(1.35) rotate(-2deg); } 55% { opacity: 1; transform: scale(0.97) rotate(0.6deg); } 70% { transform: translate(-6px, 3px); } 85% { transform: translate(4px, -2px); } 100% { transform: none; } }
  ${IN("brutal")} { animation: oma-al-slam 520ms steps(8, end) both; }

  /* Glitch: Störstreifen und zerhackter Auftritt */
  ${P("glitch")} { width: 46px; height: 3px; border-radius: 0; box-shadow: none; }
  @keyframes oma-al-glitch {
    0% { opacity: 0; clip-path: inset(40% 0 45% 0); transform: translateX(-30px); }
    20% { opacity: 1; clip-path: inset(10% 0 60% 0); transform: translateX(18px); filter: hue-rotate(80deg); }
    40% { clip-path: inset(55% 0 5% 0); transform: translateX(-12px); }
    60% { clip-path: inset(0 0 0 0); transform: translateX(6px); filter: none; }
    80% { transform: translateX(-3px); }
    100% { clip-path: inset(0 0 0 0); transform: none; }
  }
  ${IN("glitch")} { animation: oma-al-glitch 600ms steps(10, end) both; }

  /* Synthwave: steigt mit Leuchten aus dem Horizont */
  @keyframes oma-al-rise { 0% { opacity: 0; transform: translateY(60px) scaleY(0.6); filter: blur(6px) brightness(1.8); } 100% { opacity: 1; transform: none; filter: none; } }
  ${IN("synthwave")} { animation: oma-al-rise 800ms cubic-bezier(0.16,1,0.3,1) both; }

  /* Leaderboard: Tempo-Streifen, fegt von links herein */
  ${P("leaderboard")} { width: 54px; height: 3px; border-radius: 2px; box-shadow: none; }
  @keyframes oma-al-sweep { 0% { opacity: 0; transform: translateX(-140px) skewX(-18deg); } 70% { opacity: 1; transform: translateX(8px) skewX(-4deg); } 100% { transform: none; } }
  ${IN("leaderboard")} { animation: oma-al-sweep 620ms cubic-bezier(0.16,1,0.3,1) both; }

  /* Level-UP: Funkelsterne und federnder Sprung */
  ${P("levelup")} { width: 18px; height: 18px; ${mask(SHAPES.sparkle)} box-shadow: none; }
  @keyframes oma-al-bounce { 0% { opacity: 0; transform: scale(0.3); } 50% { opacity: 1; transform: scale(1.12); } 70% { transform: scale(0.95); } 100% { transform: none; } }
  ${IN("levelup")} { animation: oma-al-bounce 750ms cubic-bezier(0.34,1.56,0.64,1) both; }

  /* OMA Blocks: Steine fliegen auseinander, Alert fällt stufenweise herunter */
  ${P("blocks")} { width: 14px; height: 14px; border-radius: 0; box-shadow: inset 2px 2px 0 rgba(255,255,255,0.45), inset -2px -2px 0 rgba(0,0,0,0.3); }
  ${P("blocks")}:nth-child(4n) { background: #fbbf24; }
  @keyframes oma-al-drop { 0% { opacity: 0; transform: translateY(-120px); } 10% { opacity: 1; } 100% { transform: none; } }
  ${IN("blocks")} { animation: oma-al-drop 560ms steps(6, end) both; }

  /* Weihnachtsfeier: goldene Sterne und Schnee, sanft herabschwebend */
  ${P("xmas")} { width: 16px; height: 16px; background: #e9c46a; ${mask(SHAPES.star)} box-shadow: none; }
  ${P("xmas")}:nth-child(2n) { width: 8px; height: 8px; background: #fff; -webkit-mask: none; mask: none; border-radius: 999px; }
  @keyframes oma-al-float-down { 0% { opacity: 0; transform: translateY(-50px); } 100% { opacity: 1; transform: none; } }
  ${IN("xmas")} { animation: oma-al-float-down 900ms cubic-bezier(0.16,1,0.3,1) both; }

  /* Geburtstag: bunte Konfetti und ein fröhlicher Hüpfer */
  ${P("birthday")} { width: 9px; height: 15px; border-radius: 2px; box-shadow: none; }
  ${P("birthday")}:nth-child(5n+1) { background: #ff5fa8; }
  ${P("birthday")}:nth-child(5n+2) { background: #ffd23f; }
  ${P("birthday")}:nth-child(5n+3) { background: #3ec1ff; }
  ${P("birthday")}:nth-child(5n+4) { background: #7ee081; }
  ${P("birthday")}:nth-child(5n) { background: #b18cff; }
  ${IN("birthday")} { animation: oma-al-bounce 800ms cubic-bezier(0.34,1.56,0.64,1) both; }

  /* Jubiläum: goldenes Funkeln, feierlich eingeblendet */
  ${P("jubilee")} { width: 16px; height: 16px; background: #f3e5ab; ${mask(SHAPES.sparkle)} box-shadow: none; }
  @keyframes oma-al-gala { 0% { opacity: 0; transform: scale(1.08); filter: brightness(2) blur(4px); } 100% { opacity: 1; transform: none; filter: none; } }
  ${IN("jubilee")} { animation: oma-al-gala 1000ms ease-out both; }

  /* Spenden-Stream: Herzen steigen auf */
  ${P("charity")} { width: 18px; height: 18px; ${mask(SHAPES.heart)} box-shadow: none; }
  @keyframes oma-al-float-up { 0% { opacity: 0; transform: translateY(40px); } 100% { opacity: 1; transform: none; } }
  ${IN("charity")} { animation: oma-al-float-up 850ms cubic-bezier(0.16,1,0.3,1) both; }

  .oma-lite .oma-al-burst { display: none; }
  @media (prefers-reduced-motion: reduce) { .oma-al-burst { display: none; } }
`;
