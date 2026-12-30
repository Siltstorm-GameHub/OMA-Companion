/* eslint-disable @next/next/no-img-element -- wird auch von Satori (next/og) gerendert */
import { type CSSProperties, type ReactNode } from "react";

/** Zeichenbausteine für LookCanvas (OMA Stories) und SeriesCanvas (Social-Media-Redaktion): laufen in der App und in Satori. */

/** Kasten mit display:flex — Satori verlangt das überall */
export function Box({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  return <div style={{ display: "flex", ...style }}>{children}</div>;
}
export const Col = ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => <Box style={{ flexDirection: "column", ...style }}>{children}</Box>;
export const At = ({ x, y, w, h, rot, children, style }: { x: number; y: number; w: number; h?: number; rot?: number; children?: ReactNode; style?: CSSProperties }) => (
  <Box style={{ position: "absolute", left: x, top: y, width: w, ...(h === undefined ? {} : { height: h }), ...(rot ? { transform: `rotate(${rot}deg)` } : {}), ...style }}>{children}</Box>
);
export const Pic = ({ src, w, h, style }: { src: string; w: number; h: number; style?: CSSProperties }) => (
  <img src={src} alt="" width={Math.round(w)} height={Math.round(h)} style={{ width: Math.round(w), height: Math.round(h), objectFit: "cover", flexShrink: 0, ...style }} />
);

/**
 * Unser Logo auf weißer Scheibe. Das Logo bleibt immer unverändert: nichts davor, nichts daran, kein Beschnitt.
 * Seine Pinselstriche reichen über den Kreis hinaus, darum liegt es verkleinert in der Scheibe.
 */
export const LogoDisc = ({ src, size, style }: { src: string; size: number; style?: CSSProperties }) => (
  <div style={{ display: "flex", width: size, height: size, borderRadius: size / 2, background: "#ffffff", alignItems: "center", justifyContent: "center", flexShrink: 0, ...style }}><Pic src={src} w={size * 0.84} h={size * 0.84} /></div>
);

/** Zackenstern als Vektor */
export function Burst({ w, h, fill, stroke, points = 16, inner = 0.76, line = 10 }: { w: number; h: number; fill: string; stroke?: string; points?: number; inner?: number; line?: number }) {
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

/** Rasterpunkte: runde Striche der Länge null, das zeichnen Browser und Bildexport gleich */
export function Panel({ w, h, fill, children }: { w: number; h: number; fill: string; children?: ReactNode }) {
  const iw = Math.round(w - 20), ih = Math.round(h - 20);
  const rows = Array.from({ length: Math.ceil(ih / 30) }, (_, i) => `M14 ${14 + i * 30}H${iw}`).join("");
  return (
    <Box style={{ position: "relative", width: w, height: h, border: `10px solid #111111`, background: fill, overflow: "hidden" }}>
      <svg width={iw} height={ih} viewBox={`0 0 ${iw} ${ih}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={rows} stroke="#000000" strokeOpacity={0.14} strokeWidth={14} strokeLinecap="round" strokeDasharray="0.01 30" fill="none" />
      </svg>
      <Box style={{ position: "relative", width: iw, height: ih, alignItems: "center", justifyContent: "center" }}>{children}</Box>
    </Box>
  );
}
