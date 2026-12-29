import { redirect } from "next/navigation";
import ShareCardButton from "@/components/share/ShareCardButton";
import Link from "next/link";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { loadAdminInbox } from "@/lib/admin-inbox";
import { notableTransactions } from "@/lib/admin-overview";
import { SHARE_TARGETS } from "@/lib/share-card/kinds";
import { SHARE_TARGET_INFO } from "@/lib/share-card/share-targets";
import { shareUsage } from "@/lib/share-card/share-usage";
import { ChevronDown, Coins, Megaphone, Zap } from "@/components/icons";
import ActivityFeed from "./ActivityFeed";
import WanderpocalRecomputeButton from "./WanderpocalRecomputeButton";
import DatabaseExportButton from "./DatabaseExportButton";
import { InboxList, NotableList, Panel, PulseGrid, RunningList } from "./AdminOverviewParts";

/**
 * Admin → Übersicht. Oben die offenen Aufgaben mit Wartezeit (Bewerbungen, Vorschläge, Feedback,
 * Clips — einzeln mit Namen). Darunter der Puls der Community (7 Tage gegenüber Vorwoche),
 * was gerade läuft, auffällige Buchungen und Schnellaktionen. Aufgaben rund um Events stehen bewusst
 * nicht hier, sondern unter Events → "Verwalten" (/events/verwalten).
 * Quelle der Aufgaben ist dieselbe wie für die Zähler in der Seitenleiste (lib/admin-inbox.ts).
 */
const SHARE_KIND_LABEL: Record<string, string> = {
  event: "Event (Ich bin dabei)", result: "Ergebnis", wanderpokal: "Wanderpokal", series: "Eventreihe",
  year: "Jahresrückblick", week: "Wochenkarte", profile: "Profil", rewind: "OMA Rewind", replay: "Dein Replay",
};

const SHARE_VARIANT_LABEL = { bilder: "Bilder", reel: "Reel", mein: "Mein Reel" } as const;

export default async function AdminPage() {
  // Die Übersicht ist Mods vorbehalten — Mitglieder/Captains landen in ihrer Event-Verwaltung
  const me = await getSessionUser();
  if (!me || !hasMinRole(me.role, "moderator")) redirect("/events/verwalten");
  const isAdmin = hasMinRole(me.role, "admin");
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [inbox, recentActivity, shareStats, shareRows, shareTargets] = await Promise.all([
    loadAdminInbox(now),
    prisma.pointTransaction.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, username: true } } },
    }),
    prisma.shareCardEvent.groupBy({ by: ["kind", "action"], where: { createdAt: { gte: thirtyDaysAgo } }, _count: { _all: true } }).catch(() => []),
    prisma.shareCardEvent.findMany({
      where: { createdAt: { gte: thirtyDaysAgo }, action: { in: ["share", "download"] }, variant: { not: null } },
      select: { variant: true, pages: true }, orderBy: { createdAt: "desc" }, take: 5000,
    }).catch(() => []),
    prisma.shareCardEvent.groupBy({ by: ["target"], where: { createdAt: { gte: thirtyDaysAgo }, action: { in: ["share", "download"] }, target: { not: null } }, _count: { _all: true } }).catch(() => []),
  ]);
  const shareCount = (action: string[], kind?: string) =>
    shareStats.filter(r => action.includes(r.action) && (!kind || r.kind === kind)).reduce((n, r) => n + r._count._all, 0);
  const shareKinds = [...new Set(shareStats.map(r => r.kind))].sort((a, b) => shareCount(["share", "download", "copy"], b) - shareCount(["share", "download", "copy"], a));
  const usage = shareUsage(shareRows);
  const { review, running, pulse } = inbox;
  const notable = notableTransactions(recentActivity);
  const openCount = review.filter((r) => !r.key.startsWith("more-")).length;

  const quick = [
    { href: "/admin/daily-message", label: "Mitteilung senden", icon: Megaphone, show: isAdmin },
    { href: "/admin/users", label: "Münzen buchen", icon: Coins, show: isAdmin },
  ].filter((q) => q.show);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg">Übersicht</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          {openCount === 0
            ? "Gerade nichts zu tun."
            : `${openCount} ${openCount === 1 ? "Aufgabe" : "Aufgaben"} offen`}
        </p>
      </div>

      {/* ── Zu erledigen ── */}
      <Panel title="Zu erledigen">
        {review.length === 0
          ? <p className="mt-2 text-sm text-gray-400">Alle Bewerbungen, Vorschläge und Meldungen sind erledigt.</p>
          : <InboxList items={review} now={now} />}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Panel title={<>Puls der Community <span className="font-normal text-gray-500">· 7 Tage, ggü. Vorwoche</span></>}>
          <PulseGrid pulse={pulse} />
        </Panel>
        <Panel title="Läuft gerade">
          <RunningList items={running} now={now} />
        </Panel>
      </div>

      <Panel title={<>Auffällige Buchungen <span className="font-normal text-gray-500">· 7 Tage</span></>}>
        <NotableList items={notable} />
      </Panel>

      {/* ── Teilbare Bildkarten (lib/share-card) ── */}
      <Panel title={<>Geteilte Bildkarten <span className="font-normal text-gray-500">· 30 Tage</span></>}
        right={<ShareCardButton kind="week" id="community" size="sm" label="Wochenkarte" text="Das war diese Woche in der OMA-Community:" />}>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["Geteilt / gespeichert", shareCount(["share", "download"])],
            ["Link / Text kopiert", shareCount(["copy", "text"])],
            ["Besuche über Links", shareCount(["visit"])],
          ].map(([label, n]) => (
            <div key={label} className="rounded-xl bg-surface-2 px-2 py-2.5">
              <p className="text-lg font-extrabold text-fg tabular-nums">{n}</p>
              <p className="text-[11px] text-gray-500">{label}</p>
            </div>
          ))}
        </div>
        {shareKinds.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-gray-400">
            {shareKinds.map(k => (
              <li key={k} className="flex justify-between gap-2">
                <span>{SHARE_KIND_LABEL[k] ?? k}</span>
                <span className="tabular-nums">{shareCount(["share", "download", "copy"], k)} geteilt · {shareCount(["visit"], k)} Besuche</span>
              </li>
            ))}
          </ul>
        )}
        {shareTargets.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 text-xs text-gray-400">
            <p className="font-semibold text-gray-200">Wohin geteilt wird</p>
            <p className="mt-1">{SHARE_TARGETS.map(t => `${SHARE_TARGET_INFO[t].label} ${shareTargets.find(r => r.target === t)?._count._all ?? 0}`).join(" · ")}</p>
            <p className="mt-2 text-gray-500">Gezählt wird das im Dialog gewählte Ziel, nicht der tatsächliche Beitrag.</p>
          </div>
        )}
        {shareRows.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 text-xs text-gray-400">
            <p className="font-semibold text-gray-200">Events und Reihen im Detail</p>
            <p className="mt-1">{usage.variants.map(v => `${SHARE_VARIANT_LABEL[v.key]} ${v.count}`).join(" · ")}</p>
            <ul className="mt-2 space-y-1.5">
              {usage.pages.map(p => (
                <li key={p.label} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2">
                  <span className="truncate">{p.label}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden><span className="block h-full rounded-full bg-primary" style={{ width: `${(p.count / shareRows.length) * 100}%` }} /></span>
                  <span className="text-right tabular-nums">{p.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-gray-500">So oft war die Folie beim Teilen oder Speichern dabei.</p>
          </div>
        )}
      </Panel>

      {/* ── Wartung: Wanderpokal-Halter neu berechnen (nur Admins, API verlangt "admin") ── */}
      {isAdmin && <WanderpocalRecomputeButton />}

      {/* ── Wartung: Datenbank-Backup herunterladen (nur Admins) ── */}
      {isAdmin && <DatabaseExportButton />}

      {/* ── Schnellaktionen ── */}
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => (
          <Link key={q.href} href={q.href}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-gray-200 hover:bg-line hover:text-white max-lg:min-h-10">
            <q.icon className="w-3.5 h-3.5 text-primary-fg" /> {q.label}
          </Link>
        ))}
      </div>

      {/* ── Alle Buchungen (eingeklappt) ── */}
      <details className="group glass rounded-2xl p-4">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
          <Zap className="w-4 h-4 text-amber-400" /> Alle Buchungen der letzten 7 Tage
          <span className="font-normal text-gray-500">· {recentActivity.length}</span>
          <ChevronDown className="ml-auto w-4 h-4 text-gray-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3"><ActivityFeed transactions={recentActivity} /></div>
      </details>
    </div>
  );
}
