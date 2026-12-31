"use client";

import { Heart, Star, Target, Gift } from "@/components/icons";
import SceneLayout from "./SceneLayout";
import { TickerTile } from "./tiles";
import {
  TWITCH_ELEMENT_KEYS, TWITCH_ELEMENT_SIZE,
  type OverlayTwitch, type TwitchElementKey,
} from "./twitchTypes";
import type { OverlayLayout } from "./types";

/**
 * Twitch-Kacheln der Spiel-Szene: Letzter Follower, Letzter Sub, Follower-Ziel — im selben Stil wie
 * die übrigen Leisten (Glas, Farbkante oben). Erscheinen nur mit Twitch-Login im Profil und nur,
 * wenn es etwas zu zeigen gibt.
 */

const ellipsis: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function IconBubble({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span
      style={{
        width: 44, height: 44, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
        background: `${color}26`, border: `1px solid ${color}55`, color, boxShadow: `0 0 18px ${color}33`,
      }}
    >
      {children}
    </span>
  );
}

function LabelValue({ label, value, valueKey }: { label: string; value: string; valueKey: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--oma-accent, #5eead4)" }}>{label}</span>
      {/* key: neuer Name → einmal "poppen", statt still ausgetauscht zu werden */}
      <span key={valueKey} className="oma-anim-pop" style={{ fontSize: 22, fontWeight: 700, color: "#fff", ...ellipsis }}>{value}</span>
    </div>
  );
}

const size = (k: TwitchElementKey) => ({ width: TWITCH_ELEMENT_SIZE[k].width, height: TWITCH_ELEMENT_SIZE[k].height });

export function LastFollowerTile({ name }: { name: string }) {
  return (
    <TickerTile bodyStyle={size("lastFollower")}>
      <IconBubble color="#f472b6"><Heart size={22} /></IconBubble>
      <LabelValue label="Letzter Follower" value={name} valueKey={name} />
    </TickerTile>
  );
}

export function LastSubTile({ sub }: { sub: NonNullable<OverlayTwitch["lastSub"]> }) {
  const detail = sub.type === "gift" ? `verschenkt ${sub.amount ?? 1}` : sub.amount && sub.amount > 1 ? `${sub.amount} Monate` : null;
  return (
    <TickerTile bodyStyle={size("lastSub")}>
      <IconBubble color="#bf94ff">{sub.type === "gift" ? <Gift size={22} /> : <Star size={22} />}</IconBubble>
      <LabelValue label={sub.type === "gift" ? "Letzte Geschenk-Subs" : "Letzter Sub"} value={sub.name} valueKey={`${sub.name}:${sub.at}`} />
      {detail && <span style={{ fontSize: 14, color: "rgba(255,255,255,0.55)", flexShrink: 0 }}>{detail}</span>}
    </TickerTile>
  );
}

export function FollowGoalTile({ followers, goal }: { followers: number; goal: number | null }) {
  const pct = goal ? Math.min(100, (followers / goal) * 100) : null;
  const reached = goal != null && followers >= goal;
  return (
    <TickerTile breathe={reached} bodyStyle={size("followGoal")}>
      <IconBubble color="#2dd4bf"><Target size={22} /></IconBubble>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--oma-accent, #5eead4)" }}>
            {goal ? (reached ? "Ziel erreicht!" : "Follower-Ziel") : "Follower"}
          </span>
          <span style={{ fontSize: 18, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums" }}>
            <span key={followers} className="oma-anim-pop" style={{ display: "inline-block" }}>{followers.toLocaleString("de-DE")}</span>
            {goal && <span style={{ color: "rgba(255,255,255,0.45)", fontWeight: 500 }}> / {goal.toLocaleString("de-DE")}</span>}
          </span>
        </div>
        {pct != null && (
          <div style={{ position: "relative", height: 10, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div
              style={{
                position: "absolute", inset: 0, width: `${pct}%`, borderRadius: 999,
                background: "linear-gradient(90deg, rgba(var(--oma-accent-rgb, 20,184,166),1), var(--oma-accent, #5eead4))",
                boxShadow: "0 0 14px rgba(var(--oma-accent-rgb, 45,212,191),0.6)",
                transition: "width 900ms cubic-bezier(0.16,1,0.3,1)",
              }}
            />
          </div>
        )}
      </div>
    </TickerTile>
  );
}

/** Ebene über der Spiel-Szene (beide Modi). */
export function TwitchLayer({ twitch, layout, hidden }: {
  twitch: OverlayTwitch | null; layout: OverlayLayout<TwitchElementKey>; hidden: TwitchElementKey[];
}) {
  if (!twitch?.connected) return null;
  return (
    <SceneLayout
      layout={layout}
      layer="twitch"
      order={TWITCH_ELEMENT_KEYS}
      render={key => {
        if (hidden.includes(key)) return null;
        switch (key) {
          case "lastFollower": return twitch.lastFollower ? <LastFollowerTile name={twitch.lastFollower.name} /> : null;
          case "lastSub": return twitch.lastSub ? <LastSubTile sub={twitch.lastSub} /> : null;
          case "followGoal": return twitch.followers != null ? <FollowGoalTile followers={twitch.followers} goal={twitch.followGoal} /> : null;
        }
      }}
    />
  );
}
