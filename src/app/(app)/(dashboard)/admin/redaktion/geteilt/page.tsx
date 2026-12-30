import Link from "next/link";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { SHARE_TARGETS } from "@/lib/share-card/kinds";
import { SHARE_TARGET_INFO } from "@/lib/share-card/share-targets";
import { shareUsage } from "@/lib/share-card/share-usage";

const SHARE_KIND_LABEL: Record<string, string> = {
  event: "Event (Ich bin dabei)", result: "Ergebnis", wanderpokal: "Wanderpokal", series: "Eventreihe",
  year: "Jahresrückblick", week: "Wochenkarte", profile: "Profil", rewind: "OMA Rewind", replay: "Dein Replay",
};

const SHARE_VARIANT_LABEL = { bilder: "Bilder", reel: "Reel", mein: "Mein Reel" } as const;

/** Social Media → Geteilte Karten: welche Bildkarten Mitglieder teilen, wohin und mit wie vielen Besuchen. */
export default async function GeteilteKartenPage() {
  await requireRole("admin");
  const thirtyDaysAgo = new Date(new Date().getTime() - 30 * 24 * 60 * 60 * 1000);
  const [shareStats, shareRows, shareTargets] = await Promise.all([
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

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link href="/admin/redaktion" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Redaktionsplan</Link>
        <PageHeader title="Geteilte Karten" description="Was Mitglieder in den letzten 30 Tagen aus der App geteilt haben." />
      </div>
      <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ["Geteilt / gespeichert", shareCount(["share", "download"])],
            ["Link / Text kopiert", shareCount(["copy", "text"])],
            ["Besuche über Links", shareCount(["visit"])],
          ].map(([label, n]) => (
            <div key={label} className="rounded-xl bg-surface-2 px-2 py-2.5">
              <p className="text-lg font-extrabold text-fg tabular-nums">{n}</p>
              <p className="text-[11px] text-subtle">{label}</p>
            </div>
          ))}
        </div>
        {shareKinds.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {shareKinds.map(k => (
              <li key={k} className="flex justify-between gap-2">
                <span>{SHARE_KIND_LABEL[k] ?? k}</span>
                <span className="tabular-nums">{shareCount(["share", "download", "copy"], k)} geteilt · {shareCount(["visit"], k)} Besuche</span>
              </li>
            ))}
          </ul>
        )}
        {shareTargets.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
            <p className="font-semibold text-fg">Wohin geteilt wird</p>
            <p className="mt-1">{SHARE_TARGETS.map(t => `${SHARE_TARGET_INFO[t].label} ${shareTargets.find(r => r.target === t)?._count._all ?? 0}`).join(" · ")}</p>
            <p className="mt-2 text-subtle">Gezählt wird das im Dialog gewählte Ziel, nicht der tatsächliche Beitrag.</p>
          </div>
        )}
        {shareRows.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
            <p className="font-semibold text-fg">Events und Reihen im Detail</p>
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
            <p className="mt-2 text-subtle">So oft war die Folie beim Teilen oder Speichern dabei.</p>
          </div>
        )}
      </section>
    </div>
  );
}
