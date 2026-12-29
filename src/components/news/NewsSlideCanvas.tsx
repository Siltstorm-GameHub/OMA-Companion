/* eslint-disable @next/next/no-img-element -- wird auch von Satori (next/og) gerendert */
import type { ReactNode } from "react";
import LookCanvas from "@/components/stories/LookCanvas";
import { BRAND } from "@/lib/brand";
import { lookTitle, nameStyle, StaticLookAvatar } from "./look-avatar";
import { NEWS_BRAND, NEWS_FORMATS, type NewsFormat, type NewsItem, type NewsPerson, type NewsSlide } from "@/lib/news/types";

/**
 * Eine Folie von „OMA Rewind“ bzw. „Dein Replay“ in fester Pixelgröße — Hochformat 1080×1920 oder Querformat 1920×1080.
 *
 * Dieselbe Komponente rendert drei Ausgaben:
 *   - Story in der App und Szene im Stream-Overlay (DOM, skaliert über ScaledSlide, mit Animation)
 *   - Folienbild /api/news/[slug]/slide (Satori → PNG, Grundlage des Video-Exports)
 * Darum nur Satori-taugliches Styling: Inline-Styles, Flexbox, jedes Element mit mehreren Kindern
 * hat display:flex, keine CSS-Variablen (siehe Kopf von lib/og.tsx).
 */

export interface NewsSlideCanvasProps {
  slide: NewsSlide;
  format: NewsFormat;
  /** Logo-URL (DOM) bzw. data-URI (Satori) */
  logo: string;
  /** DOM: Einblend-Animationen (Satori: weglassen) */
  animate?: boolean;
  /** Aufforderung als Pille zeigen (Video/Overlay); in der Story steht stattdessen ein echter Knopf. */
  showCta?: boolean;
  /** Schrift (DOM: App-Schrift; Satori: Standard) */
  fontFamily?: string;
  /** Große Zahl anders darstellen (DOM: Hochzählen) */
  renderValue?: (value: number) => ReactNode;
  /** Fortlaufende Nummer "3 / 9" unten (Video, Overlay) */
  position?: { index: number; total: number };
  /** Kurzlink unten rechts */
  footer?: string;
  /** Hochformat höher als 1920 px zeichnen (Story auf langen Handys füllt so den ganzen Bildschirm) */
  height?: number;
  /** Profilbild zeichnen (App: animierter Rahmen + Aura). Ohne: stehendes Bild (Satori). */
  renderAvatar?: AvatarFn;
}

export type AvatarFn = (person: NewsPerson, size: number, ring: string) => ReactNode;

const fmt = (n: number) => n.toLocaleString("de-DE");

function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h)) return `rgba(45,212,191,${alpha})`;
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function cut(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export default function NewsSlideCanvas({
  slide, format, logo, animate = false, showCta = true, fontFamily = "sans-serif", renderValue, position, footer = "oma-app.de", height, renderAvatar,
}: NewsSlideCanvasProps) {
  // "post" (4:5) ist das Hochformat in kompakt: gleiche Anordnung, kleinere Abstände und Schrift
  const post = format === "post";
  const portrait = format !== "landscape";
  const base = NEWS_FORMATS[format];
  const size = { width: base.width, height: portrait && !post && height ? Math.max(height, base.height) : base.height };
  const satori = !renderAvatar;
  const av: AvatarFn = renderAvatar ?? ((p, sz, ring) => <StaticLookAvatar person={p} size={sz} ring={ring} />);
  const accent = slide.accent;
  const brand = NEWS_BRAND[slide.series ?? "rewind"];
  // Einblenden nacheinander (nur DOM)
  let step = 0;
  const anim = (kind: "in" | "pop" = "in") => {
    if (!animate) return {};
    const delay = 120 + step++ * 160;
    return { className: kind === "pop" ? "story-pop" : "story-in", style: { animationDelay: `${delay}ms` } };
  };
  const a = (kind: "in" | "pop", style: React.CSSProperties) => {
    const x = anim(kind);
    return { ...("className" in x ? { className: x.className } : {}), style: { ...style, ...(x.style ?? {}) } };
  };

  const pad = portrait ? 80 : 110;
  const titleSize = slide.kind === "cover" ? (post ? 96 : portrait ? 112 : 104) : (post ? 66 : portrait ? 84 : 76);

  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <img src={logo} width={portrait ? 84 : 72} height={portrait ? 84 : 72} alt="" style={{ borderRadius: 18 }} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: portrait ? 28 : 24, fontWeight: 800, letterSpacing: 5, color: "#fff" }}>
          <span style={{ display: "flex" }}>{slide.series === "replay" ? "DEIN" : slide.series === "community" ? "OLD MASTERS" : "OMA"}</span>
          <span style={{ display: "flex", color: brand.color, marginLeft: 12 }}>{brand.short}</span>
        </div>
        <div style={{ display: "flex", fontSize: portrait ? 26 : 22, fontWeight: 700, letterSpacing: 5, color: accent, marginTop: 4 }}>{cut(slide.kicker, 44)}</div>
      </div>
    </div>
  );

  const headline = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {slide.value !== undefined && slide.kind !== "numbers" && slide.kind !== "personal" && (
        <div {...a("pop", { display: "flex", fontSize: post ? 160 : portrait ? 220 : 180, fontWeight: 800, lineHeight: 1, color: accent, letterSpacing: -4 })}>
          {renderValue ? renderValue(slide.value) : fmt(slide.value)}
        </div>
      )}
      <div {...a("in", { display: "flex", fontSize: titleSize, fontWeight: 800, lineHeight: 1.05, color: "#fff", letterSpacing: -1.5 })}>
        {cut(slide.title, portrait ? 90 : 80)}
      </div>
      {slide.text && (
        <div {...a("in", { display: "flex", fontSize: portrait && !post ? 40 : 34, lineHeight: 1.35, color: "rgba(255,255,255,0.72)", marginTop: post ? 20 : 28 })}>
          {cut(slide.text, 170)}
        </div>
      )}
      {slide.faces && slide.faces.length > 0 && (
        <div {...a("in", { display: "flex", alignItems: "center", marginTop: 40 })}>
          {slide.faces.slice(0, portrait ? 8 : 10).map((p, i) => (
            <div key={i} style={{ display: "flex", marginLeft: i === 0 ? 0 : -(portrait ? 26 : 22) }}>{av(p, portrait ? 104 : 88, accent)}</div>
          ))}
        </div>
      )}
    </div>
  );

  // 4:5 hat Platz für drei Listenzeilen
  const body = slideBody(post && slide.items ? { ...slide, items: slide.items.slice(0, 3) } : slide, portrait, a, renderValue, av, satori);
  const imageCard = slide.image && !body && (slide.ownImage || slide.kind === "clip" || slide.kind === "report" || slide.kind === "cover")
    ? (
      <div {...a("in", { display: "flex", width: portrait ? 920 : 820, height: portrait ? 518 : 462, borderRadius: 36, overflow: "hidden", border: `3px solid ${hexA(accent, 0.5)}`, boxShadow: `0 30px 80px ${hexA(accent, 0.25)}` })}>
        <img src={slide.image} alt="" width={portrait ? 920 : 820} height={portrait ? 518 : 462} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    )
    : null;
  // Großer Meilenstein mit Bild (Jubiläums-Event): Bild über der Liste
  const milestoneCard = slide.kind === "milestone" && slide.image && body ? (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div {...a("in", { display: "flex", width: portrait ? 920 : 860, height: portrait ? 400 : 300, borderRadius: 32, overflow: "hidden", border: `3px solid ${hexA(accent, 0.5)}`, boxShadow: `0 30px 80px ${hexA(accent, 0.25)}` })}>
        <img src={slide.image} alt="" width={portrait ? 920 : 860} height={portrait ? 400 : 300} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      {body}
    </div>
  ) : null;
  const side = milestoneCard ?? body ?? imageCard;

  if (slide.look) {
    return <LookCanvas slide={slide} look={slide.look} format={format} height={size.height} logo={logo} animate={animate} showCta={showCta} position={position} footer={footer} renderValue={renderValue} renderAvatar={av} />;
  }

  const cta = showCta && slide.cta ? (
    <div {...a("in", { display: "flex", alignItems: "center", padding: portrait ? "22px 40px" : "18px 34px", borderRadius: 999, fontSize: portrait ? 34 : 28, fontWeight: 800, color: "#06080f", background: accent })}>
      {slide.cta.label}
    </div>
  ) : null;

  const foot = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
      {cta ?? <div style={{ display: "flex" }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: portrait ? 26 : 22, color: "rgba(255,255,255,0.55)", fontWeight: 600 }}>
        {position && <div style={{ display: "flex" }}>{`${position.index + 1} / ${position.total}`}</div>}
        <div style={{ display: "flex", letterSpacing: 2 }}>{footer}</div>
      </div>
    </div>
  );

  return (
    <div style={{
      width: size.width, height: size.height, position: "relative", display: "flex", flexDirection: "column", overflow: "hidden",
      background: `linear-gradient(160deg, ${BRAND.coverFrom} 0%, #0f0d1c 55%, ${BRAND.coverTo} 100%)`, color: "#fff", fontFamily,
    }}>
      {!slide.image && (
        // Folien ohne Motiv: OMA-Logo groß und dezent als Wasserzeichen
        <img src={logo} alt="" width={portrait ? 900 : 760} height={portrait ? 900 : 760}
          style={{ position: "absolute", top: portrait ? 120 : 160, right: portrait ? -260 : -120, width: portrait ? 900 : 760, height: portrait ? 900 : 760, opacity: 0.07, borderRadius: 120 }} />
      )}
      {slide.image && (
        <img src={slide.image} alt="" width={size.width} height={portrait && !post ? 1000 : size.height}
          style={{ position: "absolute", top: 0, left: 0, width: size.width, height: portrait && !post ? 1000 : size.height, objectFit: "cover", opacity: side === imageCard && imageCard ? 0.22 : 0.3 }} />
      )}
      <div style={{
        position: "absolute", top: 0, left: 0, width: size.width, height: size.height, display: "flex",
        background: portrait
          ? `linear-gradient(to bottom, rgba(6,8,15,0.25) 0%, rgba(6,8,15,0.75) 40%, ${BRAND.coverFrom} 62%)`
          : `linear-gradient(to right, ${BRAND.coverFrom} 0%, rgba(6,8,15,0.82) 45%, rgba(6,8,15,0.55) 100%)`,
      }} />
      <div style={{
        position: "absolute", top: portrait ? 560 : 200, left: -260, width: 980, height: 980, display: "flex", borderRadius: 490,
        background: `radial-gradient(circle, ${hexA(accent, 0.28)} 0%, ${hexA(accent, 0)} 70%)`,
      }} />
      <div style={{
        position: "absolute", bottom: -320, right: -300, width: 860, height: 860, display: "flex", borderRadius: 430,
        background: "radial-gradient(circle, rgba(139,32,32,0.30) 0%, rgba(139,32,32,0) 70%)",
      }} />
      <div style={{ position: "absolute", top: 0, left: 0, width: size.width, height: 8, display: "flex",
        background: `linear-gradient(to right, ${hexA(accent, 0)}, ${accent}, rgba(139,32,32,0.9), rgba(139,32,32,0))` }} />

      {portrait ? (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: post ? `60px ${pad}px 56px` : `150px ${pad}px 170px`, position: "relative" }}>
          {head}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: post ? 36 : 56 }}>
            {headline}
            {side}
          </div>
          {foot}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: `70px ${pad}px 64px`, position: "relative" }}>
          {head}
          <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 90 }}>
            <div style={{ display: "flex", flexDirection: "column", width: side ? 760 : 1500 }}>{headline}</div>
            {side && <div style={{ display: "flex", flex: 1, justifyContent: "center" }}>{side}</div>}
          </div>
          {foot}
        </div>
      )}
    </div>
  );
}

type Anim = (kind: "in" | "pop", style: React.CSSProperties) => { className?: string; style: React.CSSProperties };

/** Inhaltsblock je Folienart (Zahlen-Kacheln, Personen, Listen) — null, wenn die Folie keinen hat. */
function slideBody(slide: NewsSlide, portrait: boolean, a: Anim, renderValue: ((v: number) => ReactNode) | undefined, av: AvatarFn, satori: boolean): ReactNode | null {
  const accent = slide.accent;
  const width = portrait ? 920 : 860;

  if (slide.stats && slide.stats.length > 0 && slide.kind === "poll") {
    return (
      <div style={{ display: "flex", flexDirection: "column", width, gap: 18 }}>
        {slide.stats.map((s, i) => (
          <div key={i} {...a("in", { display: "flex", flexDirection: "column", gap: 10 })}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: portrait ? 34 : 30, fontWeight: 700 }}>
              <div style={{ display: "flex" }}>{cut(s.label, 34)}</div>
              <div style={{ display: "flex", color: i === 0 ? accent : "rgba(255,255,255,0.7)" }}>{`${s.value} %`}</div>
            </div>
            <div style={{ display: "flex", width: "100%", height: 22, borderRadius: 11, background: "rgba(255,255,255,0.08)" }}>
              <div style={{ display: "flex", width: `${Math.max(2, s.value)}%`, height: 22, borderRadius: 11, background: i === 0 ? accent : "rgba(255,255,255,0.35)" }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (slide.stats && slide.stats.length > 0) {
    const me = slide.kind === "personal" ? slide.people?.[0] : undefined;
    return (
      <div style={{ display: "flex", flexWrap: "wrap", width, gap: 24 }}>
        {me && (
          <div {...a("pop", { display: "flex", alignItems: "center", gap: 30, width, marginBottom: 12 })}>
            {av(me, portrait ? 170 : 140, accent)}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: portrait ? 50 : 42, fontWeight: 800, ...nameStyle(me.look, satori) }}>{cut(me.name, 18)}</div>
              <LookTitle person={me} size={portrait ? 24 : 20} />
              {me.note && <div style={{ display: "flex", fontSize: portrait ? 30 : 26, color: "rgba(255,255,255,0.6)", marginTop: 6 }}>{me.note}</div>}
            </div>
          </div>
        )}
        {slide.stats.slice(0, 6).map((s, i) => (
          <div key={i} {...a("in", {
            display: "flex", flexDirection: "column", width: (width - 24) / 2, padding: portrait ? "30px 34px" : "26px 30px", borderRadius: 30,
            background: i === 0 ? hexA(accent, 0.14) : "rgba(255,255,255,0.06)", border: `2px solid ${i === 0 ? hexA(accent, 0.45) : "rgba(255,255,255,0.10)"}`,
          })}>
            <div style={{ display: "flex", fontSize: portrait ? 80 : 68, fontWeight: 800, lineHeight: 1, color: i === 0 ? accent : "#fff" }}>
              {renderValue ? renderValue(s.value) : fmt(s.value)}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
              <div style={{ display: "flex", fontSize: portrait ? 30 : 26, color: "rgba(255,255,255,0.65)" }}>{s.label}</div>
              {typeof s.delta === "number" && s.delta !== 0 && (
                <div style={{ display: "flex", fontSize: portrait ? 26 : 22, fontWeight: 700, color: s.delta > 0 ? "#34d399" : "#f87171" }}>
                  {`${s.delta > 0 ? "▲" : "▼"} ${fmt(Math.abs(s.delta))}`}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (slide.items && slide.items.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", width, gap: 20 }}>
        {slide.items.slice(0, 4).map((it, i) => <ItemRow key={i} item={it} portrait={portrait} accent={accent} a={a} av={av} satori={satori} />)}
      </div>
    );
  }

  if (slide.people && slide.people.length > 0) {
    if (slide.kind === "ranking") {
      return (
        <div style={{ display: "flex", flexDirection: "column", width, gap: 20 }}>
          {slide.people.map((p, i) => {
            const place = p.place ?? i + 1;
            const medal = ["#fbbf24", "#d1d5db", "#d97706"][place - 1];
            const strong = p.me || (!slide.people!.some(x => x.me) && i === 0);
            return (
            <div key={i} {...a("in", {
              display: "flex", alignItems: "center", gap: 28, padding: "18px 30px", borderRadius: 30,
              background: strong ? hexA(accent, 0.16) : "rgba(255,255,255,0.05)", border: `2px solid ${strong ? hexA(accent, 0.5) : "rgba(255,255,255,0.08)"}`,
            })}>
              <div style={{ display: "flex", width: 70, justifyContent: "center", fontSize: 52, fontWeight: 800, color: medal ?? "#fff" }}>{String(place)}</div>
              {av(p, portrait ? 104 : 92, medal ?? accent)}
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ display: "flex", fontSize: portrait ? 44 : 38, fontWeight: 800, ...nameStyle(p.look, satori) }}>{cut(p.me ? `${p.name} (du)` : p.name, 22)}</div>
                {p.note && <div style={{ display: "flex", fontSize: portrait ? 28 : 24, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>{p.note}</div>}
              </div>
            </div>
            );
          })}
        </div>
      );
    }
    const big = slide.people.length <= 2;
    const avatar = big ? (portrait ? 260 : 220) : (portrait ? 150 : 130);
    return (
      <div style={{ display: "flex", flexWrap: "wrap", width, gap: big ? 56 : 36, justifyContent: portrait ? "flex-start" : "center" }}>
        {slide.people.slice(0, 6).map((p, i) => (
          <div key={i} {...a("pop", { display: "flex", flexDirection: "column", alignItems: "center", width: avatar + 40 })}>
            {av(p, avatar, accent)}
            <div style={{ display: "flex", fontSize: big ? 44 : 32, fontWeight: 800, marginTop: big ? 34 : 24, textAlign: "center", ...nameStyle(p.look, satori) }}>{cut(p.name, big ? 18 : 12)}</div>
            {big && <LookTitle person={p} size={portrait ? 24 : 20} />}
            {p.note && <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>{p.note}</div>}
          </div>
        ))}
      </div>
    );
  }
  return null;
}

function ItemRow({ item, portrait, accent, a, av, satori }: { item: NewsItem; portrait: boolean; accent: string; a: Anim; av: AvatarFn; satori: boolean }) {
  const thumbW = portrait ? 220 : 190;
  const thumbH = Math.round(thumbW * 9 / 16);
  // Ohne Bild, aber mit Personen: deren Profilbilder sind das Bild der Zeile
  const faceThumb = !item.image && (item.people?.length ?? 0) > 0;
  return (
    <div {...a("in", {
      display: "flex", alignItems: "center", gap: 26, padding: 18, borderRadius: 30,
      background: "rgba(255,255,255,0.06)", border: "2px solid rgba(255,255,255,0.10)",
    })}>
      {item.image ? (
        <div style={{ display: "flex", width: thumbW, height: thumbH, borderRadius: 20, overflow: "hidden", flexShrink: 0, background: hexA(accent, 0.18) }}>
          <img src={item.image} alt="" width={thumbW} height={thumbH} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      ) : faceThumb ? (
        <div style={{ display: "flex", alignItems: "center", flexShrink: 0, paddingLeft: 6 }}>
          {item.people!.slice(0, 3).map((p, i) => (
            <div key={i} style={{ display: "flex", marginLeft: i === 0 ? 0 : -(portrait ? 34 : 30) }}>{av(p, portrait ? 104 : 92, accent)}</div>
          ))}
        </div>
      ) : (
        // Ohne Bild (App-Neuerung, Meilenstein, offene Aufgabe): schmaler Farbstreifen statt leerer Kachel
        <div style={{ display: "flex", width: 10, height: portrait ? 84 : 72, borderRadius: 5, flexShrink: 0, background: accent }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", fontSize: portrait ? 36 : 31, fontWeight: 800, lineHeight: 1.15 }}>{cut(item.title, portrait ? 40 : 44)}</div>
        {item.subtitle && <div style={{ display: "flex", fontSize: portrait ? 26 : 23, color: "rgba(255,255,255,0.62)", marginTop: 8 }}>{cut(item.subtitle, 56)}</div>}
        {(item.people?.length || item.badge) && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
            {!faceThumb && item.people?.slice(0, 3).map((p, i) => <div key={i} style={{ display: "flex" }}>{av(p, 52, accent)}</div>)}
            {item.people && item.people.length > 0 && !(item.subtitle ?? "").includes(item.people[0].name) && (
              <div style={{ display: "flex", fontSize: portrait ? 28 : 24, fontWeight: 700, color: accent, ...(item.people.length === 1 ? nameStyle(item.people[0].look, satori) : {}) }}>{cut(item.people.map(p => p.name).join(", "), 32)}</div>
            )}
            {item.badge && (
              <div style={{ display: "flex", padding: "6px 16px", borderRadius: 999, fontSize: 22, fontWeight: 700, color: accent, background: hexA(accent, 0.16), border: `2px solid ${hexA(accent, 0.45)}` }}>
                {item.badge}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Titel aus dem Kosmetik-Shop unter dem Namen */
function LookTitle({ person, size }: { person: NewsPerson; size: number }) {
  const t = lookTitle(person.look);
  if (!t) return null;
  return <div style={{ display: "flex", fontSize: size, fontWeight: 700, letterSpacing: 3, color: t.color, marginTop: 6, textTransform: "uppercase" }}>{t.text}</div>;
}
