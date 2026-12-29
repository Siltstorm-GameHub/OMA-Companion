/* eslint-disable @next/next/no-img-element -- Satori rendert kein next/image */
import type { ReactNode } from "react";
import { BRAND, BRAND_NAME } from "@/lib/brand";
import { cardLayout, SHARE_FORMATS, type ShareFormat } from "./kinds";

/**
 * Gemeinsamer Rahmen aller Share-Karten (Satori — Regeln siehe Kopf von lib/og.tsx: nur Flexbox,
 * jedes Element mit mehreren Kindern braucht display:flex, keine CSS-Variablen).
 *
 * Aufbau: Marken-Verlauf mit Akzent-Leuchten · Kopf (Logo, Wortmarke, Kicker) · Inhalt ·
 * Fuß mit QR-Code und Kurzlink. Kopf und Fuß liegen in Storys innerhalb der sicheren Zone.
 */

export interface FrameProps {
  format:   ShareFormat;
  logo:     string;
  qr:       string | null;
  link:     string;
  /** Kleine Zeile über dem Inhalt, z.B. "ICH BIN DABEI". */
  kicker:   string;
  /** Leuchtfarbe der Karte (Spielart-/Pokalfarbe), Standard Teal. */
  accent?:  string;
  /** Hintergrundbild (Cover), wird abgedunkelt. */
  backdrop?: string | null;
  /** Aufforderung neben dem QR-Code. */
  cta?:     string;
  children: ReactNode;
}

export function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function ShareFrame({ format, logo, qr, link, kicker, accent = BRAND.teal, backdrop, cta = "Mach mit in der Community", children }: FrameProps) {
  const f = SHARE_FORMATS[format];
  // Hintergrund über das ganze Bild, Kopf, Inhalt und Fuß im sicheren Bereich
  const tall = format !== "post";
  const layout = cardLayout(format);
  const story = layout.format === "story";
  const inner = SHARE_FORMATS[layout.format];
  return (
    <div style={{
      width: f.width, height: f.height, display: "flex", flexDirection: "column", position: "relative",
      background: `linear-gradient(160deg, ${BRAND.coverFrom} 0%, #0f0d1c 55%, ${BRAND.coverTo} 100%)`,
      fontFamily: "sans-serif", color: BRAND.text,
    }}>
      {backdrop && (
        <img src={backdrop} alt="" width={f.width} height={tall ? 1100 : 760}
          style={{ position: "absolute", top: 0, left: 0, width: f.width, height: tall ? 1100 : 760, objectFit: "cover", opacity: 0.42 }} />
      )}
      {backdrop && (
        <div style={{
          position: "absolute", top: 0, left: 0, width: f.width, height: tall ? 1100 : 760, display: "flex",
          background: `linear-gradient(to bottom, rgba(6,8,15,0.35) 0%, rgba(6,8,15,0.55) 45%, ${BRAND.coverFrom} 100%)`,
        }} />
      )}
      {/* Akzent-Leuchten */}
      <div style={{
        position: "absolute", top: tall ? 520 : 300, left: -240, width: 900, height: 900, display: "flex", borderRadius: 450,
        background: `radial-gradient(circle, ${hexA(accent, 0.30)} 0%, ${hexA(accent, 0)} 70%)`,
      }} />
      <div style={{
        position: "absolute", top: tall ? 1100 : 760, right: -300, width: 800, height: 800, display: "flex", borderRadius: 400,
        background: `radial-gradient(circle, rgba(139,32,32,0.30) 0%, rgba(139,32,32,0) 70%)`,
      }} />
      <div style={{ position: "absolute", top: 0, left: 0, width: f.width, height: 8, display: "flex",
        background: `linear-gradient(to right, ${hexA(accent, 0)}, ${accent}, rgba(139,32,32,0.9), rgba(139,32,32,0))` }} />

      {/* Satori verkleinert um die Mitte, darum der halbe Unterschied als Ausgleich */}
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", width: inner.width, height: inner.height,
        left: layout.x - (inner.width * (1 - layout.scale)) / 2, top: layout.y - (inner.height * (1 - layout.scale)) / 2,
        ...(layout.scale === 1 ? {} : { transform: `scale(${layout.scale})` }) }}>
      {/* Kopf */}
      <div style={{ display: "flex", alignItems: "center", gap: 22, padding: `${inner.safeTop + (story ? 10 : 0)}px 80px 0` }}>
        <img src={logo} width={84} height={84} alt="" style={{ borderRadius: 20 }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 800, letterSpacing: 5, textTransform: "uppercase" }}>{BRAND_NAME}</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 6, color: accent, marginTop: 4 }}>{kicker}</div>
        </div>
      </div>

      {/* Inhalt */}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", padding: "40px 80px", overflow: "hidden" }}>
        {children}
      </div>

      {/* Fuß: QR + Link */}
      <div style={{ display: "flex", alignItems: "center", gap: 32, margin: `0 80px ${inner.safeBottom + (story ? 20 : 0)}px`,
        padding: 24, borderRadius: 32, background: "rgba(255,255,255,0.06)", border: "2px solid rgba(255,255,255,0.10)" }}>
        {qr && <img src={qr} width={story ? 190 : 150} height={story ? 190 : 150} alt="" style={{ borderRadius: 18 }} />}
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: story ? 36 : 32, fontWeight: 800 }}>{cta}</div>
          <div style={{ display: "flex", fontSize: story ? 26 : 24, color: BRAND.textDim, marginTop: 10 }}>{link}</div>
        </div>
      </div>
      </div>
    </div>
  );
}

/** Kürzt Text hart (Satori bricht um, aber zu lange Titel sprengen das Layout). */
export function cut(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export function Avatar({ src, name, size, ring = BRAND.teal }: { src: string | null; name: string; size: number; ring?: string }) {
  return src ? (
    <img src={src} width={size} height={size} alt="" style={{ width: size, height: size, borderRadius: size / 2, border: `${Math.max(3, size / 24)}px solid ${ring}`, objectFit: "cover" }} />
  ) : (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size / 2,
      background: "rgba(255,255,255,0.08)", border: `${Math.max(3, size / 24)}px solid ${ring}`,
      fontSize: size * 0.42, fontWeight: 800, color: "rgba(255,255,255,0.85)",
    }}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function StatTile({ value, label, accent = BRAND.tealLight }: { value: string; label: string; accent?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "26px 28px", borderRadius: 28,
      background: "rgba(255,255,255,0.06)", border: "2px solid rgba(255,255,255,0.10)" }}>
      <div style={{ display: "flex", fontSize: 64, fontWeight: 800, color: accent, lineHeight: 1 }}>{value}</div>
      <div style={{ display: "flex", fontSize: 26, color: BRAND.textDim, marginTop: 12 }}>{label}</div>
    </div>
  );
}

export function Pill({ text, color = BRAND.tealLight }: { text: string; color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "12px 26px", borderRadius: 999, fontSize: 28, fontWeight: 700,
      color, background: hexA(color.startsWith("#") ? color : BRAND.teal, 0.14), border: `2px solid ${hexA(color.startsWith("#") ? color : BRAND.teal, 0.45)}` }}>
      {text}
    </div>
  );
}

/** Ranglisten-Zeile (Reihe, Ergebnis). */
export function RankRow({ place, name, avatar, value, highlight }: { place: number; name: string; avatar: string | null; value?: string; highlight?: boolean }) {
  const medal = place === 1 ? "#fbbf24" : place === 2 ? "#d1d5db" : place === 3 ? "#d97706" : BRAND.textDim;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24, padding: "12px 24px", borderRadius: 24,
      background: highlight ? "rgba(20,184,166,0.16)" : "rgba(255,255,255,0.05)",
      border: `2px solid ${highlight ? "rgba(45,212,191,0.55)" : "rgba(255,255,255,0.08)"}` }}>
      <div style={{ display: "flex", width: 56, fontSize: 38, fontWeight: 800, color: medal, justifyContent: "center" }}>{place}</div>
      <Avatar src={avatar} name={name} size={68} ring={medal} />
      <div style={{ display: "flex", flex: 1, fontSize: 34, fontWeight: 700 }}>{cut(name, 20)}</div>
      {value && <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: BRAND.tealLight }}>{value}</div>}
    </div>
  );
}

export function Headline({ text, size = 92 }: { text: string; size?: number }) {
  return <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{text}</div>;
}

export function Sub({ text, color = BRAND.textDim, size = 36 }: { text: string; color?: string; size?: number }) {
  return <div style={{ display: "flex", fontSize: size, color, marginTop: 14, lineHeight: 1.3 }}>{text}</div>;
}
