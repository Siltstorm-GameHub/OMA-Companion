import { redirect } from "next/navigation";
import ShareCardButton from "@/components/share/ShareCardButton";
import Link from "next/link";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { loadAdminInbox } from "@/lib/admin-inbox";
import { notableTransactions } from "@/lib/admin-overview";
import { CalendarPlus, ChevronDown, Coins, Megaphone, Zap } from "@/components/icons";
import ActivityFeed from "./ActivityFeed";
import WanderpocalRecomputeButton from "./WanderpocalRecomputeButton";
import DatabaseExportButton from "./DatabaseExportButton";
import RewardRecalcPanel from "./RewardRecalcPanel";
import { InboxList, NotableList, Panel, PulseGrid, RunningList, UpcomingList } from "./AdminOverviewParts";

/**
 * Admin → Übersicht. Oben die Aufgaben in zwei Stufen mit Wartezeit: "Dringend" (Turniere,
 * Umfragephasen, vorbei und nicht abgeschlossen) und "Prüfen" (Freigaben, Bewerbungen, Vorschläge,
 * Einsprüche — einzeln mit Namen). Darunter die nächsten 48 Stunden, der Puls der Community (7 Tage
 * gegenüber Vorwoche), was gerade läuft, auffällige Buchungen und Schnellaktionen.
 * Quelle der Aufgaben ist dieselbe wie für die Zähler in der Seitenleiste (lib/admin-inbox.ts).
 */
const SHARE_KIND_LABEL: Record<string, string> = {
  event: "Event (Ich bin dabei)", result: "Ergebnis", wanderpokal: "Wanderpokal", series: "Eventreihe",
  year: "Jahresrückblick", week: "Wochenkarte", profile: "Profil", rewind: "OMA Rewind", replay: "Dein Replay",
};

export default async function AdminPage() {
  // Die Übersicht ist Mods vorbehalten — Mitglieder/Captains landen in ihrer Event-Verwaltung
  const me = await getSessionUser();
  if (!me || !hasMinRole(me.role, "moderator")) redirect("/events/verwalten");
  const isAdmin = hasMinRole(me.role, "admin");
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [inbox, recentActivity, shareStats] = await Promise.all([
    loadAdminInbox(now),
    prisma.pointTransaction.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, username: true } } },
    }),
    prisma.shareCardEvent.groupBy({ by: ["kind", "action"], where: { createdAt: { gte: thirtyDaysAgo } }, _count: { _all: true } }).catch(() => []),
  ]);
  const shareCount = (action: string[], kind?: string) =>
    shareStats.filter(r => action.includes(r.action) && (!kind || r.kind === kind)).reduce((n, r) => n + r._count._all, 0);
  const shareKinds = [...new Set(shareStats.map(r => r.kind))].sort((a, b) => shareCount(["share", "download", "copy"], b) - shareCount(["share", "download", "copy"], a));
  const { urgent, review, upcoming, running, pulse } = inbox;
  const notable = notableTransactions(recentActivity);
  const openCount = urgent.length + review.filter((r) => !r.key.startsWith("more-")).length;
  const urgentCount = urgent.length;

  const quick = [
    { href: "/events/verwalten/neu", label: "Event anlegen", icon: CalendarPlus, show: true },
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
            : `${openCount} ${openCount === 1 ? "Aufgabe" : "Aufgaben"} offen${urgentCount > 0 ? `, davon ${urgentCount} dringend` : ""}`}
        </p>
      </div>

      {/* ── Zu erledigen ── */}
      <Panel title="Zu erledigen">
        {urgent.length === 0 && review.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">Alle Events, Freigaben und Meldungen sind erledigt.</p>
        ) : (
          <>
            <InboxList label="Dringend" items={urgent} now={now} />
            <InboxList label="Prüfen" items={review} now={now} />
          </>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Panel title="Nächste 48 Stunden" right={<Link href="/events/verwalten" className="text-xs text-primary hover:text-primary-fg">Alle Events →</Link>}>
          <UpcomingList events={upcoming} now={now} />
        </Panel>
        <Panel title={<>Puls der Community <span className="font-normal text-gray-500">· 7 Tage, ggü. Vorwoche</span></>}>
          <PulseGrid pulse={pulse} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Panel title="Läuft gerade">
          <RunningList items={running} now={now} />
        </Panel>
        <Panel title={<>Auffällige Buchungen <span className="font-normal text-gray-500">· 7 Tage</span></>}>
          <NotableList items={notable} />
        </Panel>
      </div>

      {/* ── Teilbare Bildkarten (lib/share-card) ── */}
      <Panel title={<>Geteilte Bildkarten <span className="font-normal text-gray-500">· 30 Tage</span></>}
        right={<ShareCardButton kind="week" id="community" size="sm" label="Wochenkarte" text="Das war diese Woche in der OMA-Community:" />}>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["Geteilt / gespeichert", shareCount(["share", "download"])],
            ["Link kopiert", shareCount(["copy"])],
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
      </Panel>

      {/* ── Wartung: Wanderpokal-Halter neu berechnen (nur Admins, API verlangt "admin") ── */}
      {isAdmin && <WanderpocalRecomputeButton />}

      {/* ── Wartung: Datenbank-Backup herunterladen (nur Admins) ── */}
      {isAdmin && <DatabaseExportButton />}

      {/* ── Wartung: Rang-Punkte nach dem festen Belohnungssystem neu berechnen (nur Admins) ── */}
      {isAdmin && <RewardRecalcPanel />}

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
