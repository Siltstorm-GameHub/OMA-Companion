"use client";

/**
 * Partikel-Ebene der Stile für die Pausen-Szene: Schnee, Konfetti, Funkeln, Herzen, fallende Blöcke,
 * Lichtpunkte, Blitzlichter … (Verzierungen der Kacheln: originalSkins.ts, styleSkins.ts). Die normalen
 * Stile bekommen bewusst wenige, ruhige Partikel; Minimal und Brutal keine. Nur reines CSS, keine Zufallswerte
 * zur Laufzeit — Positionen und Tempo hängen fest an der Nummer des Partikels, damit Server und Browser
 * dasselbe zeigen. Im Leicht-Modus gibt es keine Partikel.
 */
import type { ThemeSkin } from "./theme";
import { BLOCK_PIECES, SHAPES } from "./originalSkins";

type Kind = "snow" | "confetti" | "balloon" | "sparkle" | "heart" | "xp" | "piece" | "streak"
  | "bokeh" | "glow" | "flash" | "pixel" | "bar" | "star";

const SCENES: Partial<Record<ThemeSkin, { kind: Kind; count: number }[]>> = {
  glass: [{ kind: "bokeh", count: 12 }],
  neon: [{ kind: "glow", count: 22 }],
  arena: [{ kind: "flash", count: 16 }],
  retro: [{ kind: "pixel", count: 26 }],
  glitch: [{ kind: "bar", count: 9 }],
  synthwave: [{ kind: "star", count: 46 }],
  leaderboard: [{ kind: "streak", count: 14 }],
  levelup: [{ kind: "xp", count: 9 }, { kind: "sparkle", count: 12 }],
  blocks: [{ kind: "piece", count: 16 }],
  xmas: [{ kind: "snow", count: 70 }],
  birthday: [{ kind: "confetti", count: 46 }, { kind: "balloon", count: 7 }],
  jubilee: [{ kind: "sparkle", count: 34 }],
  charity: [{ kind: "heart", count: 18 }],
};

const CONFETTI_COLORS = ["#ff5fa8", "#ffd23f", "#3fe0ff", "#9bff6a", "#c084fc"];

/** Feste Pseudo-Zufallszahl 0…1 je Partikel und Eigenschaft. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function hasAmbient(skin: ThemeSkin | undefined): boolean {
  return !!skin && !!SCENES[skin];
}

export default function SkinAmbient({ skin, lite, width = 1920, height = 1080, scale = 1, style }: {
  skin: ThemeSkin | undefined; lite?: boolean; width?: number; height?: number;
  /** Partikelgröße (Vorschau in den Einstellungen: kleiner). */
  scale?: number;
  style?: React.CSSProperties;
}) {
  const scene = skin ? SCENES[skin] : undefined;
  if (!scene || lite) return null;
  const vars = { "--amb-w": `${width}px`, "--amb-h": `${height}px` } as React.CSSProperties;

  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", ...vars, ...style }}>
      <style>{AMBIENT_CSS}</style>
      {scene.flatMap(({ kind, count }, g) =>
        Array.from({ length: count }, (_, i) => <Particle key={`${kind}-${i}`} kind={kind} i={i + g * 100} scale={scale} />),
      )}
    </div>
  );
}

function Particle({ kind, i, scale }: { kind: Kind; i: number; scale: number }) {
  const r = (salt: number) => rnd(i, salt);
  const left = `${(r(1) * 100).toFixed(2)}%`;
  const s = (px: number) => Math.round(px * scale * 10) / 10;
  const timing = (min: number, max: number): React.CSSProperties => {
    const dur = min + r(2) * (max - min);
    // Negative Verzögerung: Beim Einblenden ist die Szene schon voll, nichts startet gleichzeitig.
    return { animationDuration: `${dur.toFixed(2)}s`, animationDelay: `${(-r(3) * dur).toFixed(2)}s` };
  };
  const drift = (px: number) => ({ "--dx": `${Math.round((r(4) - 0.5) * px * scale)}px` }) as React.CSSProperties;

  switch (kind) {
    case "snow": {
      const size = s(3 + r(5) * 6);
      return <span className="oma-amb oma-amb-fall" style={{ left, width: size, height: size, borderRadius: 999, background: "#fff", opacity: 0.45 + r(6) * 0.5, filter: size > 6 ? "blur(0.6px)" : undefined, ...drift(160), ...timing(9, 18) }} />;
    }
    case "confetti":
      return (
        <span
          className="oma-amb oma-amb-fall oma-amb-tumble"
          style={{ left, width: s(8 + r(5) * 6), height: s(12 + r(6) * 8), borderRadius: 2, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length], ...drift(240), ...timing(7, 13) }}
        />
      );
    case "balloon":
      return (
        <span
          className="oma-amb oma-amb-rise"
          style={{ left, width: s(44), height: s(74), background: CONFETTI_COLORS[(i + 2) % CONFETTI_COLORS.length], ...maskStyle(SHAPES.balloon), ["--o" as string]: 0.9, ...drift(200), ...timing(14, 22) }}
        />
      );
    case "heart": {
      const size = s(18 + r(5) * 26);
      return <span className="oma-amb oma-amb-rise" style={{ left, width: size, height: size, background: "var(--oma-accent, #ff8fa3)", ...maskStyle(SHAPES.heart), ["--o" as string]: 0.35 + r(6) * 0.45, ...drift(180), ...timing(12, 20) }} />;
    }
    case "sparkle": {
      const size = s(10 + r(5) * 22);
      return (
        <span
          className="oma-amb oma-amb-twinkle"
          style={{ left, top: `${(r(7) * 100).toFixed(2)}%`, width: size, height: size, background: i % 3 === 0 ? "var(--oma-accent2, #f3e5ab)" : "var(--oma-accent, #d4af37)", ...maskStyle(SHAPES.sparkle), ...timing(2.6, 5.5) }}
        />
      );
    }
    case "xp":
      return (
        <span
          className="oma-amb oma-amb-rise"
          style={{
            left, padding: `${s(5)}px ${s(14)}px`, borderRadius: 999, fontSize: s(18 + r(5) * 10), fontWeight: 800, whiteSpace: "nowrap",
            background: "var(--oma-accent, #b6f23a)", color: "#1a2a00", boxShadow: "0 4px 0 rgba(0,0,0,0.35)",
            ["--o" as string]: 0.85, ...drift(120), ...timing(10, 16),
          }}
        >
          +{[10, 20, 25, 50, 5][i % 5]} XP
        </span>
      );
    case "piece": {
      const p = BLOCK_PIECES[i % BLOCK_PIECES.length];
      const cellPx = s(22 + r(5) * 14);
      return (
        <span
          className="oma-amb oma-amb-fall oma-amb-steps"
          style={{ left, width: p.w * cellPx, height: p.h * cellPx, background: `${p.url} center / contain no-repeat`, opacity: 0.55 + r(6) * 0.35, rotate: `${(i % 4) * 90}deg`, ...timing(11, 19) }}
        />
      );
    }
    case "bokeh": {
      const size = s(60 + r(5) * 120);
      return (
        <span
          className="oma-amb oma-amb-rise"
          style={{ left, width: size, height: size, borderRadius: 999, background: `radial-gradient(circle, ${i % 2 ? "rgba(var(--oma-accent2-rgb, 196,163,255),0.3)" : "rgba(var(--oma-accent-rgb, 94,234,212),0.35)"}, transparent 70%)`, ["--o" as string]: 0.5 + r(6) * 0.4, ...drift(140), ...timing(22, 34) }}
        />
      );
    }
    case "glow": {
      const size = s(4 + r(5) * 6);
      const color = i % 2 ? "var(--oma-accent2, #67e8f9)" : "var(--oma-accent, #f472b6)";
      return <span className="oma-amb oma-amb-rise" style={{ left, width: size, height: size, borderRadius: 999, background: color, boxShadow: `0 0 ${s(10)}px ${s(3)}px ${color}`, ["--o" as string]: 0.45 + r(6) * 0.45, ...drift(100), ...timing(12, 22) }} />;
    }
    case "flash": {
      const size = s(14 + r(5) * 18);
      return (
        <span
          className="oma-amb oma-amb-flash"
          style={{ left, top: `${(45 + r(7) * 50).toFixed(2)}%`, width: size, height: size, borderRadius: 999, background: "radial-gradient(circle, #fff 0 25%, rgba(255,255,255,0.4) 45%, transparent 70%)", ...timing(3, 9) }}
        />
      );
    }
    case "pixel": {
      const size = s([8, 12, 16][i % 3]);
      return (
        <span
          className="oma-amb oma-amb-rise oma-amb-steps"
          style={{ left, width: size, height: size, background: i % 3 === 1 ? "var(--oma-accent2, #fb7185)" : "var(--oma-accent, #facc15)", ["--o" as string]: 0.4 + r(6) * 0.4, ...timing(14, 24) }}
        />
      );
    }
    case "bar":
      return (
        <span
          className="oma-amb oma-amb-bar"
          style={{
            left: `${(r(1) * 70).toFixed(2)}%`, top: `${(r(7) * 100).toFixed(2)}%`, width: s(120 + r(5) * 380), height: s(3 + r(6) * 10),
            background: i % 2 ? "rgba(var(--oma-accent2-rgb, 196,163,255),0.5)" : "rgba(var(--oma-accent-rgb, 94,234,212),0.45)", mixBlendMode: "screen", ...timing(4, 10),
          }}
        />
      );
    case "star": {
      const size = s(2 + r(5) * 3);
      return (
        <span
          className="oma-amb oma-amb-twinkle"
          style={{ left, top: `${(r(7) * 55).toFixed(2)}%`, width: size, height: size, borderRadius: 999, background: "#fff", boxShadow: `0 0 ${s(6)}px rgba(255,255,255,0.8)`, ...timing(2.5, 6) }}
        />
      );
    }
    case "streak":
      return (
        <span
          className="oma-amb oma-amb-streak"
          style={{
            top: `${(r(7) * 100).toFixed(2)}%`, width: s(140 + r(5) * 220), height: s(2 + r(6) * 2),
            background: "linear-gradient(90deg, transparent, var(--oma-accent, #ff6a13))", opacity: 0.35 + r(8) * 0.5, ...timing(2.2, 5),
          }}
        />
      );
  }
}

function maskStyle(url: string): React.CSSProperties {
  return { WebkitMask: `${url} center / contain no-repeat`, mask: `${url} center / contain no-repeat` };
}

const AMBIENT_CSS = `
  .oma-amb { position: absolute; top: 0; display: block; animation-timing-function: linear; animation-iteration-count: infinite; will-change: transform; }
  .oma-amb-fall { animation-name: oma-amb-fall; }
  .oma-amb-tumble { animation-name: oma-amb-fall, oma-amb-tumble; }
  .oma-amb-steps { animation-timing-function: steps(24, end); }
  .oma-amb-rise { animation-name: oma-amb-rise; }
  .oma-amb-twinkle { animation-name: oma-amb-twinkle; animation-timing-function: ease-in-out; }
  .oma-amb-streak { left: 0; animation-name: oma-amb-streak; animation-timing-function: cubic-bezier(.5,0,.5,1); }
  @keyframes oma-amb-fall {
    from { transform: translate3d(0, -120px, 0) rotate(0deg); }
    to   { transform: translate3d(var(--dx, 0px), calc(var(--amb-h) + 40px), 0) rotate(var(--rot, 0deg)); }
  }
  @keyframes oma-amb-tumble { from { rotate: x 0deg; } to { rotate: x 1080deg; } }
  @keyframes oma-amb-rise {
    0%   { transform: translate3d(0, calc(var(--amb-h) + 40px), 0); opacity: 0; }
    10%  { opacity: var(--o, 0.8); }
    85%  { opacity: var(--o, 0.8); }
    100% { transform: translate3d(var(--dx, 0px), -140px, 0); opacity: 0; }
  }
  @keyframes oma-amb-twinkle {
    0%, 100% { transform: scale(0) rotate(0deg); opacity: 0; }
    50%      { transform: scale(1) rotate(45deg); opacity: 1; }
  }
  @keyframes oma-amb-streak {
    from { transform: translate3d(-400px, 60px, 0) rotate(-12deg); }
    to   { transform: translate3d(calc(var(--amb-w) + 100px), -60px, 0) rotate(-12deg); }
  }
  .oma-amb-flash { animation-name: oma-amb-flash; animation-timing-function: ease-out; opacity: 0; }
  .oma-amb-bar { animation-name: oma-amb-bar; animation-timing-function: steps(1, end); opacity: 0; }
  @keyframes oma-amb-flash { 0%, 90% { opacity: 0; transform: scale(0.4); } 93% { opacity: 1; transform: scale(1.3); } 100% { opacity: 0; transform: scale(0.8); } }
  @keyframes oma-amb-bar { 0%, 92% { opacity: 0; transform: none; } 93% { opacity: 1; transform: translateX(-30px); } 95% { opacity: 0.7; transform: translateX(24px); } 97%, 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .oma-amb { animation: none !important; opacity: 0 !important; } }
`;
