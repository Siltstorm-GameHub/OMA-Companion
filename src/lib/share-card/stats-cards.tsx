import type { ReactElement } from "react";
import { prisma } from "@/lib/prisma";
import { BRAND } from "@/lib/brand";
import { eventHasPlacement } from "@/lib/event-placement";
import { isNotHeld } from "@/lib/event-completion";
import { formatDecimal } from "@/lib/format-number";
import { eventPayout } from "@/lib/placement-rewards";
import { plainExcerpt } from "@/lib/report-text";
import { parseLegacyStandings, parseSeriesCompletion, parseStatConfig, seasonPlacements } from "@/lib/series-seasons";
import { teamEntriesAsUsers } from "@/lib/team-entries";
import { formatBerlinDate, formatBerlinDateTime } from "@/lib/time";
import { FORMAT_LABELS } from "@/lib/tournament-formats";
import { wanderpokalForGenre } from "@/lib/wanderpocal";
import { cardPerson, coverFor, loadAvatar, personSelect, qrDataUri, shareLink, withAvatars, type CardPerson } from "./assets";
import type { CardContext, CardResult } from "./cards";
import { Avatar, cut, Headline, hexA, Pill, RankRow, StatTile, Sub } from "./frame";
import type { SharePage } from "./kinds";
import type { RaceData } from "./series-race";
import {
  buildSeriesStats, eventHighlights, eventPersonal, eventRanking, eventTiles, seriesHighlights, seriesPersonal, seriesTiles, termWinners,
  type Highlight, type SeriesStats, type Tile,
} from "./share-stats";

/**
 * Zusatzfolien beim Teilen von Events und Reihen (?p=<schlüssel>): Zahlen, Bestwerte, Rangliste, eigene
 * Bilanz, Platzierungs-Verlauf … Welche es gibt, sagt eventPages()/seriesPages() — der Teilen-Dialog holt
 * die Liste über /api/share/<kind>/<id>/pages und lässt auswählen. Berechnung: share-stats.ts.
 */

const GOLD = "#fbbf24";
const RESULT_STATUSES = ["finished", "umfrage"];
const blocked = (s: string | null | undefined) => s === "pending" || s === "rejected";

// ── Bausteine ────────────────────────────────────────────────────────────────

function Label({ text }: { text: string }) {
  return <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: BRAND.textDim }}>{text}</div>;
}

function Page({ title, sub, story, children }: { title: string; sub: string; story: boolean; children: ReactElement }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Headline text={title} size={title.length > 20 ? 56 : story ? 80 : 68} />
      <Sub text={cut(sub, 56)} size={34} />
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 44 : 34 }}>{children}</div>
    </div>
  );
}

function Tiles({ tiles, accent }: { tiles: Tile[]; accent?: string }) {
  const rows: Tile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 20 }}>
          {r.map(t => <StatTile key={t.label} value={cut(t.value, 10)} label={cut(t.label, 28)} accent={accent} />)}
        </div>
      ))}
    </div>
  );
}

/** Namen und Bilder zu User- und Team-IDs; wer Karten abgeschaltet hat, erscheint als "Mitglied" */
async function loadPeople(ids: string[], viewerId: string | null): Promise<Map<string, CardPerson>> {
  const want = [...new Set(ids)];
  if (want.length === 0) return new Map();
  const users = await prisma.user.findMany({ where: { id: { in: want } }, select: personSelect });
  const out = new Map(users.map(u => [u.id, cardPerson(u, viewerId)]));
  const missing = want.filter(id => !out.has(id));
  if (missing.length > 0) for (const [id, t] of await teamEntriesAsUsers(missing)) out.set(id, { id, name: t.name, image: t.image, hidden: false });
  return out;
}

const unknown = (id: string): CardPerson => ({ id, name: "Mitglied", image: null, hidden: true });

function namesOf(ids: string[], people: Map<string, CardPerson>, max = 2): string {
  const names = ids.slice(0, max).map(id => (people.get(id) ?? unknown(id)).name);
  return ids.length > max ? `${names.join(", ")} +${ids.length - max}` : names.join(" & ");
}

async function HighlightList({ list, story, viewerId, accent }: { list: Highlight[]; story: boolean; viewerId: string | null; accent: string }): Promise<ReactElement> {
  const shown = list.slice(0, story ? 6 : 5);
  const people = await loadPeople(shown.flatMap(h => h.ids), viewerId);
  const avatars = await Promise.all(shown.map(h => loadAvatar(people.get(h.ids[0])?.image)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {shown.map((h, i) => (
        <div key={h.label} style={{ display: "flex", alignItems: "center", gap: 24, padding: "14px 26px", borderRadius: 26,
          background: viewerId && h.ids.includes(viewerId) ? "rgba(20,184,166,0.16)" : "rgba(255,255,255,0.05)",
          border: `2px solid ${viewerId && h.ids.includes(viewerId) ? "rgba(45,212,191,0.55)" : "rgba(255,255,255,0.08)"}` }}>
          <Avatar src={avatars[i]} name={(people.get(h.ids[0]) ?? unknown("")).name} size={78} ring={accent} />
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 25, fontWeight: 600, color: BRAND.textDim }}>{cut(h.label, 34)}</div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, marginTop: 2 }}>{cut(namesOf(h.ids, people), 24)}</div>
          </div>
          {h.value && <div style={{ display: "flex", fontSize: 34, fontWeight: 800, color: GOLD }}>{cut(h.value, 14)}</div>}
        </div>
      ))}
    </div>
  );
}

// ── Event ────────────────────────────────────────────────────────────────────

async function loadEvent(id: string) {
  const ev = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true, title: true, game: true, description: true, startAt: true, endAt: true, hidden: true, status: true, approvalStatus: true, coverImageUrl: true, genre: true,
      type: true, format: true, category: true, seriesId: true, squadId: true, maxPlayers: true, maxTeams: true, teamMode: true, teamSize: true, spectatorMode: true,
      placementRewardsJson: true, statFields: true, statConfigJson: true, seriesEventConfigJson: true, completionData: true, finalRankingJson: true,
      series: { select: { name: true, hidden: true, approvalStatus: true, coverImageUrl: true, genre: true, seriesStatConfig: true, placementRewardsJson: true, squadId: true, category: true } },
      registrations: { orderBy: { joinedAt: "asc" }, select: { userId: true, role: true, teamEntryId: true } },
      matches: { select: {
        id: true, round: true, position: true, player1Id: true, player2Id: true, winnerId: true, score1: true, score2: true, playedAt: true, walkover: true,
        entries: { select: { userId: true, statsJson: true } },
      } },
      _count: { select: { polls: true } },
    },
  });
  if (!ev || ev.hidden || ev.series?.hidden || blocked(ev.approvalStatus) || blocked(ev.series?.approvalStatus)) return null;
  return { ...ev, seriesStatConfig: ev.series?.seriesStatConfig ?? null };
}
type LoadedEvent = NonNullable<Awaited<ReturnType<typeof loadEvent>>>;

const playersOf = (ev: LoadedEvent) => ev.registrations.filter(r => r.role !== "spectator");

/** Bilder, aus denen beim Teilen gewählt werden kann. Das erste (ohne p) ist die bisherige Karte. */
export async function eventPages(kind: "event" | "result", id: string, viewerId: string | null): Promise<SharePage[]> {
  const ev = await loadEvent(id);
  if (!ev) return [];
  const dabei: SharePage = { label: "Wer dabei ist", params: { p: "dabei" }, on: false };
  if (kind === "event") {
    return [
      { label: "Einladung", params: {}, on: true },
      { label: "Auf einen Blick", params: { p: "infos" }, on: false },
      ...(playersOf(ev).length > 1 ? [dabei] : []),
    ];
  }
  if (!RESULT_STATUSES.includes(ev.status) || isNotHeld(ev.completionData)) return [];
  const ranking = eventRanking(ev);
  const on = ev.status === "finished";
  return [
    { label: ranking.length > 0 ? "Platzierungen" : "Event", params: {}, on: true },
    ...(ranking.length > 3 ? [{ label: "Rangliste", params: { p: "rangliste" }, on }] : []),
    ...(ranking.length === 0 && playersOf(ev).length > 1 ? [{ ...dabei, on }] : []),
    ...(eventTiles(ev).length > 1 ? [{ label: "Zahlen", params: { p: "zahlen" }, on }] : []),
    ...(eventHighlights(ev).length > 0 ? [{ label: "Bestwerte", params: { p: "bestwerte" }, on }] : []),
    ...(viewerId && eventPersonal(ev, viewerId) ? [{ label: "Meine Bilanz", params: { p: "ich" }, on: false }] : []),
    ...(ev.status === "umfrage" || ev._count.polls > 0 ? [{ label: "Umfrage", params: { p: "umfrage" }, on: true }] : []),
  ];
}

function eventInfos(ev: LoadedEvent): { label: string; text: string }[] {
  const pay = eventPayout(ev);
  const reward = (r: { coins: number; rankPoints: number }) => [r.coins > 0 ? `${formatDecimal(r.coins)} Münzen` : "", r.rankPoints > 0 ? `${r.rankPoints} Rang-Punkte` : ""].filter(Boolean).join(" + ");
  const first = pay.placements.find(p => p.place === 1);
  const players = playersOf(ev).length;
  const teams = new Set(playersOf(ev).map(p => p.teamEntryId).filter(Boolean)).size;
  const part = reward({ coins: pay.participationCoins, rankPoints: pay.participationRankPoints });
  return [
    { label: "WANN", text: `${formatBerlinDateTime(ev.startAt, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr` },
    { label: "MODUS", text: [ev.format && eventHasPlacement(ev) ? FORMAT_LABELS[ev.format] ?? "" : "Freies Spiel ohne Platzierung", ev.teamMode ? `Teams${ev.teamSize ? ` zu ${ev.teamSize}` : ""}` : ""].filter(Boolean).join(" · ") },
    { label: "PLÄTZE", text: ev.teamMode ? (ev.maxTeams ? `${teams} von ${ev.maxTeams} Teams` : `${teams} ${teams === 1 ? "Team" : "Teams"} dabei`) : ev.maxPlayers ? `${players} von ${ev.maxPlayers} belegt` : `${players} dabei, ohne Obergrenze` },
    { label: "FÜRS MITMACHEN", text: part },
    { label: "FÜR DEN SIEG", text: first ? reward(first) : "" },
  ].filter(x => x.text);
}

/** Zusatzfolie eines Events; null = gibt es für dieses Event nicht */
export async function eventExtraCard(kind: "event" | "result", { id, format, params, viewerId }: CardContext): Promise<CardResult | null> {
  const page = params.get("p");
  const ev = await loadEvent(id);
  if (!ev || (kind === "result" && !RESULT_STATUSES.includes(ev.status))) return null;
  const story = format === "story";
  const accent = kind === "result" ? GOLD : wanderpokalForGenre(ev.series?.genre ?? ev.genre)?.color ?? BRAND.teal;
  const make = async (kicker: string, title: string, body: ReactElement, cta?: string): Promise<CardResult> => ({
    kicker, accent, backdrop: await coverFor(ev.coverImageUrl, ev.series?.coverImageUrl, ev.game),
    cta: cta ?? (kind === "result" ? "Nächstes Mal bist du dabei" : "Jetzt anmelden"),
    link: { kind, id },
    body: <Page title={title} sub={title === ev.title ? ev.game ?? "" : ev.title} story={story}>{body}</Page>,
  });

  if (page === "infos" && kind === "event") {
    const text = story && ev.description ? plainExcerpt(ev.description, 110) : "";
    return make("AUF EINEN BLICK", cut(ev.title, 32), (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {text && <div style={{ display: "flex", fontSize: 32, lineHeight: 1.4, color: "rgba(255,255,255,0.8)", marginBottom: 14 }}>{text}</div>}
        {eventInfos(ev).map(i => (
          <div key={i.label} style={{ display: "flex", flexDirection: "column", padding: "16px 28px", borderRadius: 24, background: "rgba(255,255,255,0.05)", border: "2px solid rgba(255,255,255,0.08)" }}>
            <Label text={i.label} />
            <div style={{ display: "flex", fontSize: 36, fontWeight: 700, marginTop: 4 }}>{cut(i.text, 46)}</div>
          </div>
        ))}
      </div>
    ));
  }

  if (page === "dabei") {
    const ids = playersOf(ev).map(r => r.userId);
    if (ids.length === 0) return null;
    const ordered = viewerId && ids.includes(viewerId) ? [viewerId, ...ids.filter(x => x !== viewerId)] : ids;
    const limit = story ? 14 : 10;
    const shown = ordered.slice(0, ordered.length > limit ? limit - 1 : limit);
    const people = await loadPeople(shown, viewerId);
    const list = await withAvatars(shown.map(x => people.get(x) ?? unknown(x)));
    const rest = ordered.length - shown.length;
    return make("MIT DABEI", kind === "result" ? "Das waren wir" : "Wir sind dabei", (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
        {list.map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, width: 450, padding: "12px 18px", borderRadius: 24, background: "rgba(255,255,255,0.05)" }}>
            <Avatar src={p.avatar} name={p.name} size={72} ring={p.id === viewerId ? BRAND.tealLight : "#3f3f56"} />
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{cut(p.name, 17)}</div>
          </div>
        ))}
        {rest > 0 && <div style={{ display: "flex", alignItems: "center", width: 450, padding: "12px 24px", fontSize: 34, fontWeight: 700, color: BRAND.textDim }}>und {rest} weitere</div>}
      </div>
    ));
  }

  if (kind !== "result") return null;

  if (page === "rangliste") {
    const ranking = eventRanking(ev);
    const limit = story ? 7 : 6;
    const team = ev.registrations.find(r => r.userId === viewerId)?.teamEntryId;
    const isMe = (x: string) => !!viewerId && (x === viewerId || x === team);
    const rows = ranking.slice(0, limit);
    const mine = ranking.find(r => isMe(r.id));
    if (mine && !rows.includes(mine)) rows[rows.length - 1] = mine;
    if (rows.length === 0) return null;
    const people = await loadPeople(rows.map(r => r.id), viewerId);
    const list = await withAvatars(rows.map(r => people.get(r.id) ?? unknown(r.id)));
    return make("RANGLISTE", "Endstand", (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {rows.map((r, i) => <RankRow key={r.id} place={r.place} name={list[i].name} avatar={list[i].avatar} value={r.value ? cut(r.value, 18) : undefined} highlight={isMe(r.id)} />)}
        {ranking.length > rows.length && <Sub text={`${ranking.length} Platzierte insgesamt`} size={28} />}
      </div>
    ));
  }
  if (page === "zahlen") {
    const tiles = eventTiles(ev);
    return tiles.length === 0 ? null : make("IN ZAHLEN", "Das Event in Zahlen", <Tiles tiles={tiles.slice(0, story ? 8 : 6)} />);
  }
  if (page === "bestwerte") {
    const list = eventHighlights(ev);
    return list.length === 0 ? null : make("BESTWERTE", "Wer ragte heraus?", await HighlightList({ list, story, viewerId, accent }));
  }
  if (page === "ich" && viewerId) {
    const mine = eventPersonal(ev, viewerId);
    if (!mine) return null;
    const me = (await withAvatars([(await loadPeople([viewerId], viewerId)).get(viewerId) ?? unknown(viewerId)]))[0];
    return make("MEINE BILANZ", me.name.length > 18 ? cut(me.name, 18) : me.name, (
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
          <Avatar src={me.avatar} name={me.name} size={150} ring={GOLD} />
          {mine.place !== null && <Pill text={`Platz ${mine.place} von ${mine.total}`} color={GOLD} />}
        </div>
        <Tiles tiles={mine.tiles.slice(0, story ? 8 : 4)} />
      </div>
    ));
  }
  return null;
}

// ── Reihe ────────────────────────────────────────────────────────────────────

async function loadSeries(id: string, viewerId: string | null) {
  const s = await prisma.eventSeries.findUnique({
    where: { id },
    select: {
      id: true, name: true, hidden: true, status: true, approvalStatus: true, coverImageUrl: true, fixedGame: true, genre: true, seasonNumber: true,
      seriesStatConfig: true, legacyStandings: true, seriesCompletionData: true,
      events: {
        orderBy: { startAt: "asc" },
        select: {
          id: true, title: true, game: true, hidden: true, startAt: true, status: true, type: true, completionData: true, finalRankingJson: true, goalStateJson: true,
          registrations: { select: { userId: true, role: true } },
          matches: { select: { playedAt: true, player1Id: true, player2Id: true, winnerId: true, entries: { select: { userId: true, statsJson: true } } } },
        },
      },
    },
  });
  if (!s || s.hidden || s.status === "planned" || blocked(s.approvalStatus)) return null;
  const archived = s.status === "archived";
  const done = parseSeriesCompletion(s.seriesCompletionData);
  const stats = buildSeriesStats(s.events, parseStatConfig(s.seriesStatConfig), parseLegacyStandings(s.legacyStandings),
    archived ? { finalRows: done.finalStandings?.rows, placements: seasonPlacements(done) } : {});
  return { ...s, archived, stats, viewerId };
}
type LoadedSeries = NonNullable<Awaited<ReturnType<typeof loadSeries>>>;

const nextTerms = (s: LoadedSeries, now: Date) => s.events.filter(e => !e.hidden && e.startAt >= now && (e.status === "open" || e.status === "closed"));
const wonTerms = (s: LoadedSeries) => s.stats.events.map((e, i) => ({ e, nr: i + 1, winners: termWinners(e) })).filter(t => t.winners.length > 0);

export async function seriesPages(id: string, viewerId: string | null, now: Date): Promise<{ pages: SharePage[]; race: boolean }> {
  const s = await loadSeries(id, viewerId);
  if (!s) return { pages: [], race: false };
  const on = s.archived;
  const race = s.stats.steps.length > 1 && s.stats.final.length > 1;
  return {
    race,
    pages: [
      { label: on ? "Endstand" : "Tabelle", params: {}, on: true },
      ...(race ? [{ label: "Verlauf", params: { p: "verlauf" }, on }] : []),
      ...(seriesTiles(s.stats).length > 0 ? [{ label: "Zahlen", params: { p: "zahlen" }, on }] : []),
      ...(seriesHighlights(s.stats).length > 0 ? [{ label: "Bestwerte", params: { p: "bestwerte" }, on }] : []),
      ...(wonTerms(s).length > 1 ? [{ label: "Termin-Sieger", params: { p: "sieger" }, on }] : []),
      ...(viewerId && seriesPersonal(s.stats, viewerId) ? [{ label: "Meine Bilanz", params: { p: "ich" }, on: false }] : []),
      ...(nextTerms(s, now).length > 0 ? [{ label: "Nächste Termine", params: { p: "termine" }, on: false }] : []),
    ],
  };
}

/** Feste Farbreihenfolge, auf Farbsehschwäche geprüft (Nachbarn gut trennbar); Namen stehen zusätzlich am Linienende */
const LINE_COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef"];

/** Platzierungen über alle Termine als Linien, beschriftet am rechten Rand */
async function PlacementChart({ stats, story, viewerId }: { stats: SeriesStats; story: boolean; viewerId: string | null }): Promise<ReactElement> {
  const top = stats.final.slice(0, story ? 7 : 6).map(r => r.userId);
  if (viewerId && !top.includes(viewerId) && stats.final.some(r => r.userId === viewerId)) top[top.length - 1] = viewerId;
  const people = await loadPeople(top, viewerId);
  const avatars = await Promise.all(top.map(id => loadAvatar(people.get(id)?.image)));
  const W = 600, H = story ? 720 : 560, PAD = 34;
  const n = stats.steps.length;
  const worst = Math.max(top.length, ...stats.steps.flatMap(s => s.rows.filter(r => top.includes(r.id)).map(r => r.rank)));
  // Weit hinten liegende Plätze laufen am unteren Rand zusammen, sonst wird vorn alles gequetscht
  const floor = Math.min(worst, top.length + 5);
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / Math.max(1, n - 1);
  const y = (rank: number) => PAD + ((Math.min(rank, floor) - 1) * (H - 2 * PAD)) / Math.max(1, floor - 1);
  const ends = top.map((id, i) => ({ id, i, rank: stats.steps[n - 1].rows.find(r => r.id === id)?.rank ?? floor }));
  // Beschriftungen mindestens eine Zeile auseinander
  const rowH = Math.min(story ? 88 : 80, (H - 10) / top.length);
  const ys: number[] = [];
  for (const e of [...ends].sort((a, b) => a.rank - b.rank)) ys.push(Math.max(y(e.rank), ys.length ? ys[ys.length - 1] + rowH : 0));
  const over = Math.max(0, (ys[ys.length - 1] ?? 0) - (H - PAD));
  for (let k = ys.length - 1, limit = H - PAD; over > 0 && k >= 0; k--) { ys[k] = Math.min(ys[k], limit); limit = ys[k] - rowH; }
  const sorted = [...ends].sort((a, b) => a.rank - b.rank);
  const date = (d: Date) => formatBerlinDate(d, { day: "numeric", month: "short" });
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", height: H, width: 920, position: "relative" }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
          {Array.from({ length: floor }, (_, r) => <line key={`g${r}`} x1={PAD} x2={W - PAD} y1={y(r + 1)} y2={y(r + 1)} stroke="rgba(255,255,255,0.08)" strokeWidth={2} />)}
          {[...ends].sort((a, b) => Number(a.id === viewerId) - Number(b.id === viewerId)).map(e => {
            const pts = stats.steps.flatMap((s, i) => { const r = s.rows.find(q => q.id === e.id); return r ? [{ x: x(i), y: y(r.rank) }] : []; });
            const d = pts.map((p, i) => {
              if (i === 0) return `M${p.x},${p.y}`;
              const q = pts[i - 1], m = (q.x + p.x) / 2;
              return `C${m},${q.y} ${m},${p.y} ${p.x},${p.y}`;
            }).join(" ");
            const last = pts[pts.length - 1];
            return (
              <g key={e.id}>
                {pts.length > 1 && <path d={d} fill="none" stroke={LINE_COLORS[e.i]} strokeWidth={e.id === viewerId ? 12 : 7} strokeLinecap="round" strokeLinejoin="round" />}
                {(n <= 12 ? pts : [pts[0], last]).filter(Boolean).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={11} fill={LINE_COLORS[e.i]} stroke="#0f0d1c" strokeWidth={4} />)}
              </g>
            );
          })}
        </svg>
        {sorted.map((e, k) => (
          <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 14, position: "absolute", left: W - 6, top: ys[k] - 32, width: 326, height: 64 }}>
            <div style={{ display: "flex", justifyContent: "flex-end", width: 48, fontSize: 32, fontWeight: 800 }}>{e.rank}.</div>
            <Avatar src={avatars[e.i]} name={(people.get(e.id) ?? unknown(e.id)).name} size={58} ring={LINE_COLORS[e.i]} />
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: e.id === viewerId ? BRAND.tealLight : BRAND.text }}>{cut((people.get(e.id) ?? unknown(e.id)).name, 12)}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", width: W - 2 * PAD + 60, marginLeft: PAD - 10, marginTop: 12, fontSize: 26, color: BRAND.textDim }}>
        <div style={{ display: "flex" }}>{date(stats.steps[0].startAt)}</div>
        <div style={{ display: "flex" }}>{date(stats.steps[n - 1].startAt)}</div>
      </div>
    </div>
  );
}

/** Zusatzfolie einer Reihe; null = gibt es für diese Reihe nicht */
export async function seriesExtraCard({ id, format, params, viewerId, now }: CardContext): Promise<CardResult | null> {
  const s = await loadSeries(id, viewerId);
  if (!s) return null;
  const page = params.get("p");
  const story = format === "story";
  const accent = wanderpokalForGenre(s.genre)?.color ?? BRAND.teal;
  const next = nextTerms(s, now);
  const make = async (kicker: string, title: string, body: ReactElement): Promise<CardResult> => ({
    kicker, accent, backdrop: await coverFor(null, s.coverImageUrl, s.fixedGame),
    cta: next.length > 0 ? "Spiel beim nächsten Termin mit" : "Schau dir die Reihe an",
    link: { kind: "series", id },
    body: <Page title={title} sub={s.name} story={story}>{body}</Page>,
  });

  // Einstieg ins Reel: verrät noch keine Platzierung
  if (page === "auftakt") {
    const facts = [`${s.stats.steps.length} ${s.stats.steps.length === 1 ? "Termin" : "Termine"}`, `${s.stats.final.length} Teilnehmende`];
    const name = cut(s.name, 60);
    return {
      ...(await make(s.archived ? "SAISON-RÜCKBLICK" : "ZWISCHENSTAND", "", <div style={{ display: "flex" }} />)),
      body: (
        <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
          {s.seasonNumber ? <Label text={`SAISON ${s.seasonNumber}`} /> : null}
          <Headline text={name} size={name.length > 30 ? 84 : 104} />
          <div style={{ display: "flex", gap: 18 }}>{facts.map(t => <Pill key={t} text={t} color={accent} />)}</div>
        </div>
      ),
    };
  }
  if (page === "verlauf") {
    if (s.stats.steps.length < 2 || s.stats.final.length < 2) return null;
    return make("PLATZIERUNGS-VERLAUF", s.archived ? "So lief die Saison" : "So läuft die Reihe", await PlacementChart({ stats: s.stats, story, viewerId }));
  }
  if (page === "zahlen") {
    const tiles = seriesTiles(s.stats);
    return tiles.length === 0 ? null : make("IN ZAHLEN", s.archived ? "Die Saison in Zahlen" : "Die Reihe in Zahlen", <Tiles tiles={tiles.slice(0, 6)} />);
  }
  if (page === "bestwerte") {
    const list = seriesHighlights(s.stats);
    return list.length === 0 ? null : make("BESTWERTE", "Wer ragte heraus?", await HighlightList({ list, story, viewerId, accent }));
  }
  if (page === "sieger") {
    const all = wonTerms(s);
    const shown = all.slice(-(story ? 7 : 6));
    if (shown.length === 0) return null;
    const people = await loadPeople(shown.flatMap(t => t.winners), viewerId);
    const avatars = await Promise.all(shown.map(t => loadAvatar(people.get(t.winners[0])?.image)));
    return make("TERMIN-SIEGER", all.length > shown.length ? `Die letzten ${shown.length} Sieger` : "Alle Termin-Sieger", (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {shown.map((t, i) => (
          <div key={t.e.id} style={{ display: "flex", alignItems: "center", gap: 22, padding: "12px 24px", borderRadius: 24, background: "rgba(255,255,255,0.05)", border: "2px solid rgba(255,255,255,0.08)" }}>
            <Avatar src={avatars[i]} name={namesOf(t.winners, people, 1)} size={68} ring={GOLD} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>{cut(namesOf(t.winners, people), 26)}</div>
              <div style={{ display: "flex", fontSize: 25, color: BRAND.textDim }}>{cut(`Termin ${t.nr}${!s.fixedGame && t.e.game && !t.e.hidden ? ` · ${t.e.game}` : ""}`, 40)}</div>
            </div>
            <div style={{ display: "flex", fontSize: 28, color: BRAND.textDim }}>{formatBerlinDate(t.e.startAt, { day: "numeric", month: "short" })}</div>
          </div>
        ))}
      </div>
    ));
  }
  if (page === "ich" && viewerId) {
    const mine = seriesPersonal(s.stats, viewerId);
    if (!mine) return null;
    const me = (await withAvatars([(await loadPeople([viewerId], viewerId)).get(viewerId) ?? unknown(viewerId)]))[0];
    return make(s.archived ? "MEINE SAISON" : "MEINE BILANZ", cut(me.name, 18), (
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
          <Avatar src={me.avatar} name={me.name} size={150} ring={GOLD} />
          <Pill text={`Platz ${mine.rank} von ${mine.total}`} color={GOLD} />
        </div>
        <Tiles tiles={mine.tiles.slice(0, story ? 8 : 4)} />
      </div>
    ));
  }
  if (page === "termine") {
    if (next.length === 0) return null;
    return make("NÄCHSTE TERMINE", "Sei dabei!", (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {next.slice(0, story ? 6 : 4).map(e => (
          <div key={e.id} style={{ display: "flex", flexDirection: "column", padding: "20px 28px", borderRadius: 26, background: hexA(accent, 0.12), border: `2px solid ${hexA(accent, 0.4)}` }}>
            <div style={{ display: "flex", fontSize: 38, fontWeight: 800 }}>{formatBerlinDateTime(e.startAt, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr</div>
            <div style={{ display: "flex", fontSize: 29, color: BRAND.textDim, marginTop: 4 }}>{cut(!s.fixedGame && e.game ? `${e.title} · ${e.game}` : e.title, 48)}</div>
          </div>
        ))}
      </div>
    ));
  }
  return null;
}

/** Erste Karte einer abgeschlossenen Saison: Podium-Plätze und Endtabelle */
export async function seasonFinalRows(id: string, viewerId: string | null) {
  const s = await loadSeries(id, viewerId);
  if (!s?.archived) return null;
  return s.stats.final.map(r => ({ userId: r.userId, placement: r.rank, totalPoints: r.totalPoints }));
}

/** Daten für den animierten Verlauf im Reel. Zeilen über die sichtbaren Plätze hinaus fallen weg, außer die eigene Person. */
export async function seriesRace(id: string, viewerId: string | null): Promise<RaceData | null> {
  const s = await loadSeries(id, viewerId);
  if (!s || s.stats.steps.length < 2 || s.stats.final.length < 2) return null;
  const KEEP = 10;
  // Der Rang nach dem Abschluss kann geteilt sein; die Zeilen im Bild bleiben eindeutig (Reihenfolge der Tabelle)
  const ids = [...new Set(s.stats.steps.flatMap(st => st.rows.filter(r => r.rank <= KEEP || r.id === viewerId).map(r => r.id)))];
  const people = await loadPeople(ids, viewerId);
  const list = await withAvatars(ids.map(x => people.get(x) ?? unknown(x)));
  const index = new Map(ids.map((x, i) => [x, i]));
  const link = shareLink("series", id);
  return {
    title: s.name, subtitle: s.seasonNumber ? `Saison ${s.seasonNumber}` : s.fixedGame ?? "Eventreihe",
    accent: wanderpokalForGenre(s.genre)?.color ?? BRAND.teal, finished: s.archived,
    qr: await qrDataUri(link.url), link: link.label,
    people: list.map(p => ({ name: cut(p.name, 20), avatar: p.avatar, me: p.id === viewerId })),
    steps: s.stats.steps.map((st, i) => ({
      label: `Termin ${i + 1} · ${formatBerlinDate(st.startAt, { day: "numeric", month: "long" })}`,
      rows: st.rows.filter(r => index.has(r.id)).map(r => ({ p: index.get(r.id)!, points: r.points, rank: r.rank })),
    })),
  };
}
