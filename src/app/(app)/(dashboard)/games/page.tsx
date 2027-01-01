// ============================================
// /games — Übersicht des Games-Bereichs: „Heute für dich“, die drei OMA-Spiele mit eigenem Stand und Startknopf,
// darunter Shop und Gameserver.
// ============================================
// "Games" in der Navigation öffnet diese Seite. GameSwipe liegt unter /spiele, Blocks unter /games/blocks,
// der Shop unter /shop, OMAgeddon öffnet gleich das Spiel. Bis 2026-11 lag hier direkt OMA Blocks (Benachrichtigungen mit
// "/games" landen jetzt hier).

import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { buildSwipeDeck } from "@/lib/games/deck";
import { listUserMatches } from "@/lib/games/matches";
import { DAILY_GOAL } from "@/lib/games/swipe-streak";
import { getBlocksPlace } from "@/lib/blocks/scores";
import { getBlocksGoals, goalProgress } from "@/lib/blocks/goals-config";
import { getActiveTournaments } from "@/lib/blocks/tournament";
import { getAvailability } from "@/lib/cosmetics/config";
import { getPlayer } from "@/lib/omageddon/service";
import { modesOpen } from "@/lib/omageddon/unlocks";
import { weekDaysLeft, weeklyRun } from "@/lib/omageddon/weekly";
import { POINT_RULES } from "@/lib/points";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { getShopConfig } from "@/lib/shop-config";
import { seasonKey } from "@/lib/month-season";
import { spinDateKey } from "@/lib/daily-spin";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import PlayOmageddon from "@/components/games/PlayOmageddon";
import { AreaName, AREAS, BlocksArt, goClasses, GoLink, SideLink, Stat, WheelArt, type GameArea } from "@/components/games/look";
import { HeroesArt, RoomArt } from "@/components/games/OmageddonArt";
import GameCover from "@/components/GameCover";
import { CalendarDays, ChevronRight, Dices, Flag, Heart, LayoutGrid, Play, Server, Target, Trophy } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Games | OMA",
  description: "OMA GameSwipe, OMA Blocks und OMAgeddon — Spiele entdecken und gegeneinander antreten.",
};

const fmt = (n: number) => n.toLocaleString("de-DE");

interface Today { href: string; icon: LucideIcon; color: string; title: string; text: string }

/** Poster eines Spiels: am PC Bild oben, am Handy rechts */
function Poster({ area, text, stats, art, small, back, badge, children }: { area: GameArea; text: string; stats: ReactNode; art: ReactNode; /** Bild am Handy */ small: ReactNode; back?: ReactNode; badge?: string; children: ReactNode }) {
  return (
    <section aria-label={AREAS[area].name} className="relative flex overflow-hidden rounded-card text-white shadow-card md:min-h-96 md:flex-col" style={{ background: AREAS[area].background }}>
      {back}
      <div aria-hidden className="relative hidden h-52 shrink-0 items-center justify-center overflow-hidden pt-4 md:flex"><div className="max-xl:scale-80">{art}</div></div>
      <div aria-hidden className="pointer-events-none absolute right-3 top-3.5 md:hidden">{small}</div>
      {badge && <span className="absolute right-3 top-3 z-10 rounded-full bg-live px-2.5 py-0.5 text-xs font-bold text-canvas">{badge}</span>}
      <div className="relative flex min-w-0 grow flex-col gap-2 p-3.5 lg:p-5">
        <h2><AreaName area={area} /></h2>
        <p className="text-sm leading-snug text-white/90 max-md:max-w-[11.5rem] max-md:text-xs">{text}</p>
        <div className="flex flex-wrap gap-1.5 max-md:max-w-[13rem]">{stats}</div>
        <div className="mt-auto flex flex-wrap gap-2 pt-1.5">{children}</div>
      </div>
    </section>
  );
}

function Strip({ area, art, text, href, action }: { area: GameArea; art: ReactNode; text: ReactNode; href: string; action: string }) {
  return (
    <section aria-label={AREAS[area].name} className="flex items-center gap-3 rounded-card p-3.5 text-white shadow-card lg:p-4" style={{ background: AREAS[area].background }}>
      {art}
      <div className="min-w-0 grow"><h2><AreaName area={area} /></h2><p className="mt-1.5 text-xs text-white/90">{text}</p></div>
      <GoLink area={area} href={href} className="max-lg:px-3">{action}</GoLink>
    </section>
  );
}

export default async function GamesOverviewPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/games");

  const [deck, matches, place, goals, tournaments, player, user, todaySpin, shop, offers, servers] = await Promise.all([
    buildSwipeDeck(me.id, 3).catch(() => null),
    listUserMatches(me.id, 1000).catch(() => []),
    getBlocksPlace(me.id, seasonKey()),
    getBlocksGoals(),
    getActiveTournaments().catch(() => []),
    getPlayer(me.id).catch(() => null),
    prisma.user.findUnique({ where: { id: me.id }, select: { points: true } }),
    prisma.dailySpin.findUnique({ where: { userId_date: { userId: me.id, date: spinDateKey() } } }).catch(() => null),
    getShopConfig(),
    getAvailability().then((all) => [...all.values()].filter((a) => a.buyable && (a.tag === "offer" || a.tag === "exclusive")).length).catch(() => 0),
    prisma.gameServer.groupBy({ by: ["isOnline"], _count: true }).catch(() => []),
  ]);
  const covers = (deck?.cards ?? []).slice(0, 3), toSwipe = deck?.remaining ?? 0;
  const score = place?.score ?? 0, { next } = goalProgress(score, goals);
  const endless = player?.endless, serverCount = servers.reduce((n, s) => n + s._count, 0), online = servers.find((s) => s.isOnline)?._count ?? 0;

  const today: Today[] = [];
  if (!todaySpin) {
    const best = Math.max(0, ...shop.wheelPrizes.filter((p) => p.type === "points").map((p) => Number(p.value) || 0));
    today.push({ href: "/shop#gluecksrad", icon: Dices, color: AREAS.shop.color, title: "Glücksrad drehen", text: `bis ${fmt(best)} Münzen` });
  }
  if (player && modesOpen(player.progress) && !player.week.won) {
    const days = weekDaysLeft(weeklyRun().key);
    today.push({ href: "/games/omageddon", icon: CalendarDays, color: AREAS.omageddon.color, title: "Wochenlauf gewinnen", text: `${OMAGEDDON_WEEKLY_COINS} Münzen, ${days <= 1 ? "endet heute" : `noch ${days} Tage`}` });
  }
  if (deck && toSwipe > 0 && deck.today < DAILY_GOAL) {
    today.push({ href: "/spiele", icon: Heart, color: AREAS.gameSwipe.color, title: `${DAILY_GOAL} Spiele wischen`, text: `${POINT_RULES.GAMESWIPE_DAILY.amount} Münzen, ${deck.today > 0 ? `noch ${DAILY_GOAL - deck.today}` : "jeden Tag"}` });
  }
  if (next) today.push({ href: "/games/blocks", icon: Target, color: AREAS.blocks.color, title: "Blocks-Monatsziel", text: `noch ${fmt(next.score - score)} Punkte` });

  const fan = (cover: string, lift: number) => (
    <span className="flex justify-center">
      {covers.map((c, i) => (
        <span key={i} className="relative -mx-3 shadow-pop" style={{ rotate: `${(i - (covers.length - 1) / 2) * 9}deg`, translate: `0 ${i === 1 ? -lift : lift}px`, zIndex: i === 1 ? 2 : 1 }}>
          <GameCover game={c.name} coverUrl={c.coverUrl} className={cover} rounded="rounded-control" fallbackVariant="plain" />
        </span>
      ))}
      {covers.length === 0 && <Heart className="size-16 text-white/30" />}
    </span>
  );

  return (
    <div className="px-5 pb-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-3 lg:space-y-4 animate-fade-in">
      <GamesSectionTabs active="uebersicht" />
      <h1 className="font-display text-3xl font-extrabold text-fg max-lg:sr-only">Games</h1>

      {today.length > 0 && (
        <section aria-labelledby="heute" className="rounded-card border border-line bg-surface p-3 shadow-card">
          <h2 id="heute" className="mb-2 flex items-center justify-between text-sm font-extrabold text-fg">Heute für dich <span className="text-xs font-semibold text-muted">{today.length} offen</span></h2>
          <ul className="grid grid-cols-2 gap-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
            {today.map(({ href, icon: Icon, color, title, text }) => (
              <li key={title} className="min-w-0">
                <Link href={href} className="group flex h-full items-center gap-2.5 rounded-control bg-surface-2 p-2.5 transition-colors hover:bg-surface-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-control max-sm:size-8" style={{ background: `${color}26`, color }}><Icon className="size-4.5" /></span>
                  <span className="min-w-0 grow leading-tight"><b className="block text-sm text-fg max-sm:text-[0.8rem]">{title}</b><span className="text-xs text-muted">{text}</span></span>
                  <ChevronRight className="size-4 shrink-0 text-subtle max-lg:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 md:grid-cols-3 lg:gap-4">
        <Poster area="gameSwipe" text="Finde Spiele und Leute, die mitzocken." art={fan("h-38 w-28", 7)} small={fan("h-24 w-17", 4)}
          stats={<><Stat icon={Heart}>{matches.length} {matches.length === 1 ? "Match" : "Matches"}</Stat><Stat icon={LayoutGrid}>{toSwipe > 0 ? `${fmt(toSwipe)} offen` : "Alles gewischt"}</Stat></>}>
          <GoLink area="gameSwipe" href="/spiele" className="md:grow"><Heart className="size-4" /> Wischen</GoLink>
          <SideLink href="/spiele?ansicht=liste" className="md:grow">Alle Spiele</SideLink>
        </Poster>
        <Poster area="blocks" text="Solo um den Monatssieg oder Versus gegen andere." art={<BlocksArt size={28} />} small={<span className="mt-2 block"><BlocksArt size={13} /></span>} badge={tournaments.length > 0 ? "Live-Turnier" : undefined}
          stats={place ? <><Stat icon={Trophy}>Platz {place.place}</Stat><Stat icon={Target}>{fmt(place.score)}</Stat></> : <Stat icon={Flag}>Diesen Monat noch keine Runde</Stat>}>
          {/* Bewusst zur Blocks-Startseite statt gleich in eine Runde: dort stehen Monatsziel, Versus und Events */}
          <GoLink area="blocks" href="/games/blocks" label="OMA Blocks öffnen" className="md:grow"><Play className="size-4" /> Spielen</GoLink>
          <SideLink href="/games/blocks#blocks-rangliste" className="md:grow" label="Rangliste von OMA Blocks">Rangliste</SideLink>
        </Poster>
        <Poster area="omageddon" text="Omas Kampf gegen die Technik, Welle für Welle." art={<HeroesArt className="h-36" />} small={<HeroesArt className="h-20" />} back={<RoomArt />}
          stats={endless?.month.place ? <><Stat icon={Trophy}>Platz {endless.month.place}</Stat><Stat icon={Flag}>Welle {endless.all.wave}</Stat></> : <Stat icon={Flag}>Kampagne und Endlos-Modus</Stat>}>
          <PlayOmageddon userId={me.id} className={`${goClasses} md:grow`} />
          <SideLink href="/games/omageddon#omageddon-ranking" className="md:grow" label="Rangliste von OMAgeddon">Rangliste</SideLink>
        </Poster>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        <Strip area="shop" art={<WheelArt className="size-14" />} href="/shop" action="Zum Shop" text={<><b className="tabular-nums text-coin">{fmt(user?.points ?? 0)} Münzen</b>{offers > 0 && `, ${offers} ${offers === 1 ? "Angebot" : "Angebote"} der Woche`}</>} />
        <Strip area="server" art={<span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15"><Server className="size-7" /></span>} href="/servers" action="Ansehen"
          text={serverCount === 0 ? "Zusammen auf eigenen Servern spielen" : online === 0 ? "Zurzeit sind alle Server offline" : `${online} Server online`} />
      </div>
    </div>
  );
}
