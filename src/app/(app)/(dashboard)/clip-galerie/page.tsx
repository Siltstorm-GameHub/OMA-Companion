import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { Images, Monitor, Trophy } from "@/components/icons";
import TwitchClipEmbed from "@/components/TwitchClipEmbed";
import ClipWinnerCard from "@/components/ClipWinnerCard";
import ClipsNav from "@/components/clips/ClipsNav";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import { clipYearOf } from "@/lib/clip-order";
import Link from "next/link";
import { clipPath, clipPostHref, clipRefOf } from "@/lib/clip-ref";

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

type Nomination = {
  id: string;
  clipUrl: string;
  thumbnailUrl: string | null;
  clipTitle: string | null;
  customTitle: string | null;
  submittedBy: { name: string | null; username: string | null } | null;
  twitchCreatorLogin: string | null;
  partnerTwitchLogin: string | null;
};

/**
 * Clips → Reiter "Galerie": nach Clip-Jahren (Dez–Nov) gruppiert. Oben im Jahr der Clip des Jahres
 * groß, darunter ALLE Monatssieger als Raster — Monatssieger bleiben dauerhaft sichtbar (früher
 * verschwanden sie, sobald der Clip des Jahres gewählt war).
 */
export default async function ClipGaleriePage() {
  const embedParent = ((await headers()).get("host") ?? "localhost").split(":")[0];

  const [finishedYearly, finishedMonthly, studioClips] = await Promise.all([
    prisma.yearlyClipContest.findMany({ where: { status: "finished" }, orderBy: { year: "desc" } }),
    prisma.monthlyClipContest.findMany({ where: { status: "finished" }, orderBy: [{ year: "desc" }, { month: "desc" }] }),
    // freigegebene Clips aus der App "OMA Hub Studio"
    prisma.studioClip.findMany({
      where: { status: "approved" }, orderBy: { createdAt: "desc" }, take: 24,
      select: { id: true, videoUrl: true, thumbnailUrl: true, title: true, game: true, createdAt: true, user: { select: { name: true, username: true } } },
    }),
  ]);

  const allWinnerIds = [...new Set([...finishedYearly, ...finishedMonthly].flatMap((c) => c.winnerNominationIds))];
  const nominations = allWinnerIds.length
    ? await prisma.clipNomination.findMany({
        where: { id: { in: allWinnerIds } },
        include: { submittedBy: { select: { name: true, username: true } } },
      })
    : [];
  const nominationById = new Map<string, Nomination>(nominations.map((n) => [n.id, n]));
  const resolve = (ids: string[]) => ids.map((id) => nominationById.get(id)).filter((n): n is Nomination => !!n);

  // Clip-Jahre: Jahressieger + Monatssieger (Dezember zählt zum Folgejahr)
  const years = new Map<number, { yearly: (typeof finishedYearly)[number] | null; months: (typeof finishedMonthly)[number][] }>();
  for (const y of finishedYearly) years.set(y.year, { yearly: y, months: [] });
  for (const m of finishedMonthly) {
    const cy = clipYearOf(m.month, m.year);
    if (!years.has(cy)) years.set(cy, { yearly: null, months: [] });
    years.get(cy)!.months.push(m);
  }
  const sortedYears = [...years.entries()].sort((a, b) => b[0] - a[0]);

  return (
    <div className="px-4 pb-4 pt-0 sm:p-6 max-w-6xl mx-auto space-y-6 animate-fade-in">
      <BoardSectionNav active="clips" />
      <ClipsNav active="galerie" />

      {studioClips.length > 0 && (
        <section aria-label="Community-Clips" className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-300">
            <Monitor className="w-4 h-4 text-primary-fg" /> Neu aus der Community
            <span className="font-normal text-gray-500">· eingereicht mit OMA Hub Studio</span>
            <span className="h-px flex-1 bg-line" />
          </h2>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {studioClips.map((c) => (
              <div key={c.id} className="rounded-2xl overflow-hidden border border-line bg-surface-2/40">
                <TwitchClipEmbed clipUrl={c.videoUrl} thumbnailUrl={c.thumbnailUrl} title={c.title} parent={embedParent} />
                <div className="px-4 py-3 border-t border-line">
                  <p className="text-white font-semibold truncate">{c.title}</p>
                  <p className="text-sm text-gray-400 mt-0.5 truncate">
                    von <span className="text-primary-fg">{c.user.name ?? c.user.username ?? "Unbekannt"}</span>
                    {c.game && <> · {c.game}</>}
                    {" · "}{c.createdAt.toLocaleDateString("de-DE", { day: "numeric", month: "short" })}
                  </p>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <Link href={clipPath(clipRefOf("studio", c.id))} className="font-semibold text-primary-fg hover:underline">Beiträge zum Clip →</Link>
                    <Link href={clipPostHref(clipRefOf("studio", c.id))} className="text-muted hover:text-fg">Beitrag schreiben</Link>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {sortedYears.length === 0 && studioClips.length === 0 && (
        <div className="glass rounded-2xl p-8 text-center text-gray-400">
          <Images className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>Noch keine Sieger-Clips.</p>
        </div>
      )}

      {sortedYears.map(([year, { yearly, months }]) => {
        const yearlyWinners = yearly ? resolve(yearly.winnerNominationIds) : [];
        return (
          <section key={year} aria-label={`Clip-Jahr ${year}`} className="space-y-4">
            <h2 className="flex items-center gap-3 text-sm font-semibold text-gray-300">
              {year} <span className="h-px flex-1 bg-line" />
            </h2>

            {yearlyWinners.length > 0 && yearly && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Trophy className="w-3.5 h-3.5" /> Clip des Jahres {year}
                  {yearlyWinners.length > 1 && <span className="font-normal text-amber-300/70">· Gleichstand</span>}
                </p>
                <div className={`grid gap-4 ${yearlyWinners.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 lg:max-w-3xl"}`}>
                  {yearlyWinners.map((w) => (
                    <ClipWinnerCard key={w.id} winner={w} embedParent={embedParent} rewardCoins={yearly.rewardCoins} badgeLabel="Clip des Jahres" />
                  ))}
                </div>
              </div>
            )}

            {months.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-400">Clips des Monats</p>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {months.flatMap((m) => resolve(m.winnerNominationIds).map((w) => (
                    <ClipWinnerCard key={`${m.id}-${w.id}`} winner={w} embedParent={embedParent} rewardCoins={m.rewardCoins}
                      badgeLabel={`${MONTH_NAMES[m.month - 1]} ${m.year}`} />
                  )))}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
