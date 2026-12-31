"use client";

/**
 * Rahmen-Ebene des Streamer-Overlays (siehe frames.ts): Kamera-Rahmen, Namensbanner und Social-Leiste.
 * Liegt über dem Szenen-Inhalt und unter den Twitch-Kacheln. Farben und Ecken kommen aus dem Design
 * (theme.ts) — ein Stilwechsel färbt die Rahmen mit um.
 */
import RankedAvatar from "@/components/RankedAvatar";
import SceneLayout from "./SceneLayout";
import { TickerTile, TopEdge, TwitchGlyph } from "./tiles";
import { useRotatingIndex } from "./motion";
import { THEME_VARS, accentA } from "./theme";
import {
  FRAME_ELEMENT_KEYS, SOCIAL_PLATFORMS, cameraSize, frameElementSize, isGreenscreen,
  type CameraStyle, type FrameConfig, type FrameElementKey, type SocialLink,
} from "./frames";
import { displayName, type OverlayLayout, type OverlayStreamer } from "./types";

const ellipsis: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

export function FrameLayer({ layout, config, streamer, scene }: {
  layout: OverlayLayout<FrameElementKey>; config: FrameConfig; streamer: OverlayStreamer;
  /** Szene der Ebene — die Kamera kann je Szene freigestellt sein. */
  scene: "game" | "pause";
}) {
  // Ohne Rahmen-Daten (z.B. kurz nach einem Update von einem älteren Server) einfach nichts zeigen.
  if (!layout || !config || Object.keys(layout.elements).length === 0) return null;
  const sizes = frameElementSize(config.aspect);
  return (
    <SceneLayout
      layout={layout}
      layer={scene === "pause" ? "pauseFrames" : "frames"}
      order={FRAME_ELEMENT_KEYS}
      render={key => {
        switch (key) {
          case "camera": {
            const { width, height } = cameraSize(layout.elements.camera!, config.aspect);
            return isGreenscreen(config, scene)
              ? <GreenscreenFloor width={width} height={height} />
              : <CameraFrame width={width} height={height} variant={config.style} />;
          }
          case "nameplate":
            return <Nameplate streamer={streamer} sub={config.nameSub} size={sizes.nameplate} />;
          case "socials":
            return config.socials.length ? <SocialBar socials={config.socials} size={sizes.socials} /> : null;
        }
      }}
    />
  );
}

/** Innen durchsichtiger Rahmen — die Kamera liegt in OBS darunter. */
export function CameraFrame({ width, height, variant }: { width: number; height: number; variant: CameraStyle }) {
  const box: React.CSSProperties = { position: "relative", width, height, boxSizing: "border-box", pointerEvents: "none" };
  if (variant === "corners") {
    const arm = Math.max(28, Math.round(Math.min(width, height) * 0.12));
    const corner = (pos: React.CSSProperties, sides: string): React.CSSProperties => ({
      position: "absolute", width: arm, height: arm, ...pos,
      borderColor: THEME_VARS.accent, borderStyle: "solid", borderWidth: sides,
      filter: `drop-shadow(0 0 6px ${accentA(0.5)})`,
    });
    return (
      <div style={box}>
        <span style={corner({ top: 0, left: 0 }, "4px 0 0 4px")} />
        <span style={corner({ top: 0, right: 0 }, "4px 4px 0 0")} />
        <span style={corner({ bottom: 0, left: 0 }, "0 0 4px 4px")} />
        <span style={corner({ bottom: 0, right: 0 }, "0 4px 4px 0")} />
      </div>
    );
  }
  const styles: Record<Exclude<CameraStyle, "corners">, React.CSSProperties> = {
    theme: { border: `3px solid ${accentA(0.85)}`, boxShadow: THEME_VARS.shadow },
    glow: { border: `2px solid ${THEME_VARS.accent}`, boxShadow: `0 0 26px ${accentA(0.6)}, inset 0 0 22px ${accentA(0.35)}` },
    clean: { border: "2px solid rgba(255,255,255,0.85)", boxShadow: "0 8px 30px rgba(0,0,0,0.35)" },
  };
  return (
    <div style={{ ...box, ...styles[variant], borderRadius: THEME_VARS.radiusLg, clipPath: variant === "theme" ? THEME_VARS.clip : undefined, overflow: "hidden" }}>
      {variant === "theme" && <TopEdge radius={THEME_VARS.radiusLg} />}
    </div>
  );
}

/**
 * Greenscreen bzw. freigestellte Kamera: kein Kasten, nur ein leuchtender „Boden“ in der Stilfarbe
 * unter der Person — sie steht frei über dem Bild. Die Kamera liegt in OBS ÜBER dem Overlay.
 */
export function GreenscreenFloor({ width, height }: { width: number; height: number }) {
  return (
    <div style={{ position: "relative", width, height, pointerEvents: "none" }}>
      <div style={{
        position: "absolute", left: "-6%", right: "-6%", bottom: 0, height: Math.round(height * 0.4),
        background: `radial-gradient(ellipse at 50% 100%, ${accentA(0.55)} 0%, ${accentA(0.18)} 40%, transparent 70%)`,
      }} />
      <div style={{
        position: "absolute", left: "4%", right: "4%", bottom: 0, height: 5, borderRadius: 999,
        background: `linear-gradient(90deg, transparent, ${THEME_VARS.accent} 20%, ${THEME_VARS.accent2} 80%, transparent)`,
        boxShadow: `0 0 18px ${accentA(0.7)}`,
      }} />
    </div>
  );
}

export function Nameplate({ streamer, sub, size }: { streamer: OverlayStreamer; sub: string | null; size: { width: number; height: number } }) {
  const name = displayName(streamer);
  const second = sub ?? (streamer.twitchLogin ? `twitch.tv/${streamer.twitchLogin}` : "Old Masters Ally");
  return (
    <TickerTile bodyStyle={{ width: size.width, height: size.height, padding: "0 20px", gap: 14 }}>
      <RankedAvatar userId={streamer.id} src={streamer.image} alt={name} size={48} />
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: "#fff", ...ellipsis }}>{name}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 600, color: THEME_VARS.accent2, ...ellipsis }}>
          {!sub && streamer.twitchLogin && <TwitchGlyph size={14} />}
          {second}
        </span>
      </div>
    </TickerTile>
  );
}

export function SocialBar({ socials, size }: { socials: SocialLink[]; size: { width: number; height: number } }) {
  const { index, fadeIn } = useRotatingIndex(socials.length, socials.map(s => `${s.platform}:${s.handle}`).join("|"), 6, true, false);
  const item = socials[index];
  const platform = SOCIAL_PLATFORMS.find(p => p.key === item.platform)!;
  return (
    <TickerTile bodyStyle={{ width: size.width, height: size.height, padding: "0 18px", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, opacity: fadeIn ? 1 : 0, transform: fadeIn ? "none" : "translateY(6px)", transition: "opacity 250ms ease, transform 250ms ease" }}>
        <span
          style={{
            display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, padding: "4px 10px", borderRadius: 999,
            fontSize: 13, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
            background: `${platform.color}26`, border: `1px solid ${platform.color}66`, color: platform.color,
          }}
        >
          {item.platform === "twitch" ? <TwitchGlyph size={14} /> : <span style={{ width: 8, height: 8, borderRadius: 999, background: platform.color }} />}
          {platform.label}
        </span>
        <span style={{ fontSize: 19, fontWeight: 700, color: "#fff", ...ellipsis }}>{item.handle}</span>
      </div>
    </TickerTile>
  );
}

/** Maske für Vollbild-Hintergründe: schneidet das Kamera-Rechteck heraus, damit die Kamera-Quelle
 *  darunter in OBS sichtbar bleibt. */
export function cameraHoleMask(hole: { x: number; y: number; width: number; height: number } | null): React.CSSProperties {
  if (!hole) return {};
  const image = "linear-gradient(#000, #000), linear-gradient(#000, #000)";
  const sizeVal = `100% 100%, ${hole.width}px ${hole.height}px`;
  const position = `0 0, ${hole.x}px ${hole.y}px`;
  return {
    WebkitMaskImage: image, WebkitMaskSize: sizeVal, WebkitMaskPosition: position, WebkitMaskRepeat: "no-repeat", WebkitMaskComposite: "xor",
    maskImage: image, maskSize: sizeVal, maskPosition: position, maskRepeat: "no-repeat", maskComposite: "exclude",
  };
}
