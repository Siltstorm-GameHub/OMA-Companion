import { HeartColor as Heart } from "@/components/icons-color";
import ShareCardButton from "@/components/share/ShareCardButton";
import GiftIcon from "@/components/GiftIcon";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { getAvailableReviewYears, buildYearReview } from "@/lib/year-review";
import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import { getScopeTitle } from "@/lib/wanderpocal";
import { EmptyState } from "@/components/EmptyState";
import { CountUp } from "@/components/CountUp";
import CoinIcon from "@/components/CoinIcon";
import RankPointsIcon from "@/components/RankPointsIcon";
import Link from "next/link";
import { TrendingUp } from "@/components/icons";
import { Sparkles } from "@/components/icons";
import { CalendarDays, Swords, Clock, MessageSquare, Gamepad2, Medal, ArrowRight, Target } from "@/components/icons";
import { getBerlinDateParts } from "@/lib/time";
import { after } from "next/server";
import { isFirstYearReviewVisit } from "@/lib/year-review-prompt";
import YearReviewShareOverlay from "./YearReviewShareOverlay";

const MONTH_NAMES = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export default async function YearReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const me = await getSessionUser();
  if (!me) redirect("/login");

  const user = await prisma.user.findUnique({
    where:  { id: me.id },
    select: { createdAt: true, username: true, name: true, yearReviewSeenYear: true },
  });
  if (!user) redirect("/login");

  const availableYears = getAvailableReviewYears(user.createdAt);

  if (availableYears.length === 0) {
    const nextYear = getBerlinDateParts().year + 1;
    return (
      <div className="p-5 sm:p-6 max-w-3xl mx-auto animate-fade-in">
        <EmptyState
          type="generic"
          title="Noch kein Rückblick verfügbar"
          description={`Dein erster Jahresrückblick erscheint hier im Januar ${nextYear}, sobald dein erstes Jahr in der Community abgeschlossen ist.`}
          action={{ label: "Zurück zum Profil", href: "/profile" }}
        />
      </div>
    );
  }

  const { year: yearParam } = await searchParams;
  const requestedYear = yearParam ? parseInt(yearParam, 10) : NaN;
  const year = availableYears.includes(requestedYear) ? requestedYear : availableYears[0];

  const review = await buildYearReview(me.id, year);

  // Erster Besuch dieses Jahres: Teilen-Overlay zeigen und merken (beendet auch den Januar-Hinweis
  // bei "Heute für dich", siehe lib/year-review-prompt.ts)
  const firstVisit = isFirstYearReviewVisit(year, user.yearReviewSeenYear);
  if (firstVisit) {
    after(() => prisma.user.update({ where: { id: me.id }, data: { yearReviewSeenYear: year } }).catch(() => null));
  }
  const displayName = user.username ?? user.name ?? "Unbekannt";

  const statTiles: { icon: React.ReactNode; label: string; value: string; sub?: string; accent: string; iconCls: string }[] = [
    { icon: <CalendarDays className="w-4 h-4" />, label: "Events besucht", value: String(review.eventsAttended), accent: "from-emerald-500/8", iconCls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/15" },
    { icon: <Medal className="w-4 h-4" />,         label: "Event-Siege",   value: String(review.eventWins),      accent: "from-amber-500/8",   iconCls: "text-amber-400 bg-amber-500/10 border-amber-500/15" },
    { icon: <Swords className="w-4 h-4" />,        label: "Turniere gespielt", value: String(review.tournamentsPlayed), sub: review.tournamentWins > 0 ? `${review.tournamentWins}× gewonnen` : undefined, accent: "from-primary/10", iconCls: "text-primary-fg bg-primary-soft border-primary/40" },
    { icon: <Gamepad2 className="w-4 h-4" />,      label: "Lieblingsspiel", value: review.topGames[0] ?? "–", sub: review.topGames.slice(1, 3).join(" · ") || undefined, accent: "from-blue-500/8", iconCls: "text-blue-400 bg-blue-500/10 border-blue-500/15" },
    { icon: <Clock className="w-4 h-4" />,         label: "Voice-Stunden (geschätzt)", value: `${review.voiceHoursEstimate}h`, accent: "from-primary/8", iconCls: "text-primary bg-primary/10 border-primary/15" },
    { icon: <MessageSquare className="w-4 h-4" />, label: "Nachrichten (geschätzt)", value: `${review.messagesEstimate}+`, accent: "from-indigo-500/8", iconCls: "text-indigo-400 bg-indigo-500/10 border-indigo-500/15" },
  ];

  return (
    <div className="p-5 sm:p-6 max-w-6xl mx-auto space-y-5 animate-fade-in">

      {firstVisit && (
        <YearReviewShareOverlay userId={me.id} year={year} events={review.eventsAttended} wins={review.eventWins} wanderpokale={review.wanderpokale.length} />
      )}

      {/* ── Hero ────────────────────────────────────────────────────── */}
      <div className="glass card-shine relative overflow-hidden rounded-2xl p-6">
        <div className="absolute inset-0 bg-grid opacity-30 pointer-events-none" />

        <div className="relative flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <GiftIcon size={20} />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-white tracking-tight">Jahresrückblick {year}</h1>
              <p className="text-xs text-gray-500">{displayName}s Jahr in der Community</p>
            </div>
            <Link href={`/profile/rueckblick/story?year=${year}`}
              className="inline-flex items-center gap-1.5 rounded-control bg-violet-500 px-3 py-1.5 text-sm font-bold text-white hover:bg-violet-400">
              ▶ Als Story ansehen
            </Link>
            <ShareCardButton kind="year" id={me.id} params={{ y: String(year) }} size="sm" label="Mein Jahr teilen"
              text={`Mein Jahr ${year} in der OMA-Community:`} />
          </div>

          {availableYears.length > 1 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {availableYears.map(y => (
                <Link key={y} href={`/profile/rueckblick?year=${y}`}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                    y === year
                      ? "bg-violet-500/15 text-violet-300 border-violet-500/30"
                      : "bg-surface-2 text-gray-500 border-line hover:text-gray-300 hover:border-line-strong"
                  }`}>
                  {y}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Rang-Reise & Münzen ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="glass card-shine relative overflow-hidden rounded-2xl p-5">
          <p className="relative text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Punkte-Reise
          </p>
          <div className="relative flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 text-sm font-bold px-2.5 py-1 rounded-lg border border-line-strong bg-line text-gray-200 tabular-nums">
              <RankPointsIcon size={14} /> {review.rankPointsStart.toLocaleString("de-DE")}
            </span>
            <ArrowRight className="w-4 h-4 text-gray-600 shrink-0" />
            <span className="flex items-center gap-1.5 text-sm font-bold px-2.5 py-1 rounded-lg border border-primary/30 bg-primary/10 text-primary-fg tabular-nums">
              <RankPointsIcon size={14} /> {review.rankPointsEnd.toLocaleString("de-DE")}
            </span>
          </div>
          <p className="relative text-xs text-gray-500 mt-3 flex items-center gap-1.5">
            <RankPointsIcon size={12} />
            <span className="text-primary font-semibold tabular-nums">+<CountUp to={review.rankPointsEarned} /></span> Rang-Punkte in {year}
          </p>
        </div>

        <div className="glass card-shine relative overflow-hidden rounded-2xl p-5">
          <p className="relative text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
            <CoinIcon size={13} /> Münzen
          </p>
          <div className="relative flex items-end gap-6">
            <div>
              <p className="text-2xl font-extrabold text-amber-400 tabular-nums"><CountUp to={review.coinsEarned} /></p>
              <p className="text-xs text-gray-500 mt-0.5">verdient</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-gray-400 tabular-nums"><CountUp to={review.coinsSpent} /></p>
              <p className="text-xs text-gray-500 mt-0.5">ausgegeben</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Stat-Kacheln ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {statTiles.map((s, i) => (
          <div key={s.label} className={`card-hover card-shine glass relative overflow-hidden rounded-2xl p-4 animate-slide-up stagger-${(i % 6) + 1}`}>
            <div className={`absolute inset-0 bg-gradient-to-br ${s.accent} to-transparent pointer-events-none`} />
            <div className={`relative w-8 h-8 rounded-xl flex items-center justify-center mb-3 border ${s.iconCls}`}>{s.icon}</div>
            <p className="relative text-lg font-extrabold text-white leading-tight truncate" title={s.value}>{s.value}</p>
            {s.sub && <p className="relative text-xs text-gray-500 mt-0.5 truncate">{s.sub}</p>}
            <p className="relative text-xs text-gray-400 mt-1.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Highlights ───────────────────────────────────────────────── */}
      {(review.biggestWin || review.busiestMonth) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {review.biggestWin && (
            <div className="glass card-shine relative overflow-hidden rounded-2xl p-4">
              <p className="relative text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">🏆 Größter Gewinn</p>
              <p className="relative text-lg font-extrabold text-amber-400 tabular-nums flex items-center gap-1.5">
                +{review.biggestWin.amount.toLocaleString("de-DE")} <CoinIcon size={14} />
              </p>
              <p className="relative text-xs text-gray-400 mt-1">{review.biggestWin.reason}</p>
            </div>
          )}
          {review.busiestMonth && (
            <div className="glass card-shine relative overflow-hidden rounded-2xl p-4">
              <p className="relative text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">📈 Aktivster Monat</p>
              <p className="relative text-lg font-extrabold text-white">{MONTH_NAMES[review.busiestMonth.month - 1]}</p>
              <p className="relative text-xs text-gray-400 mt-1">{review.busiestMonth.count} Aktivitäten</p>
            </div>
          )}
        </div>
      )}

      {/* ── Geholte Wanderpokale ─────────────────────────────────────── */}
      {review.wanderpokale.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
            <Medal className="w-3.5 h-3.5" /> {review.wanderpokale.length === 1 ? "1 Wanderpokal geholt" : `${review.wanderpokale.length}× einen Wanderpokal geholt`}
          </h2>
          <div className="glass card-shine rounded-2xl p-4 flex flex-wrap gap-3">
            {review.wanderpokale.map(w => (
              <div key={`${w.trophy}-${w.startedAt}`} className="flex flex-col items-center gap-1 px-2.5 py-2 rounded-xl border border-line bg-surface-2">
                <WanderpokalEmblem trophy={w.trophy} size="md" />
                <span className="text-[10px] font-semibold text-gray-300">{getScopeTitle("trophy", w.trophy)}</span>
                <span className="text-[9px] text-gray-500">
                  {new Date(w.startedAt).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" })}
                  {w.defenses > 0 ? ` · ${w.defenses}× verteidigt` : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Minigames & Extras ───────────────────────────────────────── */}
      {(review.lul || review.predictions || review.donationsTotal > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {review.lul && (
            <div className="glass card-shine relative overflow-hidden rounded-2xl p-4">
              <p className="relative text-2xl font-extrabold text-white tabular-nums">{review.lul.points}</p>
              <p className="relative text-xs text-gray-400 mt-1.5">LuL-Punkte · {review.lul.spieltage} Spieltage{review.lul.wins > 0 ? ` · ${review.lul.wins} Siege` : ""}</p>
            </div>
          )}
          {review.predictions && (
            <div className="glass card-shine relative overflow-hidden rounded-2xl p-4">
              <p className="relative text-2xl font-extrabold text-white tabular-nums">{review.predictions.correct}/{review.predictions.total}</p>
              <p className="relative text-xs text-gray-400 mt-1.5 flex items-center gap-1"><Target className="w-3 h-3" /> Vorhersagen richtig</p>
            </div>
          )}
          {review.donationsTotal > 0 && (
            <div className="glass card-shine relative overflow-hidden rounded-2xl p-4">
              <p className="relative text-2xl font-extrabold text-white tabular-nums">{review.donationsTotal.toLocaleString("de-DE")}€</p>
              <p className="relative text-xs text-gray-400 mt-1.5 flex items-center gap-1"><Heart className="w-3 h-3" /> gespendet</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
