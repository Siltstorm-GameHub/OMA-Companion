/* eslint-disable @next/next/no-img-element -- Satori rendert kein next/image */
import type { ReactElement } from "react";
import { prisma } from "@/lib/prisma";
import { BRAND } from "@/lib/brand";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { getBerlinDateParts, startOfBerlinDay } from "@/lib/time";
import { getWanderpokal, wanderpokalForGenre, WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";
import { eventWanderpokalKey } from "@/lib/wanderpokal-event";
import { loadSeriesRanking } from "@/lib/seriesRanking";
import { buildYearReview } from "@/lib/year-review";
import { buildStorySlides } from "@/lib/year-story";
import { cardPerson, emblemDataUri, loadAvatar, loadImage, personSelect, type CardPerson } from "./assets";
import { Avatar, Pill, RankRow, StatTile, cut, hexA } from "./frame";
import type { ShareFormat, ShareKind } from "./kinds";
import { replayCard, rewindCard } from "./news-cards";

/**
 * Inhalte der Share-Karten. Jede Karte lädt ihre Daten selbst und liefert Kopfzeile, Akzentfarbe,
 * Hintergrund und Inhalt; Rahmen, QR-Code und Link setzt die Route (app/api/share/[kind]/[id]).
 * null = gibt es nicht oder darf nicht geteilt werden (versteckt, fremder Jahresrückblick …).
 */

export interface CardContext {
  id:       string;
  format:   ShareFormat;
  params:   URLSearchParams;
  /** Angemeldete Person, die das Bild abruft (= wer teilt). Personalisiert die Karte. */
  viewerId: string | null;
  now:      Date;
}

export interface CardResult {
  kicker:    string;
  accent?:   string;
  backdrop?: string | null;
  cta?:      string;
  body:      ReactElement;
  /** Ziel für QR/Link, falls abweichend von kind/id. */
  link?:     { kind: ShareKind; id: string };
}

const DAY = 24 * 3600_000;
const DONE = ["finished", "archived", "cancelled"];

function dateLine(d: Date): string {
  const day = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(d);
  const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(d);
  return `${day} · ${time} Uhr`;
}

function countdown(start: Date, now: Date): string {
  if (start.getTime() <= now.getTime()) return "LÄUFT JETZT";
  const days = Math.round((startOfBerlinDay(start).getTime() - startOfBerlinDay(now).getTime()) / DAY);
  return days <= 0 ? "HEUTE" : days === 1 ? "MORGEN" : `NOCH ${days} TAGE`;
}

function nextTermLabel(start: Date, now: Date): string {
  const days = Math.round((startOfBerlinDay(start).getTime() - startOfBerlinDay(now).getTime()) / DAY);
  return days <= 0 ? "Nächster Termin heute" : days === 1 ? "Nächster Termin morgen" : `Nächster Termin in ${days} Tagen`;
}

function daysText(ms: number): string {
  const d = Math.floor(ms / DAY);
  return d < 1 ? "weniger als einen Tag" : d === 1 ? "einen Tag" : `${d} Tage`;
}

function sinceText(ms: number): string {
  const d = Math.floor(ms / DAY);
  return d < 1 ? "Seit heute" : d === 1 ? "Seit einem Tag" : `Seit ${d} Tagen`;
}

function join(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

async function withAvatars(people: CardPerson[]): Promise<(CardPerson & { avatar: string | null })[]> {
  return Promise.all(people.map(async p => ({ ...p, avatar: await loadAvatar(p.image) })));
}

function Headline({ text, size = 92 }: { text: string; size?: number }) {
  return <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{text}</div>;
}

function Sub({ text, color = BRAND.textDim, size = 36 }: { text: string; color?: string; size?: number }) {
  return <div style={{ display: "flex", fontSize: size, color, marginTop: 14, lineHeight: 1.3 }}>{text}</div>;
}

/** Kasten "Es geht um den Wanderpokal …" bzw. Ergebniszeile mit kleinem Emblem. */
function TrophyBox({ emblem, title, text, color }: { emblem: string | null; title: string; text: string; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 40, padding: "22px 28px", borderRadius: 28,
      background: hexA(color, 0.12), border: `2px solid ${hexA("#fbbf24", 0.45)}` }}>
      {emblem && <img src={emblem} width={110} height={110} alt="" />}
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: "#fcd34d" }}>WANDERPOKAL {title.toUpperCase()}</div>
        <div style={{ display: "flex", fontSize: 32, marginTop: 8, lineHeight: 1.3 }}>{text}</div>
      </div>
    </div>
  );
}

async function coverFor(own: string | null | undefined, seriesCover: string | null | undefined, game: string | null | undefined): Promise<string | null> {
  return loadImage(own ?? seriesCover ?? (await getGameCoverUrlAsync(game)));
}

// ── Event: "Ich bin dabei!" ───────────────────────────────────────────────────────────────────

async function eventCard({ id, format, viewerId, now }: CardContext): Promise<CardResult | null> {
  const ev = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true, title: true, game: true, startAt: true, hidden: true, status: true, maxPlayers: true, coverImageUrl: true,
      genre: true, type: true, category: true, approvalStatus: true,
      series: { select: { name: true, hidden: true, genre: true, coverImageUrl: true, approvalStatus: true } },
      registrations: { where: { role: "player" }, orderBy: { joinedAt: "asc" }, select: { userId: true, user: { select: personSelect } } },
    },
  });
  if (!ev || ev.hidden || ev.series?.hidden) return null;
  if (["pending", "rejected"].includes(ev.approvalStatus ?? "") || ["pending", "rejected"].includes(ev.series?.approvalStatus ?? "")) return null;

  const people = ev.registrations.map(r => cardPerson(r.user, viewerId));
  const me = people.find(p => p.id === viewerId) ?? null;
  const shown = await withAvatars([...(me ? [me] : []), ...people.filter(p => p.id !== viewerId)].slice(0, format === "story" ? 7 : 6));
  const rest = people.length - shown.length;

  const trophyKey = eventWanderpokalKey(ev);
  const trophy = trophyKey ? getWanderpokal(trophyKey) : null;
  const [backdrop, emblem, holders] = await Promise.all([
    coverFor(ev.coverImageUrl, ev.series?.coverImageUrl, ev.game),
    trophy ? emblemDataUri(trophy.key, { size: 220 }) : Promise.resolve(null),
    trophy
      ? prisma.wanderpocalHolder.findMany({ where: { scopeType: WANDERPOKAL_SCOPE, scopeValue: trophy.key }, select: { user: { select: personSelect } } })
      : Promise.resolve([]),
  ]);
  const holderNames = holders.map(h => cardPerson(h.user, viewerId).name);
  const iHold = holders.some(h => h.user.id === viewerId);
  const finished = DONE.includes(ev.status);
  const meAvatar = me ? shown[0]?.avatar ?? null : null;

  return {
    kicker: finished ? (me ? "ICH WAR DABEI" : "EVENT") : me ? "ICH BIN DABEI" : "SEI DABEI",
    accent: trophy?.color ?? BRAND.teal,
    backdrop,
    cta: finished ? "Alle Ergebnisse in der App" : me ? "Melde dich auch an!" : "Jetzt anmelden",
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        {me && !finished && (
          <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: 36 }}>
            <Avatar src={meAvatar} name={me.name} size={110} />
            <div style={{ display: "flex", fontSize: 58, fontWeight: 800, color: BRAND.tealLight }}>Ich bin dabei!</div>
          </div>
        )}
        {ev.series && <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 3, color: BRAND.textDim, marginBottom: 10 }}>{cut(ev.series.name.toUpperCase(), 40)}</div>}
        <Headline text={cut(ev.title, format === "story" ? 60 : 48)} size={format === "story" ? 92 : 80} />
        {ev.game && ev.game !== ev.title && <Sub text={ev.game} color={BRAND.tealLight} size={40} />}
        <Sub text={dateLine(ev.startAt)} />
        <div style={{ display: "flex", gap: 16, marginTop: 28 }}>
          {!finished && <Pill text={countdown(ev.startAt, now)} color="#fbbf24" />}
          <Pill text={ev.maxPlayers ? `${people.length} von ${ev.maxPlayers} Plätzen` : `${people.length} dabei`} />
        </div>
        {shown.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", marginTop: 34 }}>
            {shown.map((p, i) => (
              <div key={p.id} style={{ display: "flex", marginLeft: i === 0 ? 0 : -18 }}>
                <Avatar src={p.avatar} name={p.name} size={86} ring={p.id === viewerId ? BRAND.tealLight : "#3f3f56"} />
              </div>
            ))}
            {rest > 0 && <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: BRAND.textDim, marginLeft: 20 }}>+{rest}</div>}
          </div>
        )}
        {trophy && (
          <TrophyBox emblem={emblem} title={trophy.title} color={trophy.color}
            text={holderNames.length === 0 ? "Noch nie vergeben – wer gewinnt, holt ihn sich zuerst."
              : iHold ? "Ich verteidige meinen Titel!"
              : `${join(holderNames)} ${holderNames.length > 1 ? "verteidigen" : "verteidigt"} den Titel.`} />
        )}
      </div>
    ),
  };
}

// ── Ergebnis: Podium + eigene Platzierung ────────────────────────────────────────────────────

function parseIds(json: string | null | undefined, key?: string): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    const arr = key ? (v as Record<string, unknown> | null)?.[key] : v;
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

async function resultCard(ctx: CardContext): Promise<CardResult | null> {
  if (ctx.params.get("p") === "umfrage") return resultPollCard(ctx);
  const { id, format, viewerId } = ctx;
  const ev = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true, title: true, game: true, startAt: true, hidden: true, status: true, coverImageUrl: true,
      finalRankingJson: true, completionData: true,
      series: { select: { name: true, hidden: true, coverImageUrl: true } },
      _count: { select: { registrations: { where: { role: "player" } } } },
    },
  });
  // Auch in der Umfragephase ("umfrage") steht die Platzierung schon fest — nur die Abstimmung läuft noch.
  if (!ev || ev.hidden || ev.series?.hidden || !RESULT_STATUSES.includes(ev.status)) return null;
  const voting = ev.status === "umfrage";

  let ranking = parseIds(ev.finalRankingJson);
  if (ranking.length === 0) ranking = parseIds(ev.completionData, "eventWinnerIds");
  const total = Math.max(ev._count.registrations, ranking.length);
  const myPlace = viewerId ? ranking.indexOf(viewerId) + 1 : 0;

  const users = await prisma.user.findMany({ where: { id: { in: ranking.slice(0, 3) } }, select: personSelect });
  const byId = new Map(users.map(u => [u.id, cardPerson(u, viewerId)]));
  const podium = await withAvatars(ranking.slice(0, 3).map(uid => byId.get(uid)).filter((p): p is CardPerson => !!p));

  const [reign, backdrop] = await Promise.all([
    prisma.wanderpokalReign.findFirst({ where: { OR: [{ startEventId: id }, { defenseEventIds: { has: id } }] } }),
    coverFor(ev.coverImageUrl, ev.series?.coverImageUrl, ev.game),
  ]);
  const trophy = reign ? getWanderpokal(reign.trophy) : null;
  const emblem = trophy ? await emblemDataUri(trophy.key, { size: 220 }) : null;
  let trophyText = "";
  if (reign && trophy) {
    const holderUsers = await prisma.user.findMany({ where: { id: { in: [...reign.holderIds, ...reign.previousHolderIds] } }, select: personSelect });
    const nm = (ids: string[]) => join(ids.map(uid => holderUsers.find(u => u.id === uid)).filter(Boolean).map(u => cardPerson(u!, viewerId).name));
    const plural = reign.holderIds.length > 1;
    trophyText = reign.startEventId !== id
      ? `${nm(reign.holderIds)} ${plural ? "verteidigen" : "verteidigt"} den Titel.`
      : reign.previousHolderIds.length
      ? `${nm(reign.holderIds)} ${plural ? "nehmen" : "nimmt"} ${nm(reign.previousHolderIds)} den Pokal ab.`
      : `${nm(reign.holderIds)} ${plural ? "holen" : "holt"} ihn sich als Erste.`;
  }

  const order = [1, 0, 2].map(i => podium[i]).filter(Boolean);
  const colors = ["#fbbf24", "#d1d5db", "#d97706"];
  const heights = format === "story" ? [260, 190, 140] : [190, 140, 100];

  return {
    kicker: myPlace > 0 ? (myPlace === 1 ? "ICH HABE GEWONNEN" : `ICH WURDE ${myPlace}.`) : "ERGEBNIS",
    accent: trophy?.color ?? "#fbbf24",
    backdrop,
    cta: voting ? "Stimm mit ab" : "Nächstes Mal bist du dabei",
    link: { kind: "result", id },
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Headline text={cut(ev.title, 50)} size={format === "story" ? 80 : 68} />
        <Sub text={`${ev.game && ev.game !== ev.title ? `${ev.game} · ` : ""}${total} Teilnehmende`} />
        {voting && <Sub text="Die Abstimmung läuft noch – mach mit!" color="#f9a8d4" size={30} />}
        {myPlace > 0 && (
          <div style={{ display: "flex", marginTop: 24 }}>
            <Pill text={myPlace === 1 ? "Ich habe gewonnen!" : `Ich wurde ${myPlace}. von ${total}`} color="#fbbf24" />
          </div>
        )}
        {order.length > 0 && (
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 24, marginTop: 50 }}>
            {order.map(p => {
              const place = podium.indexOf(p) + 1;
              return (
                <div key={p.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 280 }}>
                  <Avatar src={p.avatar} name={p.name} size={place === 1 ? 150 : 118} ring={colors[place - 1]} />
                  <div style={{ display: "flex", fontSize: 32, fontWeight: 700, marginTop: 14, marginBottom: 16 }}>{cut(p.name, 14)}</div>
                  <div style={{ display: "flex", justifyContent: "center", width: 250, height: heights[place - 1], borderRadius: "24px 24px 0 0",
                    background: place === 1 ? "#fbbf24" : hexA(colors[place - 1], 0.22), borderTop: `4px solid ${colors[place - 1]}`, paddingTop: 14 }}>
                    <div style={{ display: "flex", fontSize: place === 1 ? 84 : 64, fontWeight: 800, color: place === 1 ? "#1a1206" : colors[place - 1] }}>{place}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {trophy && <TrophyBox emblem={emblem} title={trophy.title} color={trophy.color} text={trophyText} />}
      </div>
    ),
  };
}

const RESULT_STATUSES = ["finished", "umfrage"];

function remainingText(ms: number): string {
  const h = Math.ceil(ms / 3600_000);
  if (h <= 1) return "Noch weniger als eine Stunde";
  if (h < 48) return `Noch ${h} Stunden`;
  return `Noch ${Math.ceil(ms / DAY)} Tage`;
}

/** Antwort-Bezeichnung einer Umfrage mit eigenen Antworten (gespeichert als ["A", …] oder [{key, label}, …]). */
function customAnswerLabel(json: string | null, key: string): string {
  try {
    const arr = JSON.parse(json ?? "[]") as unknown[];
    for (const a of arr) {
      if (typeof a === "string" && a === key) return a;
      if (a && typeof a === "object" && (a as { key?: unknown }).key === key) return String((a as { label?: unknown }).label ?? key);
    }
  } catch { /* ignore */ }
  return key;
}

/**
 * Seite 2 der Ergebniskarte (?p=umfrage): die Umfragen des Events — laufend mit Restzeit, Stimmen und
 * Belohnung fürs Mitmachen, entschieden mit den Gewählten (z. B. MVP).
 */
async function resultPollCard({ id, format, viewerId, now }: CardContext): Promise<CardResult | null> {
  const ev = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true, title: true, game: true, hidden: true, status: true, coverImageUrl: true,
      series: { select: { hidden: true, coverImageUrl: true } },
      polls: {
        orderBy: { startAt: "asc" },
        select: {
          id: true, label: true, question: true, answerType: true, customAnswers: true, endAt: true,
          participationCoins: true, winnerCoins: true, winnerIds: true, rewardsPaid: true, excludedUserIds: true,
          votes: { select: { voterId: true, targetId: true, updatedAt: true } },
        },
      },
    },
  });
  if (!ev || ev.hidden || ev.series?.hidden || !RESULT_STATUSES.includes(ev.status)) return null;

  // Doppelt angelegte Umfragen (gleiches Label) zusammenführen — wie auf der Eventseite.
  type Poll = (typeof ev.polls)[number];
  const byLabel = new Map<string, Poll>();
  for (const p of ev.polls) {
    const prev = byLabel.get(p.label.trim());
    if (!prev) { byLabel.set(p.label.trim(), p); continue; }
    const votes = new Map(prev.votes.map(v => [v.voterId, v]));
    for (const v of p.votes) { const e = votes.get(v.voterId); if (!e || v.updatedAt > e.updatedAt) votes.set(v.voterId, v); }
    byLabel.set(p.label.trim(), {
      ...prev, votes: [...votes.values()], endAt: p.endAt > prev.endAt ? p.endAt : prev.endAt,
      rewardsPaid: prev.rewardsPaid || p.rewardsPaid,
      winnerIds: (prev.rewardsPaid && prev.winnerIds) ? prev.winnerIds : (p.rewardsPaid && p.winnerIds) ? p.winnerIds : null,
    });
  }

  const story = format === "story";
  const polls = [...byLabel.values()].slice(0, story ? 3 : 2).map(p => {
    const excluded = new Set(parseIds(p.excludedUserIds));
    const counts = new Map<string, number>();
    for (const v of p.votes) if (!excluded.has(v.targetId)) counts.set(v.targetId, (counts.get(v.targetId) ?? 0) + 1);
    let winners = p.rewardsPaid ? parseIds(p.winnerIds) : [];
    const open = !p.rewardsPaid && p.endAt > now;
    if (!open && winners.length === 0 && counts.size > 0) {
      const max = Math.max(...counts.values());
      winners = [...counts].filter(([, c]) => c === max).map(([k]) => k);
    }
    const iVoted = !!viewerId && p.votes.some(v => v.voterId === viewerId);
    return { ...p, open, winners, iVoted, voteCount: p.votes.length };
  });
  const anyOpen = ev.status === "umfrage" && (polls.length === 0 || polls.some(p => p.open));

  const personIds = polls.filter(p => !p.open && p.answerType !== "custom").flatMap(p => p.winners.slice(0, 2));
  const users = personIds.length ? await prisma.user.findMany({ where: { id: { in: personIds } }, select: personSelect }) : [];
  const people = new Map((await withAvatars(users.map(u => cardPerson(u, viewerId)))).map(p => [p.id, p]));
  const backdrop = await coverFor(ev.coverImageUrl, ev.series?.coverImageUrl, ev.game);
  const pink = "#f472b6";

  return {
    kicker: anyOpen ? "JETZT ABSTIMMEN" : "UMFRAGE-ERGEBNIS",
    accent: pink,
    backdrop,
    cta: anyOpen ? "Stimm mit ab" : "Nächstes Mal bist du dabei",
    link: { kind: "result", id },
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Headline text={cut(ev.title, 50)} size={story ? 72 : 60} />
        <Sub text={anyOpen ? "Die Spiele sind vorbei – jetzt entscheidet die Community." : "So hat die Community abgestimmt."} />
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 40 }}>
          {polls.length === 0 && anyOpen && (
            <div style={{ display: "flex", padding: "28px 32px", borderRadius: 28, fontSize: 34, background: hexA(pink, 0.12), border: `2px solid ${hexA(pink, 0.45)}` }}>
              Die Umfrage läuft – stimm jetzt ab!
            </div>
          )}
          {polls.map(p => {
            const winnerPeople = p.answerType === "custom" ? [] : p.winners.slice(0, 2).map(w => people.get(w)).filter((x): x is NonNullable<typeof x> => !!x);
            const winnerText = p.answerType === "custom" ? join(p.winners.map(w => customAnswerLabel(p.customAnswers, w)))
              : join(winnerPeople.map(w => w.name));
            const meta = [
              `${p.voteCount} ${p.voteCount === 1 ? "Stimme" : "Stimmen"}`,
              p.open ? remainingText(p.endAt.getTime() - now.getTime()) : null,
              p.open && p.participationCoins > 0 ? `+${p.participationCoins} Münzen fürs Mitmachen` : null,
              p.open && p.iVoted ? "Ich habe abgestimmt" : null,
            ].filter(Boolean).join(" · ");
            return (
              <div key={p.id} style={{ display: "flex", flexDirection: "column", padding: "26px 30px", borderRadius: 28,
                background: p.open ? hexA(pink, 0.10) : "rgba(255,255,255,0.05)", border: `2px solid ${p.open ? hexA(pink, 0.45) : "rgba(255,255,255,0.10)"}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ display: "flex", fontSize: 24, fontWeight: 800, letterSpacing: 4, color: p.open ? "#f9a8d4" : "#fcd34d" }}>{cut(p.label.toUpperCase(), 24)}</div>
                  <div style={{ display: "flex", fontSize: 22, fontWeight: 700, padding: "4px 14px", borderRadius: 999,
                    color: p.open ? "#1a0610" : BRAND.textDim, background: p.open ? "#f9a8d4" : "rgba(255,255,255,0.08)" }}>{p.open ? "LÄUFT" : "ENTSCHIEDEN"}</div>
                </div>
                <div style={{ display: "flex", fontSize: story ? 38 : 34, fontWeight: 700, marginTop: 10, lineHeight: 1.2 }}>{cut(p.question, 70)}</div>
                {!p.open && p.winners.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 16 }}>
                    {winnerPeople.map(w => <Avatar key={w.id} src={w.avatar} name={w.name} size={64} ring="#fbbf24" />)}
                    <div style={{ display: "flex", fontSize: 34, fontWeight: 800, color: "#fcd34d" }}>{cut(winnerText, 36)}</div>
                  </div>
                )}
                {(p.open || p.winners.length === 0) && <div style={{ display: "flex", fontSize: 28, color: BRAND.textDim, marginTop: 12 }}>{meta}</div>}
              </div>
            );
          })}
        </div>
      </div>
    ),
  };
}

// ── Wanderpokal: neuer Halter / verteidigt / aktueller Stand ─────────────────────────────────

async function wanderpokalCard({ id, params, viewerId, now, format }: CardContext): Promise<CardResult | null> {
  const def = getWanderpokal(id);
  if (!def) return null;
  const eventId = params.get("e");
  const reign = eventId
    ? await prisma.wanderpokalReign.findFirst({ where: { trophy: def.key, OR: [{ startEventId: eventId }, { defenseEventIds: { has: eventId } }] } })
    : await prisma.wanderpokalReign.findFirst({ where: { trophy: def.key, endedAt: null } });
  if (!reign) return null;

  const mode: "new" | "first" | "defended" | "current" = !eventId ? "current"
    : reign.startEventId === eventId ? (reign.previousHolderIds.length ? "new" : "first") : "defended";
  const [users, ended, ev, emblem] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: [...reign.holderIds, ...reign.previousHolderIds] } }, select: personSelect }),
    mode === "new" ? prisma.wanderpokalReign.findFirst({ where: { trophy: def.key, endEventId: reign.startEventId } }) : Promise.resolve(null),
    eventId ? prisma.event.findUnique({ where: { id: eventId }, select: { title: true, hidden: true } }) : Promise.resolve(null),
    emblemDataUri(def.key, { size: format === "story" ? 500 : 380 }),
  ]);
  const person = (uid: string) => { const u = users.find(x => x.id === uid); return u ? cardPerson(u, viewerId) : null; };
  const holders = reign.holderIds.map(person).filter((p): p is CardPerson => !!p);
  const prev = reign.previousHolderIds.map(person).filter((p): p is CardPerson => !!p);
  const mine = !!viewerId && reign.holderIds.includes(viewerId);
  const team = holders.length > 1;
  const names = join(holders.map(h => h.name));
  const defenseNo = mode === "defended" && eventId ? reign.defenseEventIds.indexOf(eventId) + 1 : reign.defenses;

  const headline = mode === "current"
    ? (mine ? (team ? "Wir halten den Wanderpokal" : "Ich halte den Wanderpokal") : `${names} ${team ? "halten" : "hält"} den Wanderpokal`)
    : mode === "defended"
    ? (mine ? (team ? "Wir verteidigen den Wanderpokal" : "Ich verteidige den Wanderpokal") : `${names} ${team ? "verteidigen" : "verteidigt"} den Wanderpokal`)
    : (mine ? (team ? "Wir holen uns den Wanderpokal" : "Ich hole mir den Wanderpokal") : `${names} ${team ? "holen sich" : "holt sich"} den Wanderpokal`);
  const detail = mode === "new" && ended?.endedAt
    ? `${join(prev.map(p => p.name))} ${prev.length > 1 ? "hielten" : "hielt"} ihn ${daysText(ended.endedAt.getTime() - ended.startedAt.getTime())}.`
    : mode === "first" ? "Er war bisher noch nie vergeben."
    : mode === "defended" ? (defenseNo === 1 ? "Zum ersten Mal verteidigt." : `Schon zum ${defenseNo}. Mal verteidigt.`)
    : `${sinceText(now.getTime() - reign.startedAt.getTime())}${reign.defenses > 0 ? ` · ${reign.defenses}× verteidigt` : ""}.`;
  const avatars = await withAvatars(holders.slice(0, 4));

  return {
    kicker: mode === "defended" ? "TITEL VERTEIDIGT" : mode === "current" ? "WANDERPOKAL" : "NEUER HALTER",
    accent: def.color,
    cta: "Hol ihn dir beim nächsten Event",
    body: (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div style={{ display: "flex", position: "relative", alignItems: "center", justifyContent: "center", width: 760, height: format === "story" ? 700 : 520 }}>
          <div style={{ position: "absolute", display: "flex", width: 760, height: 760, borderRadius: 380,
            background: `radial-gradient(circle, rgba(251,191,36,0.38) 0%, rgba(251,191,36,0) 65%)` }} />
          {emblem && <img src={emblem} width={format === "story" ? 500 : 380} height={format === "story" ? 500 : 380} alt="" />}
        </div>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: BRAND.textDim, marginTop: 10 }}>{cut(headline, 52)}</div>
        <div style={{ display: "flex", fontSize: 96, fontWeight: 800, color: "#fcd34d", marginTop: 6 }}>{def.title}</div>
        <div style={{ display: "flex", fontSize: 34, color: BRAND.text, marginTop: 18 }}>{detail}</div>
        {ev && !ev.hidden && <div style={{ display: "flex", fontSize: 30, color: BRAND.textDim, marginTop: 10 }}>{cut(`beim ${ev.title}`, 48)}</div>}
        <div style={{ display: "flex", marginTop: 30 }}>
          {avatars.map((p, i) => (
            <div key={p.id} style={{ display: "flex", marginLeft: i === 0 ? 0 : -20 }}>
              <Avatar src={p.avatar} name={p.name} size={100} ring="#fbbf24" />
            </div>
          ))}
        </div>
      </div>
    ),
  };
}

// ── Eventreihe: Saisonstand + nächster Termin ────────────────────────────────────────────────

async function seriesCard({ id, format, viewerId, now }: CardContext): Promise<CardResult | null> {
  const series = await prisma.eventSeries.findUnique({
    where: { id },
    select: { id: true, name: true, hidden: true, approvalStatus: true, coverImageUrl: true, fixedGame: true, genre: true },
  });
  if (!series || series.hidden || ["pending", "rejected"].includes(series.approvalStatus ?? "")) return null;

  const [rankingData, next, backdrop] = await Promise.all([
    loadSeriesRanking(id).catch(() => null),
    prisma.event.findFirst({
      where: { seriesId: id, hidden: false, startAt: { gte: now }, status: { notIn: [...DONE, "umfrage"] } },
      orderBy: { startAt: "asc" }, select: { title: true, startAt: true },
    }),
    coverFor(null, series.coverImageUrl, series.fixedGame),
  ]);
  const ranking = rankingData?.ranking ?? [];
  const limit = format === "story" ? 5 : 3;
  const mine = viewerId ? ranking.find(r => r.userId === viewerId) : undefined;
  const rows = ranking.slice(0, limit);
  if (mine && mine.placement > limit) rows.push(mine);
  const users = await prisma.user.findMany({ where: { id: { in: rows.map(r => r.userId) } }, select: personSelect });
  const people = await withAvatars(rows.map(r => {
    const u = users.find(x => x.id === r.userId);
    return u ? cardPerson(u, viewerId) : { id: r.userId, name: r.displayName, image: null, hidden: false };
  }));

  return {
    kicker: mine ? `ICH BIN PLATZ ${mine.placement}` : "EVENTREIHE",
    accent: wanderpokalForGenre(series.genre)?.color ?? BRAND.teal,
    backdrop,
    cta: next ? "Spiel beim nächsten Termin mit" : "Schau dir die Reihe an",
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Headline text={cut(series.name, 40)} size={format === "story" ? 76 : 66} />
        {series.fixedGame && <Sub text={series.fixedGame} color={BRAND.tealLight} size={40} />}
        {next && (
          <div style={{ display: "flex", gap: 16, marginTop: 26 }}>
            <Pill text={nextTermLabel(next.startAt, now)} color="#fbbf24" />
          </div>
        )}
        {next && <Sub text={dateLine(next.startAt)} size={32} />}
        {rows.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 40 }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: BRAND.textDim }}>SAISONSTAND</div>
            {rows.map((r, i) => (
              <RankRow key={r.userId} place={r.placement} name={people[i].name} avatar={people[i].avatar}
                value={`${r.totalPoints} Pkt.`} highlight={r.userId === viewerId} />
            ))}
          </div>
        )}
      </div>
    ),
  };
}

// ── Mein Jahr (nur die eigene Person) ─────────────────────────────────────────────────────────

async function yearCard({ id, params, viewerId, format }: CardContext): Promise<CardResult | null> {
  if (!viewerId || viewerId !== id) return null;
  const currentYear = getBerlinDateParts().year;
  const y = parseInt(params.get("y") ?? "", 10);
  const year = Number.isFinite(y) && y >= 2020 && y <= currentYear ? y : currentYear - 1;
  const [user, review] = await Promise.all([
    prisma.user.findUnique({ where: { id }, select: personSelect }),
    buildYearReview(id, year),
  ]);
  if (!user) return null;
  const me = cardPerson(user, viewerId);
  const avatar = await loadAvatar(me.image);

  // Einzelne Folie aus dem Story-Modus (?s=<key>, lib/year-story.ts)
  const slideKey = params.get("s");
  const slide = slideKey && slideKey !== "outro"
    ? buildStorySlides(review, me.name).find(x => x.key === slideKey && x.shareable)
    : undefined;
  if (slide) {
    const emblems = slide.trophies ? await Promise.all(slide.trophies.slice(0, 4).map(t => emblemDataUri(t.key, { size: 170 }))) : [];
    return {
      kicker: `MEIN JAHR ${year}`,
      accent: slide.accent,
      cta: "Werde Teil der Community",
      body: (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 50 }}>
            <Avatar src={avatar} name={me.name} size={90} ring={slide.accent} />
            <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: BRAND.textDim }}>{cut(me.name, 22)}</div>
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 6, color: slide.accent }}>{slide.kicker}</div>
          {slide.value !== undefined
            ? <div style={{ display: "flex", fontSize: format === "story" ? 260 : 200, fontWeight: 800, lineHeight: 1, marginTop: 10 }}>{slide.value.toLocaleString("de-DE")}</div>
            : <div style={{ display: "flex", fontSize: format === "story" ? 110 : 90, fontWeight: 800, lineHeight: 1.05, marginTop: 16 }}>{cut(slide.big ?? "", 28)}</div>}
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700, marginTop: 18 }}>{slide.label}</div>
          {emblems.some(Boolean) && (
            <div style={{ display: "flex", gap: 20, marginTop: 36 }}>
              {emblems.map((e, i) => e && (
                <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 200 }}>
                  <img src={e} width={170} height={170} alt="" />
                  <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#fcd34d", marginTop: 6 }}>{getWanderpokal(slide.trophies![i].key)?.title ?? ""}</div>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 30 }}>
            {slide.lines.slice(0, 2).map((l, i) => <div key={i} style={{ display: "flex", fontSize: 38, color: BRAND.textDim, lineHeight: 1.3 }}>{cut(l, 70)}</div>)}
            {(slide.list ?? []).map((g, i) => <div key={g} style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>{`${i + 2}. ${cut(g, 30)}`}</div>)}
          </div>
        </div>
      ),
    };
  }

  const months = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const fmt = (n: number) => n.toLocaleString("de-DE");
  const tiles: [string, string][] = [
    [fmt(review.eventsAttended), "Events gespielt"],
    [fmt(review.eventWins), "Siege"],
    [`+${fmt(review.rankPointsEarned)}`, "Rang-Punkte"],
    [fmt(review.wanderpokale.length), review.wanderpokale.length === 1 ? "Wanderpokal" : "Wanderpokale"],
    [fmt(review.tournamentsPlayed), "Turniere"],
    [fmt(review.voiceHoursEstimate), "Stunden im Voice"],
  ];
  const shownTiles = format === "story" ? tiles : tiles.slice(0, 4);
  const emblems = await Promise.all([...new Set(review.wanderpokale.map(w => w.trophy))].slice(0, 5).map(t => emblemDataUri(t, { size: 140 })));

  return {
    kicker: `MEIN JAHR ${year}`,
    accent: BRAND.teal,
    cta: "Werde Teil der Community",
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Avatar src={avatar} name={me.name} size={130} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: BRAND.textDim }}>{cut(me.name, 22)}</div>
            <div style={{ display: "flex", fontSize: 96, fontWeight: 800, lineHeight: 1 }}>{String(year)}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 44 }}>
          {shownTiles.map(([v, l], i) => (
            <div key={l} style={{ display: "flex", width: 450 }}>
              <StatTile value={v} label={l} accent={i % 2 === 0 ? BRAND.tealLight : "#fcd34d"} />
            </div>
          ))}
        </div>
        {review.topGames.length > 0 && <Sub text={`Am meisten gespielt: ${cut(review.topGames.slice(0, 3).join(", "), 60)}`} size={32} />}
        {review.busiestMonth && <Sub text={`Aktivster Monat: ${months[review.busiestMonth.month - 1] ?? ""}`} size={32} />}
        {emblems.some(Boolean) && (
          <div style={{ display: "flex", gap: 18, marginTop: 28 }}>
            {emblems.map((e, i) => e && <img key={i} src={e} width={110} height={110} alt="" />)}
          </div>
        )}
      </div>
    ),
  };
}

// ── Diese Woche in der Community ─────────────────────────────────────────────────────────────

async function weekCard({ viewerId, now, format }: CardContext): Promise<CardResult | null> {
  const since = new Date(now.getTime() - 7 * DAY);
  const ahead = new Date(now.getTime() + 7 * DAY);
  const [finished, upcoming, reigns] = await Promise.all([
    prisma.event.findMany({
      where: { status: "finished", hidden: false, OR: [{ completedAt: { gte: since, lte: now } }, { completedAt: null, startAt: { gte: since, lte: now } }] },
      select: { id: true, title: true, registrations: { where: { role: "player" }, select: { userId: true } } },
    }),
    prisma.event.findMany({
      where: { hidden: false, startAt: { gt: now, lte: ahead }, status: { notIn: [...DONE, "umfrage"] },
        OR: [{ approvalStatus: null }, { approvalStatus: { notIn: ["pending", "rejected"] } }] },
      orderBy: { startAt: "asc" }, select: { title: true, startAt: true },
    }),
    prisma.wanderpokalReign.findMany({ where: { startedAt: { gte: since, lte: now } }, orderBy: { startedAt: "desc" }, take: 3 }),
  ]);
  const players = new Set(finished.flatMap(e => e.registrations.map(r => r.userId)));
  const top = [...finished].sort((a, b) => b.registrations.length - a.registrations.length)[0];
  const users = await prisma.user.findMany({ where: { id: { in: reigns.flatMap(r => r.holderIds) } }, select: personSelect });
  const handovers = await Promise.all(reigns.map(async r => ({
    trophy: getWanderpokal(r.trophy),
    emblem: await emblemDataUri(r.trophy, { size: 120 }),
    names: join(r.holderIds.map(uid => users.find(u => u.id === uid)).filter(Boolean).map(u => cardPerson(u!, viewerId).name)),
  })));
  const d = (x: Date) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" }).format(x);

  return {
    kicker: "DIESE WOCHE",
    accent: BRAND.teal,
    cta: "Komm vorbei und spiel mit",
    link: { kind: "week", id: "community" },
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Headline text="Das war los in der Community" size={format === "story" ? 84 : 70} />
        <Sub text={`${d(since)} – ${d(now)}`} />
        <div style={{ display: "flex", gap: 20, marginTop: 36 }}>
          <StatTile value={String(finished.length)} label={finished.length === 1 ? "Event" : "Events"} />
          <StatTile value={String(players.size)} label="Mitspielende" accent="#fcd34d" />
          <StatTile value={String(upcoming.length)} label="kommen bald" />
        </div>
        {top && top.registrations.length > 0 && <Sub text={`Größtes Event: ${cut(top.title, 34)} (${top.registrations.length} dabei)`} size={32} color={BRAND.text} />}
        {handovers.filter(h => h.trophy).length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 34 }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: BRAND.textDim }}>NEUE POKALHALTER</div>
            {handovers.filter(h => h.trophy).map((h, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 22 }}>
                {h.emblem && <img src={h.emblem} width={84} height={84} alt="" />}
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", fontSize: 32, fontWeight: 800, color: "#fcd34d" }}>{h.trophy!.title}</div>
                  <div style={{ display: "flex", fontSize: 30 }}>{cut(h.names, 36)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {upcoming[0] && format === "story" && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 34, padding: "22px 28px", borderRadius: 28, background: "rgba(20,184,166,0.12)", border: "2px solid rgba(45,212,191,0.4)" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: BRAND.tealLight }}>ALS NÄCHSTES</div>
            <div style={{ display: "flex", fontSize: 38, fontWeight: 800, marginTop: 6 }}>{cut(upcoming[0].title, 34)}</div>
            <div style={{ display: "flex", fontSize: 30, color: BRAND.textDim, marginTop: 4 }}>{dateLine(upcoming[0].startAt)}</div>
          </div>
        )}
      </div>
    ),
  };
}

// ── Profil: Rang, Events, Wanderpokale ───────────────────────────────────────────────────────

async function profileCard({ id, viewerId, format }: CardContext): Promise<CardResult | null> {
  const user = await prisma.user.findUnique({ where: { id }, select: { ...personSelect, rankPoints: true, deletedAt: true } }).catch(() => null);
  if (!user || user.deletedAt || (user.shareCardHidden && viewerId !== id)) return null;
  const [place, attended, held, won] = await Promise.all([
    prisma.user.count({ where: { rankPoints: { gt: user.rankPoints }, deletedAt: null } }),
    prisma.eventRegistration.count({ where: { userId: id, attended: true } }),
    prisma.wanderpocalHolder.findMany({ where: { scopeType: WANDERPOKAL_SCOPE, userId: id }, select: { scopeValue: true } }),
    prisma.wanderpokalReign.count({ where: { holderIds: { has: id } } }),
  ]);
  const me = cardPerson(user, viewerId);
  const [avatar, emblems] = await Promise.all([
    loadAvatar(me.image),
    Promise.all(held.slice(0, 4).map(h => emblemDataUri(h.scopeValue, { size: 150 }))),
  ]);
  const own = viewerId === id;

  return {
    kicker: own ? "MEIN PROFIL" : "MITGLIED",
    accent: BRAND.teal,
    cta: "Spiel mit uns",
    body: (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <Avatar src={avatar} name={me.name} size={format === "story" ? 260 : 200} />
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, marginTop: 26 }}>{cut(me.name, 18)}</div>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: BRAND.tealLight, marginTop: 6 }}>
          {`Platz ${place + 1} · ${user.rankPoints.toLocaleString("de-DE")} Rang-Punkte`}
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 40, width: "100%" }}>
          <StatTile value={attended.toLocaleString("de-DE")} label="Events gespielt" />
          <StatTile value={String(won)} label={won === 1 ? "Wanderpokal geholt" : "Wanderpokale geholt"} accent="#fcd34d" />
        </div>
        {emblems.some(Boolean) && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 36 }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: BRAND.textDim }}>{own ? "MEINE POKALE" : "HÄLT GERADE"}</div>
            <div style={{ display: "flex", gap: 18, marginTop: 14 }}>
              {emblems.map((e, i) => e && (
                <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 170 }}>
                  <img src={e} width={130} height={130} alt="" />
                  <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: "#fcd34d", marginTop: 6 }}>{getWanderpokal(held[i].scopeValue)?.title ?? ""}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    ),
  };
}

export const CARDS: Record<ShareKind, (ctx: CardContext) => Promise<CardResult | null>> = {
  event:       eventCard,
  result:      resultCard,
  wanderpokal: wanderpokalCard,
  series:      seriesCard,
  year:        yearCard,
  week:        weekCard,
  profile:     profileCard,
  rewind:      rewindCard,
  replay:      replayCard,
};
