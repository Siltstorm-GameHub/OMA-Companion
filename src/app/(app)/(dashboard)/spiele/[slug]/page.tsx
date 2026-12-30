import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { hasRight } from "@/lib/extra-rights";
import { prisma } from "@/lib/prisma";
import { getGameDetail, listSimilarGames, onlineAmong } from "@/lib/games/service";
import { getPageScreenshots } from "@/lib/games/card-extras";
import { Fold } from "@/components/games/look";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import { PersonAvatar, Poster } from "@/components/games/SwipeCard";
import { posterUrl } from "@/lib/games/poster-url";
import IdeaFromButton from "@/components/community-jobs/IdeaFromButton";
import GameHero from "./GameHero";
import GameChoice from "./GameChoice";
import GameRating from "./GameRating";
import GamePeople, { type GamePerson } from "./GamePeople";
import GameShots from "./GameShots";
import MissingFieldsPanel from "./MissingFieldsPanel";
import CorrectFieldsPanel from "./CorrectFieldsPanel";
import TipPanel from "./TipPanel";
import PlayGenrePanel from "./PlayGenrePanel";
import ServerFitPanel from "./ServerFitPanel";
import { PLAY_GENRES, cleanPlayGenres, playGenresOf } from "@/lib/games/play-genres";
import { getGameServerFit } from "@/lib/games/server-candidates-server";
import { ownGameOf } from "@/lib/games/own-games";
import { othersLabel, planRoundUrl } from "@/lib/games/swipe";
import { FIELD_LABELS, missingFields } from "@/lib/games/edits";
import { CalendarDays, CalendarPlus, ChevronRight, ExternalLink, Lightbulb, Play, Server, Tag, Users } from "@/components/icons";
import {
  GAME_PLATFORMS, GAME_SUBSCRIPTIONS, GAME_TAGS, SESSION_LENGTHS, formatPlayers, formatPrice, labelOf, modeLabels,
} from "@/lib/games/options";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const game = await prisma.game.findUnique({ where: { slug }, select: { name: true, status: true, coverUrl: true } });
  if (game?.status !== "APPROVED") return { title: "OMA GameSwipe | OMA" };
  const title = `${game.name} · OMA GameSwipe | OMA`;
  // Vorschau beim Teilen (WhatsApp & Co.)
  const description = `Wer ist bei ${game.name} am Start? Schau nach und plant eine Runde.`;
  return { title, description, openGraph: { title: game.name, description, ...(game.coverUrl?.startsWith("https://") ? { images: [game.coverUrl] } : {}) } };
}

const fmtDate = (d: Date) => d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Berlin" });
const part = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("de-DE", { ...o, timeZone: "Europe/Berlin" });

/** Bilder kommen von Steam/IGDB — nachladen, damit die Seite nicht darauf wartet */
async function Shots({ name, steamAppId, igdbId }: { name: string; steamAppId: number | null; igdbId: number | null }) {
  return <GameShots name={name} shots={await getPageScreenshots({ steamAppId, igdbId })} />;
}

const card = "rounded-2xl border border-line bg-surface shadow-card";

export default async function GameDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  const detail = await getGameDetail(slug, user?.id);
  if (!detail) notFound();

  const { game, fields } = detail;
  const isModerator = !!user && hasMinRole(user.role, "moderator");
  const isAdder = !!user && game.addedById === user.id;
  const approved = game.status === "APPROVED";
  // Nicht freigeschaltete Einträge sehen nur das Team und wer sie eingetragen hat
  if (!approved && !isModerator && !(isAdder && game.status === "PENDING")) notFound();

  const member = approved && !!user;
  const [serverFit, openTip, similar, online, nextCount] = await Promise.all([
    // OMA-Server: server-tauglich? Zusagen ("Ich wäre dabei")
    member ? getGameServerFit(game, { id: user.id, isModerator: isModerator || hasRight(user, "servers") }) : null,
    // Offene Empfehlung für den GameSwipe-Drop der Woche?
    member ? prisma.gameTip.findFirst({ where: { gameId: game.id, status: { in: ["pending", "approved"] } }, select: { status: true } }) : null,
    listSimilarGames(game, user?.id),
    onlineAmong([...detail.inPeople, ...detail.players].map(p => p.id)),
    detail.stats.nextEvent ? prisma.eventRegistration.count({ where: { eventId: detail.stats.nextEvent.id, role: "player" } }) : 0,
  ]);

  const playGenres = playGenresOf(game);
  const steamUrl = game.steamAppId ? `https://store.steampowered.com/app/${game.steamAppId}/` : null;
  const price = fields.isFree === true ? "Kostenlos" : formatPrice(game.priceCents, game.priceCurrency);
  const onSale = fields.isFree !== true && game.discountPercent > 0 && game.priceCents !== null;
  const saved = onSale && game.priceInitialCents !== null && game.priceInitialCents > game.priceCents! ? formatPrice(game.priceInitialCents - game.priceCents!, game.priceCurrency) : null;
  const status = detail.myReaction.status;
  const addedByName = game.addedBy ? game.addedBy.username ?? game.addedBy.name : null;
  const missing = missingFields(fields);
  const missingLabels = [...new Set(missing.map(f => (f === "minPlayers" || f === "maxPlayers" ? "Spieleranzahl" : FIELD_LABELS[f])))];
  const own = ownGameOf(game.name); // OMA Blocks, OMAgeddon: direkt in der App spielbar
  const planUrl = member && !(own && fields.maxPlayers === 1) ? planRoundUrl(game.slug) : null;
  const facts = [
    modeLabels(fields).join(", "), formatPlayers(fields.minPlayers, fields.maxPlayers), fields.platforms.map(p => GAME_PLATFORMS[p]).join(", "),
    fields.crossplay ? "Crossplay" : null, labelOf(SESSION_LENGTHS, fields.sessionLength),
  ].filter((x): x is string => !!x);
  const about = [...playGenres.map(g => PLAY_GENRES[g]), game.releaseYear ? String(game.releaseYear) : null].filter(Boolean).join(", ");

  // Am Start und „Zockt gerade“ zusammen: wer online ist zuerst, dann am Start
  const people = new Map<string, GamePerson>();
  for (const p of detail.inPeople) people.set(p.id, { ...p, online: online.has(p.id), ready: true, playing: false });
  for (const { id, name, image } of detail.players) people.set(id, { ...(people.get(id) ?? { id, name, image, online: online.has(id), ready: false }), playing: true });
  const crew = [...people.values()].sort((a, b) => Number(b.online) - Number(a.online) || Number(b.ready) - Number(a.ready));

  // Zusagen für einen Server sammeln; gibt es schon einen, steht er bei den Events
  const serverOnTop = serverFit?.serverCapable === true && !serverFit.hasServer;
  const ready = detail.inPeople.length;
  const others = detail.inPeople.filter(p => p.id !== user?.id);
  const next = detail.stats.nextEvent;
  const moreEvents = detail.events.filter(e => e.id !== next?.id);

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-3 px-5 pb-6 animate-fade-in sm:px-6 sm:pt-4 xl:max-w-6xl">
      <GamesSectionTabs active="gameswipe" />
      {!approved && (
        <p className="rounded-control border border-warning/20 bg-warning-soft px-3 py-2.5 text-sm text-warning">
          {game.status === "PENDING" ? "Wartet auf Freischaltung durch das Team. Danach erscheint das Spiel in der Liste." : "Ausgeblendet, nur für das Team sichtbar."}
          {isModerator && <> <Link href={`/spiele/${game.slug}/bearbeiten`} className="font-bold underline underline-offset-2">Prüfen und freischalten</Link></>}
        </p>
      )}

      {/* Bis xl eine Spalte (Reihenfolge über order), ab xl links das Spiel, rechts deine Wahl und die Leute */}
      <div className="flex flex-col gap-3.5 xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-5">
        <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-3.5">
            <GameHero slug={game.slug} name={game.name} coverUrl={game.coverUrl} steamAppId={game.steamAppId} planUrl={planUrl}
              editUrl={isModerator ? `/spiele/${game.slug}/bearbeiten` : null}
              facts={<>{facts.length > 0 && <p>{facts.join(", ")}</p>}{about && <p className="text-white/80">{about}</p>}</>}>
              {(price || steamUrl || own || game.subscriptions.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 max-sm:w-full">
                  {onSale && <span className="rounded-full bg-rose-400 px-2.5 py-1 text-xs font-extrabold text-canvas">−{game.discountPercent} %</span>}
                  {price && <span className="text-base font-extrabold tabular-nums text-white">{price}</span>}
                  {onSale && game.priceInitialCents !== null && <s className="text-sm tabular-nums text-white/75">{formatPrice(game.priceInitialCents, game.priceCurrency)}</s>}
                  {game.subscriptions.map(s => <span key={s} className="rounded-full border border-lime-400/40 bg-black/60 px-2.5 py-1 text-xs font-bold text-lime-200">Im {labelOf(GAME_SUBSCRIPTIONS, s) ?? s}</span>)}
                  {own && <Link href={own.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-extrabold text-primary-ink hover:bg-primary-hover max-sm:ml-auto"><Play className="size-4" /> Jetzt spielen</Link>}
                  {steamUrl && <a href={steamUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-white/25 bg-black/60 px-3 text-xs font-bold text-white hover:bg-black/80 max-sm:ml-auto">Bei Steam <ExternalLink className="size-3.5" /></a>}
                </div>
              )}
            </GameHero>

          <div className="order-4 empty:hidden">
            <Suspense fallback={null}><Shots name={game.name} steamAppId={game.steamAppId} igdbId={game.igdbId} /></Suspense>
          </div>

          {(fields.description || fields.tags.length > 0 || game.aliases.length > 0) && (
            <div className="order-5 space-y-1.5">
              {fields.description && <p className="text-sm leading-relaxed text-fg/90">{fields.description}</p>}
              {fields.tags.length > 0 && <p className="text-xs text-muted">{fields.tags.map(t => GAME_TAGS[t]).join(", ")}</p>}
              {game.aliases.length > 0 && <p className="text-xs text-muted">Auch bekannt als {game.aliases.join(", ")}</p>}
            </div>
          )}

          <div className={`order-7 grid gap-3.5 ${next ? "xl:grid-cols-2" : ""}`}>
            <GameRating slug={game.slug} sum={game.ratingSum} count={game.ratingCount} initialMine={detail.myReaction.rating} initialDistribution={detail.distribution} canRate={member} />
            {next && (
              <Link href={`/tournament/${next.id}`} className={`${card} flex overflow-hidden border-primary/40 transition hover:border-primary`}>
                <span className="grid w-20 shrink-0 content-center justify-items-center bg-primary py-3 text-xs font-extrabold text-primary-ink">
                  {part(next.startAt, { weekday: "short" })}<span className="text-2xl leading-none">{part(next.startAt, { day: "numeric" })}</span>{part(next.startAt, { month: "short" })}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-2 p-3">
                  <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-extrabold text-fg">{next.title}</span>
                    <span className="block text-xs text-muted">{part(next.startAt, { hour: "2-digit", minute: "2-digit" })} Uhr{nextCount > 0 && `, ${nextCount} ${nextCount === 1 ? "ist" : "sind"} dabei`}</span></span>
                  <ChevronRight className="size-4.5 shrink-0 text-muted" />
                </span>
              </Link>
            )}
          </div>

          {(moreEvents.length > 0 || detail.servers.length > 0) && (
            <div className="order-8 space-y-2.5">
              {detail.servers.map(s => (
                <Link key={s.id} href="/servers" className={`${card} flex min-h-12 items-center gap-3 px-4 text-sm font-bold text-fg hover:border-line-strong`}>
                  <Server className="size-4.5 shrink-0 text-primary-fg" /><span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className={`text-xs font-semibold ${s.isOnline ? "text-success" : "text-muted"}`}>{s.isOnline ? "Online" : "Offline"}</span>
                </Link>
              ))}
              {moreEvents.length > 0 && (
                <Fold title={detail.stats.pastEvents > 0 ? `Schon bei ${detail.stats.pastEvents} ${detail.stats.pastEvents === 1 ? "Event" : "Events"} gespielt` : "Weitere Events"}
                  short={detail.stats.lastPlayedAt && `zuletzt ${fmtDate(detail.stats.lastPlayedAt)}`}>
                  {detail.stats.participations > 0 && <p className="mb-1 text-xs text-muted">Zusammen {detail.stats.participations} Teilnahmen</p>}
                  <ul>
                    {moreEvents.map(e => (
                      <li key={e.id}><Link href={`/tournament/${e.id}`} className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-control px-2 text-sm text-fg hover:bg-line">
                        <CalendarDays className="size-4 shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{e.title}</span><span className="shrink-0 text-xs text-muted">{fmtDate(e.startAt)}</span>
                      </Link></li>
                    ))}
                  </ul>
                  {detail.eventCount > detail.events.length && <p className="text-xs text-muted">und {detail.eventCount - detail.events.length} weitere</p>}
                </Fold>
              )}
            </div>
          )}

          {similar.length > 0 && (
            <section className="order-9 space-y-2.5">
              <h2 className="font-display text-base font-bold text-fg">Ähnliche Spiele</h2>
              <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {similar.map((g, i) => (
                  <li key={g.id} className={i === 3 ? "max-sm:hidden" : ""}>
                    <Link href={`/spiele/${g.slug}`} className="relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-2xl border border-line-strong p-2.5 transition hover:border-rose-400/60 xl:aspect-[4/3]">
                      <span className="absolute inset-0 -z-10"><Poster name={g.name} coverUrl={g.coverUrl} portrait={posterUrl(g)} /><span className="absolute inset-0 bg-[linear-gradient(transparent_35%,rgb(8_8_15/.92))]" /></span>
                      <span className="line-clamp-2 text-xs font-extrabold leading-tight text-white sm:text-sm">{g.name}</span>
                      {(g.inCount > 0 || g.isFree) && <span className="text-xs text-white/85">{g.inCount > 0 ? `${g.inCount} am Start` : "Kostenlos"}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="contents xl:flex xl:flex-col xl:gap-3.5">
          {approved && (
            <div className="order-2 space-y-3.5">
              <GameChoice slug={game.slug} initial={status} guest={!user} />
              {onSale && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-400/40 bg-[#2a1220] p-3.5">
                  <Tag className="mt-0.5 size-5 shrink-0 text-rose-400" />
                  <p className="text-sm text-fg/85"><b className="block text-fg">{saved ? `Du sparst ${saved}` : `Gerade ${game.discountPercent} % günstiger`}</b>
                    {status === "wish" ? "Steht auf deiner Wunschliste. Beim nächsten Angebot sagen wir dir wieder Bescheid."
                      : status === "in" ? "Falls jemandem aus deiner Runde das Spiel noch fehlt." : "Mit „Würde ich holen“ sagen wir dir beim nächsten Angebot Bescheid."}
                  </p>
                </div>
              )}
            </div>
          )}

          {approved && (
            <section aria-label="Runde" className={`order-3 space-y-3 rounded-2xl border p-3.5 ${ready > 0 ? "border-success/40 bg-success-soft" : "border-line bg-surface shadow-card"}`}>
              <div className="flex items-center gap-3">
                {others.length > 0
                  ? <span className="flex shrink-0 -space-x-2" aria-hidden>{others.slice(0, 4).map(p => <PersonAvatar key={p.id} name={p.name} image={p.image} className="size-9 text-xs ring-2 ring-canvas" />)}</span>
                  : <Users className="size-6 shrink-0 text-success" />}
                <p className="min-w-0 text-xs text-fg/80">
                  <b className="block text-sm text-fg">{status === "in" ? (others.length > 0 ? `Mit dir sind ${ready} am Start` : "Du bist als Erstes am Start") : ready > 0 ? `${ready} ${ready === 1 ? "ist" : "sind"} am Start` : "Noch niemand am Start"}</b>
                  {others.length > 0 ? othersLabel({ count: others.length + 1, others }) : status === "in" ? "Teil das Spiel, dann ziehen andere nach." : "Sag „Am Start“, dann finden dich die anderen."}
                </p>
              </div>
              {planUrl && (
                <Link href={planUrl} className={`flex min-h-12 items-center justify-center gap-2 rounded-control text-base font-extrabold ${ready > 0 ? "bg-primary text-primary-ink hover:bg-primary-hover" : "border border-line-strong bg-surface-3 text-fg hover:border-primary/40"}`}>
                  <CalendarPlus className="size-5" /> Runde planen
                </Link>
              )}
            </section>
          )}

          {crew.some(p => p.id !== user?.id) && (
            <div className="order-6"><GamePeople people={crew} meId={member ? user.id : null} readyCount={ready} playingCount={detail.players.length} /></div>
          )}

          {serverOnTop && <div className="order-8"><ServerFitPanel slug={game.slug} initial={serverFit!} isModerator={isModerator} /></div>}

          {/* Mithelfen: alles, was man selten braucht, in einer Zeile */}
          {member && (
            <div className="order-10">
              <Fold title="Mithelfen" short={missingLabels.length === 0 ? null : missingLabels.length === 1 ? `Fehlt noch: ${missingLabels[0]}` : `${missingLabels.length} Angaben fehlen noch`}>
                <div className="divide-y divide-line">
                  {missing.length > 0 && <MissingFieldsPanel slug={game.slug} current={fields} missing={missing} />}
                  <CorrectFieldsPanel slug={game.slug} current={fields} />
                  <TipPanel slug={game.slug} initial={(openTip?.status as "approved" | "pending" | undefined) ?? null} isModerator={isModerator} />
                  <div className="flex items-center gap-3 py-3.5">
                    <Lightbulb className="size-4 shrink-0 text-amber-300" />
                    <p className="min-w-0 flex-1 text-xs text-fg/85">Idee für ein Event? <span className="text-subtle">Schlag es vor, ohne selbst zu planen.</span></p>
                    <IdeaFromButton label="Vorschlagen" icon={false} className="min-h-9 shrink-0 rounded-control px-3 text-xs font-semibold text-muted hover:bg-line hover:text-fg"
                      prefill={{ title: `Event-Idee: ${game.name}`, ...(steamUrl ? { link: steamUrl, linkLabel: "dem Spiel" } : {}), ...(game.coverUrl ? { imageUrl: game.coverUrl } : {}) }} />
                  </div>
                  {serverFit && !serverOnTop && <ServerFitPanel slug={game.slug} initial={serverFit} isModerator={isModerator} />}
                  {isModerator && <div className="py-3.5"><PlayGenrePanel slug={game.slug} initial={playGenres} initialManual={cleanPlayGenres(game.playGenresManual).length > 0} isModerator /></div>}
                </div>
              </Fold>
            </div>
          )}

          <p className="order-11 text-center text-xs text-muted">
            {[addedByName && `Hinzugefügt von ${addedByName}`, (steamUrl || game.igdbId) && `Angaben teils von ${[steamUrl && "Steam", game.igdbId && "IGDB.com"].filter(Boolean).join(" und ")}`].filter(Boolean).join(". ")}
          </p>
        </div>
      </div>
    </div>
  );
}
