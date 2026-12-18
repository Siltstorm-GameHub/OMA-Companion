/* eslint-disable @next/next/no-img-element -- Satori rendert kein next/image */
import { prisma } from "@/lib/prisma";
import { BRAND } from "@/lib/brand";
import { buildIssue, getIssue } from "@/lib/news/service";
import { lastWeek, loadWeekData } from "@/lib/news/weekly-data";
import { loadReplaySlides } from "@/lib/news/replay-slides";

const lastWeekKey = (now: Date) => lastWeek(now).weekKey;
import { NEWS_BRAND, parseNewsSlug, type NewsPerson, type NewsSlide } from "@/lib/news/types";
import { cardPerson, loadAvatar, loadImage, personSelect } from "./assets";
import { RankRow, StatTile, cut, hexA } from "./frame";
import type { CardContext, CardResult } from "./cards";
import { nameStyle, StaticLookAvatar } from "@/components/news/look-avatar";
import { getUserLook } from "@/lib/cosmetics/service";

/**
 * Teilen-Karten von „OMA Rewind“ und „Dein Replay“ (Rahmen, QR-Code und Link setzt die Share-Route).
 *  - rewind: eine Folie der Monatsausgabe (?s=<Folien-Schlüssel>, Standard Cover) — immer die
 *    öffentliche Fassung; nur "Dein Monat" (?s=personal) zeigt die eigenen Zahlen der teilenden Person.
 *  - replay: die eigene Woche — nur für die Person selbst (Sitzung), nie für andere abrufbar. Ohne ?s die
 *    Zusammenfassung „Meine Woche“, mit ?s=<Folien-Schlüssel> eine einzelne Folie (Karussell).
 */

const fmt = (n: number) => n.toLocaleString("de-DE");

function Headline({ text, size }: { text: string; size: number }) {
  return <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{text}</div>;
}

function Sub({ text, size = 34, color = BRAND.textDim }: { text: string; size?: number; color?: string }) {
  return <div style={{ display: "flex", fontSize: size, color, marginTop: 14, lineHeight: 1.3 }}>{text}</div>;
}

const avatarsOf = (people: NewsPerson[]) => Promise.all(people.map(async p => ({ ...p, avatar: await loadAvatar(p.image) })));

/** Folieninhalt in Kartenform: Schlagzeile, dann Zahlen, Personen oder Liste. */
async function slideBody(slide: NewsSlide, story: boolean) {
  const accent = slide.accent;
  const people = await avatarsOf((slide.people ?? []).slice(0, slide.kind === "ranking" ? 3 : 6));
  const items = await Promise.all((slide.items ?? []).slice(0, story ? 4 : 3).map(async it => ({ ...it, thumb: await loadImage(it.image ?? null, 200_000) })));
  const showValue = slide.value !== undefined && slide.kind !== "numbers" && slide.kind !== "personal";

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {showValue && <div style={{ display: "flex", fontSize: story ? 170 : 130, fontWeight: 800, lineHeight: 1, color: accent }}>{fmt(slide.value!)}</div>}
      <Headline text={cut(slide.title, 70)} size={story ? 84 : 68} />
      {slide.text && <Sub text={cut(slide.text, 150)} />}

      {slide.kind === "poll" && slide.stats && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 34 }}>
          {slide.stats.slice(0, 4).map((x, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32 }}>
                <div style={{ display: "flex" }}>{cut(x.label, 30)}</div>
                <div style={{ display: "flex", color: accent, fontWeight: 800 }}>{`${x.value} %`}</div>
              </div>
              <div style={{ display: "flex", height: 18, borderRadius: 9, background: "rgba(255,255,255,0.08)", marginTop: 8 }}>
                <div style={{ display: "flex", width: `${Math.max(2, x.value)}%`, height: 18, borderRadius: 9, background: accent }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {slide.kind !== "poll" && slide.stats && slide.stats.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 36 }}>
          {slide.stats.slice(0, 4).map((x, i) => (
            <div key={i} style={{ display: "flex", width: 450 }}>
              <StatTile value={fmt(x.value)} label={x.label} accent={i % 2 === 0 ? accent : "#fcd34d"} />
            </div>
          ))}
        </div>
      )}

      {slide.kind === "ranking" && people.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 36 }}>
          {people.map((p, i) => <RankRow key={i} place={p.place ?? i + 1} name={p.name} avatar={p.avatar} value={p.note} />)}
        </div>
      )}

      {slide.kind !== "ranking" && people.length > 0 && items.length === 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 26, marginTop: 40 }}>
          {people.map((p, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 200 }}>
              <StaticLookAvatar person={{ ...p, image: p.avatar }} size={people.length > 3 ? 130 : 170} ring={accent} />
              <div style={{ display: "flex", fontSize: 30, fontWeight: 700, marginTop: 18, ...nameStyle(p.look, true) }}>{cut(p.name, 14)}</div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 36 }}>
          {items.map((it, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, padding: "16px 20px", borderRadius: 26,
              background: "rgba(255,255,255,0.05)", border: `2px solid ${hexA(accent, 0.25)}` }}>
              {it.thumb
                ? <img src={it.thumb} alt="" width={176} height={99} style={{ borderRadius: 14, objectFit: "cover" }} />
                : <div style={{ display: "flex", width: 12, height: 72, borderRadius: 6, background: accent }} />}
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>{cut(it.title, 34)}</div>
                {it.subtitle && <div style={{ display: "flex", fontSize: 26, color: BRAND.textDim, marginTop: 4 }}>{cut(it.subtitle, 48)}</div>}
                {it.people && it.people.length > 0 && <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: accent, marginTop: 4 }}>{cut(it.people.map(p => p.name).join(", "), 40)}</div>}
              </div>
              {it.badge && <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: accent }}>{it.badge}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export async function rewindCard({ id, params, viewerId, format }: CardContext): Promise<CardResult | null> {
  const parsed = parseNewsSlug(id);
  if (!parsed) return null;
  const issue = await getIssue(parsed.year, parsed.month);
  if (!issue) return null;
  const key = params.get("s") ?? "cover";
  const personal = key === "personal";
  if (personal && !viewerId) return null;
  const data = await buildIssue(issue, personal ? viewerId : null, { audience: personal ? "member" : "public" });
  const slide = data.slides.find(s => s.key === key) ?? data.slides[0];
  if (!slide) return null;
  return {
    kicker: `${NEWS_BRAND.rewind.name.toUpperCase()} #${data.number} · ${data.label.toUpperCase()}`,
    accent: slide.accent,
    backdrop: await loadImage(slide.image ?? null),
    cta: personal ? "Mein Monat bei OMA" : "Die ganze Ausgabe ansehen",
    body: await slideBody(slide, format === "story"),
    link: { kind: "rewind", id },
  };
}

export async function replayCard({ viewerId, now, format, params }: CardContext): Promise<CardResult | null> {
  if (!viewerId) return null;
  // Einzelne Folie (?s=<Schlüssel>) — fürs Karussell „Alle Folien teilen“; ohne s: Zusammenfassung „Meine Woche“
  const key = params.get("s");
  if (key && key !== "summary") {
    const slides = await loadReplaySlides(viewerId, now, { forSharing: true });
    const slide = slides?.find(x => x.key === key);
    if (!slide) return null;
    const week = /KW (\d+)/.exec(slides![0].kicker)?.[1];
    return {
      kicker: `DEIN REPLAY${week ? ` · KW ${week}` : ""}`,
      accent: slide.accent,
      backdrop: await loadImage(slide.image ?? null),
      cta: "Spiel mit uns",
      body: await slideBody(slide, format === "story"),
      link: { kind: "replay", id: lastWeekKey(now) },
    };
  }
  const [week, user] = await Promise.all([
    loadWeekData(viewerId, now, { full: true }),
    prisma.user.findUnique({ where: { id: viewerId }, select: personSelect }),
  ]);
  if (!week || !user) return null;
  const me = cardPerson(user, viewerId);
  const [avatar, look] = await Promise.all([loadAvatar(me.image), getUserLook(viewerId).catch(() => ({}))]);
  const story = format === "story";
  const tiles = ([
    [week.events, week.events === 1 ? "Event" : "Events"],
    [week.wins, week.wins === 1 ? "Sieg" : "Siege"],
    [week.rankPoints, "Rang-Punkte"],
    [week.coins, "Münzen"],
    [week.quests, week.quests === 1 ? "Quest erfüllt" : "Quests erfüllt"],
  ] as const).filter(([v]) => v > 0).slice(0, 4);
  const accent = NEWS_BRAND.replay.color;

  return {
    kicker: `DEIN REPLAY · KW ${week.week}`,
    accent,
    cta: "Spiel mit uns",
    link: { kind: "replay", id: week.weekKey },
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <StaticLookAvatar person={{ id: viewerId, name: me.name, image: avatar, look }} size={story ? 150 : 124} ring={accent} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: BRAND.textDim, ...nameStyle(look, true) }}>{cut(me.name, 22)}</div>
            <div style={{ display: "flex", fontSize: story ? 80 : 66, fontWeight: 800, lineHeight: 1.05 }}>Meine Woche</div>
          </div>
        </div>
        <Sub text={week.label} />
        {tiles.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 36 }}>
            {tiles.map(([v, l], i) => (
              <div key={l} style={{ display: "flex", width: 450 }}>
                <StatTile value={fmt(v)} label={l} accent={i % 2 === 0 ? accent : BRAND.tealLight} />
              </div>
            ))}
          </div>
        )}
        {week.rank !== null && <Sub text={`Platz ${week.rank} in der Monatsrangliste`} size={34} color={BRAND.text} />}
        {week.bests.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 30 }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: accent }}>BESTWERTE</div>
            {week.bests.slice(0, story ? 3 : 2).map((b, i) => <div key={i} style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{cut(b.title, 40)}</div>)}
          </div>
        )}
      </div>
    ),
  };
}
