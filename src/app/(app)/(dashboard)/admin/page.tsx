import { redirect } from "next/navigation";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { hasRight } from "@/lib/extra-rights";
import { loadAdminInbox } from "@/lib/admin-inbox";
import { notableTransactions } from "@/lib/admin-overview";
import { ChevronDown } from "@/components/icons";
import ActivityFeed from "./ActivityFeed";
import DatabaseExportButton from "./DatabaseExportButton";
import { InboxList, NotableList, Panel, PulseGrid, RunningList } from "./AdminOverviewParts";

/**
 * Admin → Übersicht. Oben die offenen Aufgaben mit Wartezeit (Bewerbungen, Vorschläge, Feedback,
 * Empfehlungen, Clips — einzeln mit Namen). Darunter der Puls der Community (7 Tage gegenüber Vorwoche),
 * was gerade läuft und die Buchungen. Aufgaben rund um Events stehen bewusst
 * nicht hier, sondern unter Events → "Verwalten" (/events/verwalten).
 * Quelle der Aufgaben ist dieselbe wie für die Zähler in der Seitenleiste (lib/admin-inbox.ts).
 */
export default async function AdminPage() {
  // Die Übersicht ist Mods vorbehalten — Mitglieder/Captains landen in ihrer Event-Verwaltung
  const me = await getSessionUser();
  if (!me || !hasMinRole(me.role, "moderator")) redirect("/events/verwalten");
  const isAdmin = hasMinRole(me.role, "admin");
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [inbox, recentActivity] = await Promise.all([
    loadAdminInbox(now, isAdmin, hasRight(me, "servers")),
    prisma.pointTransaction.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, username: true } } },
    }),
  ]);
  const { review, running, pulse, openCount } = inbox;
  const notable = notableTransactions(recentActivity);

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
          ? <p className="mt-2 text-sm text-gray-400">Alle Bewerbungen, Vorschläge, Empfehlungen und Meldungen sind erledigt.</p>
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
        <details className="group mt-2 border-t border-line pt-1">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
            Alle Buchungen <span className="font-normal text-subtle">· {recentActivity.length}</span>
            <ChevronDown className="ml-auto size-4 text-subtle transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2"><ActivityFeed transactions={recentActivity} /></div>
        </details>
      </Panel>

      {/* Es gibt sonst keine regelmäßigen Backups, siehe /api/admin/export */}
      {isAdmin && <DatabaseExportButton />}
    </div>
  );
}
