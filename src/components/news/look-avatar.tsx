/* eslint-disable @next/next/no-img-element -- wird auch von Satori (next/og) gerendert */
import type { CSSProperties } from "react";
import { getCosmeticOf } from "@/lib/cosmetics/catalog";
import type { NewsLook, NewsPerson } from "@/lib/news/types";

/**
 * Profilbild mit Profildesign (Rahmen + Aura) als stehendes Bild — Satori-tauglich (nur Inline-Styles,
 * Verläufe und Schatten). Genutzt von Folienbildern, Video-Export und Teilen-Karten. In der App selbst
 * zeichnet ScaledSlide stattdessen den animierten RankRing.
 */

export function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h)) return `rgba(255,255,255,${alpha})`;
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Ringbreite passend zur Avatargröße */
export function ringWidth(size: number): number {
  return Math.max(4, Math.round(size / 22));
}

/** Leuchten der Aura als Schatten (statisch). */
function auraShadow(look: NewsLook | undefined, size: number): string | undefined {
  const aura = getCosmeticOf(look?.aura, "aura");
  if (!aura) return undefined;
  const r = Math.round(size * 0.28);
  const c2 = aura.color2 ?? aura.color;
  return `0 0 ${r}px ${Math.round(size * 0.06)}px ${hexA(aura.color, 0.7)}, 0 0 ${r * 2}px ${Math.round(size * 0.1)}px ${hexA(c2, 0.35)}`;
}

/** Name in Namensfarbe: Verlauf als Text-Clip (DOM) bzw. Grundfarbe (Satori). */
export function nameStyle(look: NewsLook | undefined, satori: boolean): CSSProperties {
  const c = getCosmeticOf(look?.nameColor, "nameColor");
  if (!c) return {};
  if (c.gradient && !satori) {
    return { backgroundImage: c.gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" };
  }
  return { color: c.color };
}

/** Titel unter dem Namen (Text + Farbe), sonst null. */
export function lookTitle(look: NewsLook | undefined): { text: string; color: string } | null {
  const t = getCosmeticOf(look?.title, "title");
  if (!t) return null;
  return { text: t.jobBadge ? `Community-Job · ${({ silver: "Silber", gold: "Gold", platinum: "Platin" } as const)[t.jobBadge]}` : t.text, color: t.color };
}

export function StaticLookAvatar({ person, size, ring }: { person: NewsPerson; size: number; ring: string }) {
  const frame = getCosmeticOf(person.look?.frame, "frame");
  const w = ringWidth(size);
  const inner = size - w * 2;
  const background = frame
    ? `linear-gradient(135deg, ${frame.colors[1]} 0%, ${frame.colors[2]} 45%, ${frame.colors[0]} 100%)`
    : ring;
  const shadows = [
    frame && frame.glow ? `0 0 ${Math.round(frame.glow * size / 60)}px ${hexA(frame.colors[2], 0.6)}` : null,
    auraShadow(person.look, size) ?? null,
  ].filter(Boolean).join(", ");
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size / 2,
      flexShrink: 0, background, ...(shadows ? { boxShadow: shadows } : {}),
    }}>
      {person.image ? (
        <img src={person.image} alt="" width={inner} height={inner}
          style={{ width: inner, height: inner, borderRadius: inner / 2, objectFit: "cover", border: "3px solid #06080f" }} />
      ) : (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center", width: inner, height: inner, borderRadius: inner / 2,
          background: "#141a2a", border: "3px solid #06080f", fontSize: Math.round(size * 0.42), fontWeight: 800, color: "rgba(255,255,255,0.85)",
        }}>
          {person.name.slice(0, 1).toUpperCase()}
        </div>
      )}
    </div>
  );
}
