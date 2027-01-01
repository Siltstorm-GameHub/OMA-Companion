"use client";

/**
 * Einzelne Overlay-Kacheln (Marke/Streamer, Live-Info, Match-Ticker, Lieblingsspiele) und ihr
 * gemeinsames Chrome (PanelShell, TopEdge, LiveBadge).
 */
import { useEffect, useState } from "react";
import { BRAND_LOGO } from "@/lib/brand";
import RankedAvatar from "@/components/RankedAvatar";
import { Trophy, Users } from "@/components/icons";
import { AutoScrollViewport } from "./AutoScrollViewport";
import type { MyStatus } from "@/lib/overlay-moments";
import {
  displayName, ELEMENT_SIZE, TICKER_ENTRIES_WIDTH,
  type OverlayMatch, type OverlayUser, type OverlayStreamer, type OverlayTogether,
} from "./types";
import { THEME_VARS } from "./theme";

export function parseStatFields(json: string | null | undefined): string[] {
  try { return json ? JSON.parse(json) : []; } catch { return []; }
}

/** Formatiert die in dieser Runde für einen Teilnehmer eingetragenen Stat-Werte für den
 *  Ticker — coop_stats zeigt vor allem Sieg/Niederlage (gilt für alle Spieler der Runde
 *  gemeinsam, siehe FfaView), alle anderen Felder werden als "Feld Wert" angehängt. */
function formatEntryStats(statsJson: string | null, fields: string[], isCoop: boolean): string {
  if (!statsJson) return "";
  let stats: Record<string, number> = {};
  try { stats = JSON.parse(statsJson); } catch { return ""; }

  const parts: string[] = [];
  if (isCoop && "Match Win" in stats) {
    parts.push(stats["Match Win"] > 0 ? "Sieg" : "Niederlage");
  }
  const relevantFields = fields.length > 0 ? fields : Object.keys(stats);
  for (const f of relevantFields) {
    if (f === "Match Win" || stats[f] == null) continue;
    parts.push(`${stats[f]} ${f}`);
  }
  return parts.join(" · ");
}

export function pickTickerMatch(matches: OverlayMatch[]): OverlayMatch | null {
  // FFA/Coop/Avg-Stats-Matches haben nie player1Id/player2Id gesetzt (die stecken in
  // entries) — ohne den entries-Fallback hier würde ein anstehendes FFA-Match nie als
  // "pending" erkannt und der Ticker zeigt nur je das zuletzt gespielte Match.
  const pending = matches
    .filter(m => (m.player1Id || m.player2Id || m.entries.length > 0) && !m.winnerId && !m.playedAt)
    .sort((a, b) => a.round - b.round || a.position - b.position);
  // Vom Admin als "läuft gerade" markiert → hat Vorrang vor dem nächsten offenen Match
  const live = pending.find(m => m.startedAt);
  if (live) return live;
  if (pending.length > 0) return pending[0];
  const played = [...matches].filter(m => m.playedAt).sort((a, b) =>
    new Date(b.playedAt!).getTime() - new Date(a.playedAt!).getTime()
  );
  return played[0] ?? null;
}

const FLIP_INTERVAL_MS = 6000;
/** Dauer einer halben Drehung (Keyframes oma-flip-out/-in in motion.tsx). */
const FLIP_HALF_MS = 480;

/** Was die Kachel „Logo & Kanal“ außer Logo und Name noch zeigen darf (siehe useLogoInfo). */
export type LogoInfo = {
  /** Eigene zweite Zeile unter dem Namen, null = Twitch-Kanal. */
  sub?: string | null;
  /** „Gemeinsam live mit …“, null = nicht zeigen. */
  together?: OverlayTogether | null;
  /** Streamer spielt selbst mit: Platz und nächstes Match, null = nicht zeigen. */
  status?: MyStatus | null;
};

/**
 * „Logo & Kanal“: OMA-Logo und der Kanal des Streamers im Wechsel, auf Wunsch dazu „Gemeinsam live mit …“ und der
 * eigene Turnierstand. Das Logo gehört immer dazu. Ohne bekannten Streamer (sehr alte Links) steht nur das Logo.
 *
 * Gedreht wird in zwei Hälften mit dem Tausch in der Mitte. Zwischen den Drehungen liegt KEINE 3D-Transformation auf der
 * Kachel: Sonst zeichnet Chromium sie als eigene Ebene in fester Auflösung und skaliert das Bild – sie wird unscharf.
 */
export function IdentityFlipTile({ streamer, info = {}, size = ELEMENT_SIZE.brand }: { streamer: OverlayStreamer | null; info?: LogoInfo; size?: { width: number; height: number } }) {
  const { sub, together, status } = info;
  const faces: ("oma" | "me" | "together" | "status")[] = ["oma", ...(streamer ? ["me" as const] : []), ...(together?.partners.length ? ["together" as const] : []), ...(status ? ["status" as const] : [])];
  const [step, setStep] = useState(0);
  const [turn, setTurn] = useState<"" | "out" | "in">("");
  const many = faces.length > 1;

  useEffect(() => {
    if (!many) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const t = setInterval(() => {
      setTurn("out");
      timers.push(setTimeout(() => { setStep(n => n + 1); setTurn("in"); }, FLIP_HALF_MS), setTimeout(() => setTurn(""), FLIP_HALF_MS * 2 + 40));
      timers.splice(0, timers.length - 2);
    }, FLIP_INTERVAL_MS);
    return () => { clearInterval(t); timers.forEach(clearTimeout); setTurn(""); };
  }, [many]);

  const face = faces[step % faces.length];
  return (
    <div style={{ position: "relative", ...size }}>
      <div className={turn ? `oma-flip-${turn}` : undefined} style={{ position: "relative", width: "100%", height: "100%" }}>
        {face === "together" ? <TogetherFace together={together!} /> : face === "status" ? <MyStatusFace status={status!} /> : face === "me" ? <ChannelFace streamer={streamer!} sub={sub ?? null} /> : <OmaFace />}
      </div>
    </div>
  );
}

function OmaFace() {
  return (
    <FlipFace justify="center">
      {/* eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig */}
      <img src={BRAND_LOGO} alt="" width={44} height={44} style={{ display: "block", filter: "drop-shadow(0 0 8px rgba(var(--oma-accent-rgb, 20,184,166),0.4))" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 19, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#fff", whiteSpace: "nowrap" }}>Old Masters Ally</span>
        {/* Für Zuschauer: schnell erkennbar, wo sie die Community/App finden. */}
        <span style={{ fontSize: 15, fontWeight: 500, color: "var(--oma-accent, #5eead4)" }}>www.oma-app.de</span>
      </div>
    </FlipFace>
  );
}

function ChannelFace({ streamer, sub }: { streamer: OverlayStreamer; sub: string | null }) {
  const name = displayName(streamer);
  const second = sub ?? (streamer.twitchLogin ? `twitch.tv/${streamer.twitchLogin}` : null);
  return (
    <FlipFace>
      <RankedAvatar userId={streamer.id} src={streamer.image} alt={name} size={48} />
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
        {second && (
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 600, color: "var(--oma-accent2, #c4a3ff)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {!sub && <TwitchGlyph size={14} />}
            {second}
          </span>
        )}
      </div>
    </FlipFace>
  );
}

/** "Mein Turnier": Platz bzw. Status und nächstes Match des Streamers. */
function MyStatusFace({ status }: { status: MyStatus }) {
  return (
    <FlipFace breathe={status.live}>
      {status.live ? <LiveBadge live /> : (
        <Trophy size={30} style={{ color: "var(--oma-accent2, #c4a3ff)", flexShrink: 0, filter: "drop-shadow(0 0 8px rgba(var(--oma-accent2-rgb, 196,163,255),0.5))" }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.55)" }}>
          Mein Turnier
        </span>
        <span style={{ fontSize: 19, fontWeight: 700, color: "var(--oma-accent2, #c4a3ff)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {status.headline}
        </span>
        {status.detail && (
          <span style={{ fontSize: 14, fontWeight: 500, color: status.live ? "#f87171" : "var(--oma-accent, #5eead4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {status.detail}
          </span>
        )}
      </div>
    </FlipFace>
  );
}

/** "Gemeinsam live mit A & B" plus Link zur gemeinsamen Ansicht — Zuschauer finden so alle
 *  Perspektiven, ohne dass der Streamer den Link nennen muss. */
function TogetherFace({ together }: { together: OverlayTogether }) {
  const names = together.partners;
  const joined = names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}` : names[0];
  return (
    <FlipFace>
      <Users size={34} style={{ color: "var(--oma-accent, #5eead4)", flexShrink: 0, filter: "drop-shadow(0 0 8px rgba(var(--oma-accent-rgb, 20,184,166),0.4))" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.55)" }}>
          Gemeinsam live mit
        </span>
        <span style={{ fontSize: 18, fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {joined}
        </span>
        <span style={{ fontSize: 14, fontWeight: 500, color: "var(--oma-accent, #5eead4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          Alle Streams: {together.link}
        </span>
      </div>
    </FlipFace>
  );
}

/** Kleines Twitch-Glyphen-Icon (offizielles "Glitch"-Symbol, vereinfacht) — keine Icon-Library
 *  im Projekt führt Twitch, also als winziges Inline-SVG statt eines externen Assets. */
export function TwitchGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#9146FF" aria-hidden="true">
      <path d="M4.3 2 2 7.4v13h5.4V23l3.2-2.6h4.3L21.9 14V2H4.3Zm15.4 11-3.6 3.6h-4.3l-3.2 2.6v-2.6H5.7V3.6h14v9.4Z" />
      <path d="M16.5 6.4h1.8v5.4h-1.8V6.4Zm-4.9 0h1.8v5.4h-1.8V6.4Z" />
    </svg>
  );
}

/** Eigenständige, nicht drehende Kachel für "Live + Eventname + Spielname" — bis vor Kurzem der
 *  Vorderseite der Brand-Flip-Kachel, jetzt ein eigenes, frei positionierbares Element. */
export function LiveInfoTile({ eventTitle, game, isLive }: { eventTitle: string; game: string | null; isLive: boolean }) {
  return (
    <TickerTile breathe={isLive} bodyStyle={{ width: ELEMENT_SIZE.liveinfo.width, height: ELEMENT_SIZE.liveinfo.height, padding: "0 20px" }}>
      <LiveBadge live={isLive} />
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 19, fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {eventTitle}
        </span>
        {game && (
          <span style={{ fontSize: 15, color: "rgba(var(--oma-accent-rgb, 94,234,212),0.75)", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {game}
          </span>
        )}
      </div>
    </TickerTile>
  );
}

/** Eine vollständige "Kachel" als Flip-Fläche — trägt ihr eigenes Chrome (Glas-Hintergrund,
 *  Rahmen, Schatten, Farbverlauf-Kante), damit beim Drehen wirklich die ganze Karte kippt und
 *  nicht nur ihr Inhalt. */
function FlipFace({
  children, breathe, justify = "flex-start",
}: { children: React.ReactNode; breathe?: boolean; justify?: React.CSSProperties["justifyContent"] }) {
  return (
    <div data-oma-tile
      style={{
        position: "absolute", inset: 0,
        ...tileChrome(0.82, "blur(18px) saturate(1.4)", THEME_VARS.radius),
        padding: "0 26px",
        display: "flex",
        alignItems: "center",
        justifyContent: justify,
        gap: 14,
        overflow: "hidden",
      }}
    >
      <TopEdge radius={THEME_VARS.radius} breathe={breathe} />
      {children}
    </div>
  );
}

/** Deutlich kräftigerer Live-Indikator als der vorherige einfache Opacity-Puls: ein
 *  auslaufender Leuchtring hinter einem hellen Kernpunkt. Im "Zuletzt"-Zustand ruhig. */
export function LiveBadge({ live }: { live: boolean }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: 14, height: 14, flexShrink: 0 }}>
      {live && (
        <span
          className="oma-live-ring"
          style={{ position: "absolute", inset: 0, borderRadius: 999, background: "#f87171" }}
        />
      )}
      <span
        style={{
          position: "relative", width: 10, height: 10, borderRadius: 999,
          background: live ? "#f87171" : "var(--oma-accent, #2dd4bf)",
          boxShadow: live ? "0 0 10px 2px rgba(248,113,113,0.8)" : "0 0 8px 1px rgba(var(--oma-accent-rgb, 45,212,191),0.6)",
        }}
      />
    </span>
  );
}

/* ── Match-Kachel des Lower-Thirds. Steht neben der BrandFlipTile (Live/Event/Spiel ↔ Logo) —
   bewusst als eigene Kachel statt einer über die volle Breite reichenden Leiste, damit
   dazwischen wieder Gameplay durchscheint. ── */
export function MatchTicker({
  match, userOf, format, statFields,
}: { match: OverlayMatch; userOf: (id: string | null) => OverlayUser | undefined; format?: string | null; statFields?: string | null }) {
  const p1Winner = !!match.winnerId && match.winnerId === match.player1Id;
  const p2Winner = !!match.winnerId && match.winnerId === match.player2Id;
  const hasDuel = !!(match.player1Id || match.player2Id);
  const isCoop = format === "coop_stats";
  const fields = parseStatFields(statFields);

  return (
    <div style={{ height: "100%" }}>
      {/* key=match.id lässt die Kachel bei jedem neuen laufenden/nächsten Match einmal
         einschweben, statt kommentarlos den Inhalt zu tauschen. */}
      <TickerTile key={match.id}>
        {hasDuel ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, width: "100%" }}>
            <PlayerName user={userOf(match.player1Id)} winner={p1Winner} winnerKey={match.winnerId} align="right" />
            <Score score1={match.score1} score2={match.score2} />
            <PlayerName user={userOf(match.player2Id)} winner={p2Winner} winnerKey={match.winnerId} align="left" />
          </div>
        ) : (
          // Alle Mitspieler dieser Runde, nicht nur die ersten paar — bei vielen Teilnehmern
          // (z.B. Coop-Runden mit 8+ Leuten) übernimmt AutoScrollViewport das Durchblättern,
          // statt Namen stillschweigend abzuschneiden. FFA/Coop/Avg-Stats-Matches tragen ihr
          // Ergebnis in entry.statsJson, nicht in entry.score (das Feld bleibt dort ungenutzt) —
          // ohne das hier auszulesen stünde neben jedem Namen nur nichts.
          <AutoScrollViewport axis="x" size={TICKER_ENTRIES_WIDTH}>
            {[...match.entries]
              .sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99))
              .map((e, i) => {
                const u = userOf(e.userId);
                const first = e.placement === 1;
                const statsLabel = formatEntryStats(e.statsJson, fields, isCoop);
                return (
                  <div
                    key={e.id}
                    style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: i === 0 ? 0 : 16, flexShrink: 0 }}
                  >
                    <RankedAvatar userId={u?.id} src={u?.image} alt={displayName(u)} size={30} />
                    <span style={{ fontSize: 16, fontWeight: first ? 700 : 500, color: first ? "var(--oma-accent, #5eead4)" : "#fff", whiteSpace: "nowrap" }}>
                      {displayName(u)}{statsLabel ? ` · ${statsLabel}` : ""}
                    </span>
                  </div>
                );
              })}
          </AutoScrollViewport>
        )}
      </TickerTile>
    </div>
  );
}

export function TickerTile({
  children, breathe, bodyStyle,
}: { children: React.ReactNode; breathe?: boolean; bodyStyle?: React.CSSProperties }) {
  return (
    <div data-oma-tile
      className="oma-anim-slidein"
      style={{
        position: "relative",
        ...tileChrome(0.82, "blur(18px) saturate(1.4)", THEME_VARS.radius),
        padding: "0 22px",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        gap: 16,
        overflow: "hidden",
        ...bodyStyle,
      }}
    >
      <TopEdge radius={THEME_VARS.radius} breathe={breathe} />
      {children}
    </div>
  );
}

/** Farbverlauf-Kante Teal → Weinrot oben an jeder Kachel — als eigenes Element statt
 *  `border-top`, weil ein CSS-Border keinen Verlauf einzeln je Seite unterstützt. */
export function TopEdge({ radius = THEME_VARS.radius, breathe }: { radius?: number | string; breathe?: boolean }) {
  return (
    <>
      <div
        className={breathe ? "oma-anim-breathe" : undefined}
        style={{
          position: "absolute", top: 0, left: 0, right: 0, height: THEME_VARS.edgeHeight,
          background: THEME_VARS.edge,
          borderTopLeftRadius: radius, borderTopRightRadius: radius,
        }}
      />
      {/* Verzierungen der Original-Designs (originalSkins.ts) — ohne passendes Design unsichtbar. */}
      <span data-oma-orn="a" aria-hidden style={{ position: "absolute" }} />
      <span data-oma-orn="b" aria-hidden style={{ position: "absolute" }} />
    </>
  );
}

function PlayerName({
  user, winner, winnerKey, align,
}: { user: OverlayUser | undefined; winner: boolean; winnerKey: string | null; align: "left" | "right" }) {
  const name = displayName(user);
  const row = (
    <>
      {/* key=winnerKey lässt den Glow einmal aufflackern, sobald ein Sieger feststeht,
         statt ihn dauerhaft leuchten zu lassen. */}
      <div key={winner ? winnerKey : "pending"} className={winner ? "oma-anim-flare" : undefined} style={{ borderRadius: 999 }}>
        <RankedAvatar userId={user?.id} src={user?.image} alt={name} size={32} />
      </div>
      <span
        style={{
          fontSize: 19, fontWeight: winner ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          color: winner ? "var(--oma-accent, #5eead4)" : "#fff",
          textShadow: winner ? "0 0 18px rgba(var(--oma-accent-rgb, 45,212,191),0.5)" : "none",
        }}
      >
        {name}
      </span>
    </>
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, width: 150, minWidth: 0, flexDirection: align === "right" ? "row-reverse" : "row" }}>
      {row}
    </div>
  );
}

function Score({ score1, score2 }: { score1: number | null; score2: number | null }) {
  if (score1 == null && score2 == null) {
    return <span style={{ fontSize: 20, color: "rgba(255,255,255,0.3)", fontWeight: 600, flexShrink: 0 }}>vs</span>;
  }
  return (
    <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", display: "flex", gap: 8, flexShrink: 0 }}>
      {/* key=score* lässt die Ziffer bei jeder Änderung einmal "poppen", statt sie
         unbemerkt auszutauschen — genau das Signal, das ein Live-Score braucht. */}
      <span key={`s1-${score1}`} className="oma-anim-pop">{score1 ?? 0}</span>
      <span style={{ opacity: 0.35 }}>:</span>
      <span key={`s2-${score2}`} className="oma-anim-pop">{score2 ?? 0}</span>
    </span>
  );
}

/** Gemeinsames Kachel-Aussehen (Fläche, Glas, Rahmen, Ecken, Schatten) aus dem Overlay-Design
 *  (theme.ts). Die Rückfallwerte sind der bisherige OMA-Look — ohne gewähltes Design bleibt alles gleich. */
export function tileChrome(fallbackAlpha: number, fallbackBlur: string, radius: string): React.CSSProperties {
  return {
    background: THEME_VARS.surface(fallbackAlpha),
    backdropFilter: THEME_VARS.blur(fallbackBlur),
    WebkitBackdropFilter: THEME_VARS.blur(fallbackBlur),
    border: THEME_VARS.border,
    borderRadius: radius,
    boxShadow: THEME_VARS.shadow,
    clipPath: THEME_VARS.clip,
  };
}

/* ── Panel-Shell: gemeinsamer Rahmen für Bracket/Tabelle/Teilnehmer ── */
export function PanelShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div data-oma-tile
      style={{
        position: "relative",
        ...tileChrome(0.86, "blur(20px) saturate(1.4)", THEME_VARS.radiusLg),
        padding: "15px 18px",
        overflow: "hidden",
        // Füllt die feste Kachelhöhe (StackedLayout) — ohne feste Höhe einfach so hoch wie der Inhalt.
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <TopEdge radius={THEME_VARS.radiusLg} />
      {/* Wasserzeichen — füllt die Kachel, bleibt aber weit im Hintergrund (niedrige Opacity,
         z-index 0) und stört den eigentlichen Inhalt (z-index 1) nicht beim Lesen. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig */}
      <img
        src={BRAND_LOGO}
        alt=""
        style={{
          position: "absolute", inset: 0, width: "100%", height: "100%",
          objectFit: "contain", padding: 28,
          opacity: THEME_VARS.watermark, filter: "grayscale(1)",
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "relative", zIndex: 1 }}>
        <p data-oma-title style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: THEME_VARS.titleColor, background: THEME_VARS.titleBg, padding: THEME_VARS.titlePad, width: "fit-content", margin: "0 0 9px" }}>
          {title}
        </p>
        {children}
      </div>
    </div>
  );
}
