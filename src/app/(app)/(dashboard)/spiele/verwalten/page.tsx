import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { listRecentGameEdits } from "@/lib/games/service";
import { getWeeklyDrop, listTipsForAdmin } from "@/lib/games/drop";
import { getDiscoverItems } from "@/lib/games/discover";
import { discoverKey, type DiscoverSource } from "@/lib/games/deck-plan";
import GameAdminManager from "./GameAdminManager";
import GameEditsLog from "./GameEditsLog";
import GameSwipeAdmin, { type AdminDrop } from "./GameSwipeAdmin";
import { toAdminGame } from "./admin-game";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spieleliste verwalten | OMA" };

const SOURCE_LABEL: Record<DiscoverSource, string> = {
  free: "Gratis-Aktionen", subscription: "Neu im Game Pass", upcoming: "Erscheint bald", steam_soon: "Steam · Bald verfügbar",
  steam_new: "Steam · Beliebte Neuerscheinungen", steam_seller: "Steam · Topseller", steam_top: "Steam · Gerade angesagt",
  pool: "Mehrspieler-Pool (Steam-Topseller)",
};

async function GamesPanel({ editId }: { editId: string | null }) {
  const games = await prisma.game.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: { addedBy: { select: { name: true, username: true } } },
  });
  return <GameAdminManager games={games.map(toAdminGame)} initialEditId={editId} />;
}

async function SwipePanel() {
  const [drop, tips, discover] = await Promise.all([getWeeklyDrop(), listTipsForAdmin(), getDiscoverItems()]);
  const ids = drop ? drop.items.flatMap(i => (i.kind === "game" ? [i.gameId] : [])) : [];
  const games = await prisma.game.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, slug: true, coverUrl: true } });
  const byId = new Map(games.map(g => [g.id, g]));
  const adminDrop: AdminDrop | null = drop
    ? {
        week: drop.week,
        endsAt: drop.endsAt,
        items: drop.items.map(i => {
          if (i.kind === "game") {
            const g = byId.get(i.gameId);
            return { key: `g:${i.gameId}`, name: g?.name ?? "Entferntes Spiel", coverUrl: g?.coverUrl ?? null, label: "Aus der Spieleliste", tipBy: i.tip?.by ?? null, slug: g?.slug ?? null };
          }
          return { key: `d:${discoverKey(i.item)}`, name: i.item.name, coverUrl: i.item.coverUrl, label: SOURCE_LABEL[i.item.source], tipBy: null, slug: null };
        }),
      }
    : null;
  const feeds = (Object.keys(SOURCE_LABEL) as DiscoverSource[]).map(src => ({ label: SOURCE_LABEL[src], count: discover.filter(d => d.source === src).length }));
  return <GameSwipeAdmin drop={adminDrop} tips={tips} feeds={feeds} />;
}

/**
 * Pflege der Spieleliste (nur Mods/Admins): Vorschläge und Angaben, Drop der Woche samt Empfehlungen und
 * die Ergänzungen von Mitgliedern. Ein einzelnes Spiel bearbeitet das Team direkt am Spiel (Stift auf der Spielseite).
 */
export default async function SpieleVerwaltenPage({ searchParams }: { searchParams: Promise<{ ansicht?: string; edit?: string }> }) {
  await requireRole("moderator");
  const { ansicht, edit } = await searchParams;
  const view = ansicht === "gameswipe" || ansicht === "verlauf" ? ansicht : "spiele";
  const [pendingGames, pendingTips] = await Promise.all([
    prisma.game.count({ where: { status: "PENDING" } }),
    prisma.gameTip.count({ where: { status: "pending" } }),
  ]);
  const tabs = [
    { key: "spiele", label: "Spiele", href: "/spiele/verwalten", count: pendingGames },
    { key: "gameswipe", label: "Drop der Woche", href: "/spiele/verwalten?ansicht=gameswipe", count: pendingTips },
    { key: "verlauf", label: "Verlauf", href: "/spiele/verwalten?ansicht=verlauf", count: 0 },
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 px-5 pb-6 animate-fade-in sm:px-6 sm:pt-4">
      <GamesSectionTabs active="gameswipe" />
      <Link href="/spiele?ansicht=liste" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Alle Spiele</Link>
      <PageHeader title="Spieleliste verwalten"
        description={view === "gameswipe" ? "Den Drop der Woche ansehen und Empfehlungen von Mitgliedern prüfen."
          : view === "verlauf" ? "Was Mitglieder an den Spielen ergänzt haben."
          : "Vorschläge ohne Treffer bei Steam oder IGDB freischalten, Angaben korrigieren und Dubletten zusammenführen. Spiele mit Treffer erscheinen sofort."} />
      <nav aria-label="Ansicht" className="flex flex-wrap gap-1.5">
        {tabs.map(t => (
          <Link key={t.key} href={t.href} aria-current={t.key === view ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
              t.key === view ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
            }`}>{t.label}{t.count > 0 && <span className="rounded-full bg-warning-soft px-1.5 text-xs tabular-nums text-warning">{t.count}</span>}</Link>
        ))}
      </nav>
      {view === "gameswipe" ? <SwipePanel /> : view === "verlauf" ? <GameEditsLog edits={await listRecentGameEdits(60)} /> : <GamesPanel editId={edit ?? null} />}
    </div>
  );
}
