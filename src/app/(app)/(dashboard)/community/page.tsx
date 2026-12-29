import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { GateLink } from "@/components/GuestGate";
import { ChevronRight, Clapperboard, Handshake, Heart, History, Lightbulb, Sparkles, Trophy, Users } from "@/components/icons";
import WhatsAppLogo from "@/components/WhatsAppLogo";
import PwaInstallButton from "@/components/PwaInstallButton";
import RoadmapNewDot from "@/components/community/RoadmapNewDot";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/config";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { RANK_PREFIX } from "@/lib/points";
import { monthlyRanking, myStanding } from "@/lib/leaderboard";
import { runningClipVote } from "@/lib/board-clips";
import { loadHomeNews } from "@/lib/news/service";
import { getSupportProgress } from "@/lib/support-progress";
import { formatBerlinDate, fromDatetimeLocalBerlin, getBerlinDateParts } from "@/lib/time";

export const metadata: Metadata = { title: "Community | OMA" };
export const dynamic = "force-dynamic";

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type Tile = { href: string; label: string; line: string; icon: LucideIcon; tone: string };

/** Mein Platz in der Monatsrangliste (wie Übersicht und /leaderboard "Diesen Monat") */
async function myMonthRank(userId: string, year: number, month: number): Promise<number | null> {
  const monthStart = fromDatetimeLocalBerlin(`${year}-${String(month).padStart(2, "0")}-01T00:00`);
  const gains = await prisma.pointTransaction.groupBy({
    by: ["userId"], where: { reason: { startsWith: RANK_PREFIX }, createdAt: { gte: monthStart }, user: { deletedAt: null } },
    _sum: { amount: true },
  });
  const ranking = monthlyRanking(new Map(gains.map(g => [g.userId, g._sum.amount ?? 0] as [string, number])));
  return myStanding(ranking, userId)?.entry.rank ?? null;
}

/**
 * Hinter dem Reiter "Community" der unteren Leiste (Handy): oben "Gerade los" (nur wenn etwas ansteht), dann die vier
 * Ziele, die man regelmäßig aufruft — mit je einer Live-Zeile —, darunter "Mehr" als schlanke Liste und unten
 * WhatsApp/App/Impressum (am Desktop: Fußzeile der Seitenleiste).
 */
export default async function CommunityPage() {
  const user = await getSessionUser();
  const now = new Date();
  const { year, month } = getBerlinDateParts(now);
  const monthName = MONTH_NAMES[month - 1];

  const [vote, rewind, support, rank, team, newPosts] = await Promise.all([
    runningClipVote().catch(() => null),
    loadHomeNews(user?.id ?? null, now).catch(() => null),
    getSupportProgress().catch(() => null),
    user ? myMonthRank(user.id, year, month).catch(() => null) : Promise.resolve(null),
    user
      ? prisma.squadMembership.findFirst({ where: { userId: user.id, squad: { hidden: false } }, orderBy: { joinedAt: "asc" }, select: { squad: { select: { name: true } } } }).catch(() => null)
      : Promise.resolve(null),
    prisma.jobReport.count({
      where: { isDraft: false, hiddenByAdminAt: null, publishedAt: { gte: new Date(now.getTime() - WEEK_MS) }, ...(user ? { authorId: { not: user.id } } : {}) },
    }).catch(() => 0),
  ]);

  type Happening = { href: string; icon: LucideIcon; tone: string; title: string; sub: string };
  const happening = ([
    vote && { href: vote.href, icon: Trophy, tone: "bg-coin-soft text-coin", title: `${vote.label}: jetzt abstimmen`, sub: `läuft bis ${formatBerlinDate(vote.endsAt)}` },
    rewind && !rewind.opened && { href: `/rewind/${rewind.slug}/story`, icon: History, tone: "bg-orange-400/15 text-orange-300", title: `OMA Rewind #${rewind.number} ist da`, sub: rewind.label },
  ] as (Happening | null | false)[]).filter((x): x is Happening => !!x).slice(0, 2);

  const tiles: Tile[] = [
    {
      href: "/community-board", label: "Board", icon: Lightbulb, tone: "bg-primary-soft text-primary-fg",
      line: newPosts > 0 ? `${newPosts} ${newPosts === 1 ? "neuer Beitrag" : "neue Beiträge"} diese Woche` : "Beiträge, Clips, Anleitungen",
    },
    {
      href: "/leaderboard", label: "Rangliste", icon: Trophy, tone: "bg-coin-soft text-coin",
      line: !user ? "Rang-Punkte und Wanderpokale" : rank ? `Du: #${rank} im ${monthName}` : `Noch keine Punkte im ${monthName}`,
    },
    {
      href: "/teams", label: "Teams", icon: Users, tone: "bg-success-soft text-success",
      line: team ? `Dein Team: ${team.squad.name}` : "Team finden oder gründen",
    },
    {
      href: "/hub", label: "OMA Hub", icon: Heart, tone: "bg-live-soft text-live",
      line: support?.progress ? `${support.progress.label}: ${support.progress.percent} %` : "Spendenpool, Fanshop, Downloads",
    },
  ];

  const more = [
    { href: "/clip-galerie", label: "Clips", text: "Clip des Monats, Clip des Jahres und Galerie", icon: Clapperboard, dot: false },
    { href: "/rewind", label: "OMA Rewind", text: "Alle Monatsausgaben zum Nachschauen", icon: History, dot: false },
    { href: "/wir", label: "Wer wir sind", text: "Unsere Geschichte und was uns wichtig ist, auch zum Weiterschicken", icon: Handshake, dot: false },
    { href: "/funktionen", label: "Funktionen", text: "Was die App kann, Neuigkeiten und Feedback", icon: Sparkles, dot: true },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-4">
      <PageHeader title="Community" description="Alles, was die OMA-Community gemeinsam macht." />

      {happening.length > 0 && (
        <section aria-labelledby="community-los" className="space-y-2">
          <h2 id="community-los" className="px-1 text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-subtle">Gerade los</h2>
          <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {happening.map(h => (
              <GateLink key={h.href} href={h.href} className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
                <span className={`grid size-9 shrink-0 place-items-center rounded-control ${h.tone}`}><h.icon className="size-[1.125rem]" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-fg">{h.title}</span>
                  <span className="block truncate text-xs text-muted">{h.sub}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
              </GateLink>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        {tiles.map(t => (
          <GateLink key={t.href} href={t.href}
            className="card-hover flex min-h-28 flex-col justify-between gap-3 rounded-card border border-line bg-surface p-4">
            <span className={`grid size-10 place-items-center rounded-control ${t.tone}`}><t.icon className="size-5" aria-hidden /></span>
            <span className="min-w-0">
              <span className="block font-bold text-fg">{t.label}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">{t.line}</span>
            </span>
          </GateLink>
        ))}
      </div>

      <section aria-labelledby="community-mehr" className="space-y-2">
        <h2 id="community-mehr" className="px-1 text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-subtle">Mehr</h2>
        <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {more.map(m => (
            <GateLink key={m.href} href={m.href} className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
              <m.icon className="size-5 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center text-sm font-semibold text-fg">{m.label}{m.dot && user && <RoadmapNewDot />}</span>
                <span className="block truncate text-xs text-muted">{m.text}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
            </GateLink>
          ))}
        </div>
      </section>

      {/* App installieren bleibt als Kachel, solange sie installierbar ist (blendet sich sonst selbst aus) */}
      <PwaInstallButton variant="tile" />

      {/* Wie die Fußzeile der Seitenleiste am Desktop */}
      <div className="flex items-center gap-2 px-1 text-xs text-subtle">
        <a href={WHATSAPP_COMMUNITY_URL} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-2 rounded-control pr-2 font-semibold text-muted hover:text-fg">
          <WhatsAppLogo className="size-5" /> WhatsApp-Community
        </a>
        <span className="ml-auto flex items-center gap-1.5">
          <Link href="/impressum" className="hover:text-fg">Impressum</Link>
          <span aria-hidden>·</span>
          <Link href="/datenschutz" className="hover:text-fg">Datenschutz</Link>
        </span>
      </div>
    </div>
  );
}
