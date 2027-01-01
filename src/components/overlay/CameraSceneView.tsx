"use client";

import { overlayChatChannels } from "./communityChat";
import { MessageSquare } from "@/components/icons";
import { useMultiChat } from "@/components/watch/useMultiChat";
import { CHANNEL_COLORS } from "@/lib/twitch-irc";
import { OverlayStage } from "./EventOverlayView";
import PauseBackground from "./PauseBackground";
import { resolvePauseBackground } from "./pauseBackgrounds";
import SkinAmbient from "./SkinAmbient";
import { RotatingStack, pauseWidgetRenderer } from "./PauseView";
import { useLogoInfo } from "./logoInfo";
import { GreenscreenFloor, SocialBar, cameraHoleMask } from "./FrameTiles";
import { isGreenscreen } from "./frames";
import { ChatLine } from "./OverlayChatClient";
import { LastFollowerTile, LastSubTile, FollowGoalTile } from "./TwitchTiles";
import { IdentityFlipTile, TopEdge, tileChrome } from "./tiles";
import { THEME_VARS, accentA, DEFAULT_THEME, themeSkin } from "./theme";
import { CAMERA_SIDE, CAMERA_SLOTS, cameraWidgetsInSlot, cameraSceneRect, type CameraScene } from "./sceneLayouts";
import { TILE_WIDTH, displayName, type StreamerOverlayPayload } from "./types";

/**
 * Kamera-Szene des festen Streamer-Links — für Momente ohne Gameplay (Just Chatting, Begrüßung,
 * Gespräch). Feste Plätze (sceneLayouts.ts):
 *   - solo: großer 16:9-Rahmen mittig, darunter Name, Twitch-Leiste und Socials.
 *   - info: Kamera links, rechts zwei Plätze für die Widgets der Pause, darunter die Leiste.
 *   - chat: wie info, rechts aber der Twitch-Chat im Stil-Rahmen (im OMA Hub Studio nur der Rahmen für dessen Multichat).
 * Hintergrund ist der gewählte Pausen-Hintergrund.
 *
 * Ohne Greenscreen ist die Kamera-Fläche ausgespart: Die Kamera liegt in OBS UNTER dem Overlay.
 * Mit Greenscreen liegt sie DARÜBER — „im Rahmen“ (Hintergrund bleibt sichtbar, leicht abgedunkelt)
 * oder „frei stehend“ (kein Rahmen, unten bündig, leuchtender Boden).
 */
export default function CameraSceneView({ payload }: { payload: StreamerOverlayPayload }) {
  const { lite, streamer } = payload;
  const scene = payload.cameraScene;
  const frames = payload.frames;
  const greenscreen = isGreenscreen(frames, "camera");
  const free = greenscreen && scene.greenscreenLook === "free";
  const rect = cameraSceneRect(scene.variant, free);
  const hole = greenscreen ? null : rect;
  const pad = BEZEL;

  // Leiste: Name, Twitch, Socials — ohne Greenscreen-frei unter der Kamera, frei stehend darüber.
  const solo = scene.variant === "solo";
  const bar = (
    <CameraBar payload={payload} scene={scene} width={rect.width} spread={solo} />
  );
  const barTop = free ? (solo ? 48 : CAMERA_SIDE.y) : rect.y + rect.height + pad + (solo ? 20 : 26);

  return (
    <OverlayStage lite={lite}>
      <PauseBackground backgroundKey={resolvePauseBackground(payload.pauseBackground, payload.theme?.preset)} lite={lite} hole={hole} />
      <SkinAmbient skin={themeSkin(payload.theme ?? DEFAULT_THEME)} lite={lite} style={cameraHoleMask(hole)} />

      {free
        ? <div style={{ position: "absolute", left: rect.x, top: rect.y }}><GreenscreenFloor width={rect.width} height={rect.height} /></div>
        : <Bezel rect={rect} pad={pad} greenscreen={greenscreen} />}

      <div style={{ position: "absolute", left: rect.x, top: barTop, width: rect.width }}>{bar}</div>

      {scene.variant === "info" && <InfoColumn payload={payload} scene={scene} />}
      {scene.variant === "chat" && (payload.studioChat === undefined ? <ChatColumn payload={payload} /> : payload.studioChat && <ChatFrame />)}

      {/* Ohne alles rechts (z. B. „info“ ohne Inhalt) wenigstens den Kanal zeigen. */}
      {(scene.variant === "info" ? !hasInfo(payload, scene) : scene.variant === "chat" && payload.studioChat === false) && (
        <div style={{ position: "absolute", left: CAMERA_SIDE.x, top: CAMERA_SIDE.y, width: CAMERA_SIDE.width, height: CAMERA_SIDE.height, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 26, fontWeight: 700, color: THEME_VARS.accent2 }}>{streamer.twitchLogin ?? displayName(streamer)}</span>
        </div>
      )}
    </OverlayStage>
  );
}

/** Rahmenbreite um die Kamera (px). */
const BEZEL = 18;

/**
 * Großer Rahmen im Stil: Kachel-Optik (Fläche, Kante, Verzierungen des Stils) als breiter Rand um die
 * Kamera; die Kamera-Fläche selbst ist ausgeschnitten. Mit Greenscreen liegt dort eine leichte
 * Abdunklung über dem Hintergrund, damit die Person sich abhebt.
 */
function Bezel({ rect, pad, greenscreen }: { rect: { x: number; y: number; width: number; height: number }; pad: number; greenscreen: boolean }) {
  const outer = { width: rect.width + 2 * pad, height: rect.height + 2 * pad };
  return (
    <>
      {greenscreen && (
        <div style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.width, height: rect.height, background: "linear-gradient(180deg, rgba(0,0,0,0.18), rgba(0,0,0,0.42))" }} />
      )}
      <div data-oma-tile style={{
        position: "absolute", left: rect.x - pad, top: rect.y - pad, ...outer, boxSizing: "border-box", overflow: "hidden",
        ...tileChrome(0.86, "blur(20px) saturate(1.4)", THEME_VARS.radiusLg),
        ...cameraHoleMask({ x: pad, y: pad, width: rect.width, height: rect.height }),
      }}>
        <TopEdge radius={THEME_VARS.radiusLg} />
      </div>
      {/* Innere Leuchtkante direkt an der Kamera. */}
      <div style={{
        position: "absolute", left: rect.x - 2, top: rect.y - 2, width: rect.width + 4, height: rect.height + 4, boxSizing: "border-box",
        border: `2px solid ${accentA(0.75)}`, boxShadow: `0 0 22px ${accentA(0.35)}`, borderRadius: 6, pointerEvents: "none",
      }} />
      <Corners rect={rect} pad={pad} />
    </>
  );
}

/** Eckwinkel in der Akzentfarbe — machen den großen Rahmen auch bei schlichten Stilen markant. */
function Corners({ rect, pad }: { rect: { x: number; y: number; width: number; height: number }; pad: number }) {
  const arm = 64;
  const o = pad + 8;
  const c = (pos: React.CSSProperties, sides: string): React.CSSProperties => ({
    position: "absolute", width: arm, height: arm, ...pos, borderColor: THEME_VARS.accent, borderStyle: "solid", borderWidth: sides,
    filter: `drop-shadow(0 0 8px ${accentA(0.6)})`,
  });
  return (
    <>
      <span style={c({ left: rect.x - o, top: rect.y - o }, "5px 0 0 5px")} />
      <span style={c({ left: rect.x + rect.width + o - arm, top: rect.y - o }, "5px 5px 0 0")} />
      <span style={c({ left: rect.x - o, top: rect.y + rect.height + o - arm }, "0 0 5px 5px")} />
      <span style={c({ left: rect.x + rect.width + o - arm, top: rect.y + rect.height + o - arm }, "0 5px 5px 0")} />
    </>
  );
}

/** Name, Twitch (wechselnd: letzter Follower, letzter Sub, Ziel) und Socials in einer Reihe. */
function CameraBar({ payload, scene, width, spread }: { payload: StreamerOverlayPayload; scene: CameraScene; width: number; spread: boolean }) {
  const frames = payload.frames;
  const logo = useLogoInfo(payload);
  const twitch = payload.twitch?.connected ? payload.twitch : null;
  const twitchItems = !scene.twitch || !twitch ? [] : [
    twitch.lastFollower && { key: "lastFollower", node: <LastFollowerTile name={twitch.lastFollower.name} /> },
    twitch.lastSub && { key: "lastSub", node: <LastSubTile sub={twitch.lastSub} /> },
    twitch.followers != null && { key: "followGoal", node: <FollowGoalTile followers={twitch.followers} goal={twitch.followGoal} /> },
  ].filter(Boolean) as { key: string; node: React.ReactNode }[];
  const socials = scene.socials && frames?.socials.length ? frames.socials : null;
  const H = 90;
  // In den schmaleren Varianten teilen sich drei Bausteine die Kamerabreite.
  const nameW = spread ? 440 : 400;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: spread ? "space-between" : "flex-start", gap: 10, width, height: H }}>
      {scene.nameplate ? <IdentityFlipTile streamer={payload.streamer} info={logo} size={{ width: nameW, height: H }} /> : spread && <span />}
      {twitchItems.length > 0
        ? <RotatingStack items={twitchItems} rotateSeconds={8} lite={payload.lite} anchor="top" scale={1} style={{ position: "relative", width: TILE_WIDTH, height: H }} />
        : spread && <span />}
      {socials ? <SocialBar socials={socials} size={{ width: nameW, height: H }} /> : spread && <span />}
    </div>
  );
}

/** Rechte Spalte der Variante „info“: zwei Plätze, oben bündig und unten bündig. */
function InfoColumn({ payload, scene }: { payload: StreamerOverlayPayload; scene: CameraScene }) {
  const render = pauseWidgetRenderer(payload);
  const scale = CAMERA_SIDE.width / TILE_WIDTH;
  const half = Math.floor((CAMERA_SIDE.height - 24) / 2);
  return (
    <>
      {CAMERA_SLOTS.map(slot => {
        const items = cameraWidgetsInSlot(scene, slot).map(k => ({ key: k, node: render(k) })).filter(w => w.node != null);
        return (
          <RotatingStack key={slot} items={items} rotateSeconds={scene.rotateSeconds} lite={payload.lite} anchor={slot === "t" ? "top" : "bottom"} scale={scale}
            style={{ position: "absolute", left: CAMERA_SIDE.x, width: CAMERA_SIDE.width, height: half, ...(slot === "t" ? { top: CAMERA_SIDE.y } : { top: CAMERA_SIDE.y + CAMERA_SIDE.height - half }) }} />
        );
      })}
    </>
  );
}

function hasInfo(payload: StreamerOverlayPayload, scene: CameraScene): boolean {
  const render = pauseWidgetRenderer(payload);
  return CAMERA_SLOTS.some(slot => cameraWidgetsInSlot(scene, slot).some(k => render(k) != null));
}

/** Rechte Spalte der Variante „chat“: der eigene (beim gemeinsamen Streamen: gemeinsame) Twitch-Chat im Stil-Rahmen,
 *  auf Wunsch mit den Chats anderer Community-Kanäle, die gerade live sind. */
function ChatColumn({ payload }: { payload: StreamerOverlayPayload }) {
  const own = payload.streamer.twitchLogin ? [{ login: payload.streamer.twitchLogin.toLowerCase(), name: displayName(payload.streamer) }] : [];
  const channels = overlayChatChannels(payload.together?.channels.length ? payload.together.channels : own, payload.communityChat ?? []);
  const { messages } = useMultiChat(channels.map(c => c.login));
  const byLogin = new Map(channels.map((c, i) => [c.login, { name: c.name, color: CHANNEL_COLORS[i % CHANNEL_COLORS.length], logo: payload.chatLogos?.[c.login] ?? null }]));
  const multi = channels.length > 1;
  return (
    <ChatFrame>
      <style>{`@keyframes oma-chat-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }`}</style>
      <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 6 }}>
        {messages.length === 0
          ? <p style={{ margin: "auto", textAlign: "center", fontSize: 16, color: "rgba(255,255,255,0.45)", padding: "0 20px" }}>
              {own.length ? "Hier erscheint dein Twitch-Chat." : "Für den Chat brauchst du den Twitch-Login im Profil."}
            </p>
          : messages.slice(-40).map(m => <ChatLine key={m.id} message={m} channel={multi ? byLogin.get(m.channel) : undefined} lite={payload.lite} />)}
      </div>
    </ChatFrame>
  );
}

/** Rahmen im Stil des Overlays. Innen ab x 1398, y 162 (452 × 790) frei: Dort legt das OMA Hub Studio seinen Multichat hin. */
function ChatFrame({ children }: { children?: React.ReactNode }) {
  return (
    <div data-oma-tile style={{
      position: "absolute", left: CAMERA_SIDE.x, top: CAMERA_SIDE.y, width: CAMERA_SIDE.width, height: CAMERA_SIDE.height, boxSizing: "border-box",
      ...tileChrome(0.86, "blur(20px) saturate(1.4)", THEME_VARS.radiusLg), overflow: "hidden", display: "flex", flexDirection: "column", padding: "15px 14px 14px",
    }}>
      <TopEdge radius={THEME_VARS.radiusLg} />
      <p data-oma-title style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: THEME_VARS.titleColor, background: THEME_VARS.titleBg, padding: THEME_VARS.titlePad, width: "fit-content", margin: "0 0 10px 4px" }}>
        <MessageSquare size={14} /> Chat
      </p>
      {children}
    </div>
  );
}
