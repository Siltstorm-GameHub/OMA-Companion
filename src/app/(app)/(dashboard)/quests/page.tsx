import Link from "next/link";
import { Glyph, QuestGlyph } from "@/components/ui/Glyph";
import { buttonClasses } from "@/components/ui/button-styles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { activeQuestWhere, ensureWeekQuests, QUEST_TYPE_META, type QuestType } from "@/lib/quests";
import { QUEST_ACTIONS, QUEST_PACED } from "@/lib/quests-meta";
import { CheckCircle2, ChevronDown, ChevronRight } from "@/components/icons";
import CoinIcon from "@/components/CoinIcon";
import QuestRegenerateButton from "./QuestRegenerateButton";
import { formatBerlinDate, getBerlinDateParts } from "@/lib/time";
import { daysLeftInWeek, isQuestHidden, questWeek, WEEK_BONUS_COINS, WEEK_BONUS_NEEDED, weekLabel } from "@/lib/quest-week";
import { getMonthGoalView } from "@/lib/month-goal-service";
import { MonthGoalPanel } from "@/components/quests/MonthGoalCard";
import { spinDateKey } from "@/lib/daily-spin";
import { getSwipeSummary } from "@/lib/games/deck";
import { dailyRate, questCoins, questRatio, sortOpenQuests } from "@/lib/quest-view";

const MONTH_NAMES = [
  "Januar","Februar","März","April","Mai","Juni",
  "Juli","August","September","Oktober","November","Dezember",
];

type QuestWithProgress = {
  id: string; title: string; type: string; target: number; reward: number; weekStart: string | null; surprise: boolean;
  progress: { current: number; completed: boolean }[];
};

const toRow = (q: QuestWithProgress) => ({
  ...q,
  current: Math.min(q.progress[0]?.current ?? 0, q.target),
  completed: q.progress[0]?.completed ?? false,
});
type Row = ReturnType<typeof toRow>;

export default async function QuestsPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login");
  const userId = me.id;
  const isStaff = me.role === "admin" || me.role === "moderator";

  const now = new Date();
  const nowParts = getBerlinDateParts(now);
  const month = nowParts.month;
  const year  = nowParts.year;

  const week = questWeek(now);
  const weekDays = daysLeftInWeek(now);                 // inkl. heute
  // Alte Monatsquests laufen noch bis zum Monatsende (UTC-Kalenderarithmetik für reine Tageszahlen)
  const monthDays = new Date(Date.UTC(year, month, 0)).getUTCDate() - nowParts.day + 1;

  await ensureWeekQuests(now);

  const visibleEvent = { hidden: false, OR: [{ seriesId: null }, { series: { hidden: false } }] };

  const [currentQuests, historyQuests, bonuses, goal, spunToday, swipe, nextEvent, nextTournament, activePoll] = await Promise.all([
    prisma.quest.findMany({
      where: activeQuestWhere(now),
      include: { progress: { where: { userId } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    prisma.quest.findMany({
      where: { NOT: activeQuestWhere(now), progress: { some: { userId } } },
      include: { progress: { where: { userId } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 60,
    }),
    prisma.questWeekBonus.findMany({ where: { userId }, select: { weekStart: true, coins: true } }),
    getMonthGoalView(userId, now).catch(err => { console.error("[monatsziel]", err); return null; }),
    // ── Hinweise "wo geht das gerade" ──
    prisma.dailySpin.findUnique({ where: { userId_date: { userId, date: spinDateKey() } }, select: { id: true } }).then(Boolean).catch(() => false),
    getSwipeSummary(userId).catch(() => null),
    prisma.event.findFirst({
      where: { ...visibleEvent, status: "open", startAt: { gt: now }, registrations: { none: { userId } } },
      orderBy: { startAt: "asc" },
      select: { id: true, title: true, startAt: true },
    }),
    prisma.event.findFirst({
      where: { ...visibleEvent, type: "tournament", status: { in: ["open", "closed"] }, startAt: { gt: now } },
      orderBy: { startAt: "asc" },
      select: { id: true, title: true, startAt: true },
    }),
    prisma.eventPoll.findFirst({
      where: { startAt: { lte: now }, endAt: { gt: now }, event: { hidden: false }, votes: { none: { voterId: userId } } },
      orderBy: { endAt: "asc" },
      select: { eventId: true, label: true, event: { select: { title: true } } },
    }),
  ]);

  const rows = currentQuests.map(toRow);
  const weekly = rows.filter(q => q.weekStart);
  const monthly = rows.filter(q => !q.weekStart);
  const done = weekly.filter(q => q.completed);
  const bonusByWeek = new Map(bonuses.map(b => [b.weekStart, b.coins]));
  const hasBonus = bonusByWeek.has(week.key);
  const earned = questCoins(weekly).earned + (bonusByWeek.get(week.key) ?? 0);
  const total = questCoins(weekly).total + WEEK_BONUS_COINS;
  const allDone = weekly.length > 0 && done.length === weekly.length;

  const guildId = process.env.DISCORD_GUILD_ID;
  const discordUrl = guildId ? `https://discord.com/channels/${guildId}` : null;
  const when = (d: Date) => formatBerlinDate(d, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

  /** Ziel des Los-Buttons + Hinweis aus echten Daten */
  const actionFor = (type: QuestType): { label: string; href: string; external: boolean; hint: string | null } | null => {
    const a = QUEST_ACTIONS[type];
    if (!a) return null;
    switch (type) {
      case "DAILY_SPIN":
        return { label: a.label, href: a.href, external: false, hint: spunToday ? "heute schon gedreht" : "heute noch nicht gedreht" };
      case "SWIPE_DAYS":
      case "GAME_SWIPE":
        return { label: a.label, href: a.href, external: false, hint: swipe && swipe.open > 0 ? `${swipe.open} ${swipe.open === 1 ? "Karte wartet" : "Karten warten"}` : null };
      case "EVENT_ATTEND":
        return nextEvent
          ? { label: a.label, href: `/tournament/${nextEvent.id}`, external: false, hint: `nächstes: ${nextEvent.title}, ${when(nextEvent.startAt)}` }
          : { label: a.label, href: a.href, external: false, hint: null };
      case "PREDICTION_MADE":
        return nextTournament
          ? { label: a.label, href: `/tournament/${nextTournament.id}`, external: false, hint: `z.B. ${nextTournament.title}` }
          : { label: a.label, href: a.href, external: false, hint: "gerade kein Turnier zum Tippen" };
      case "POLL_VOTE":
        return activePoll
          ? { label: a.label, href: `/tournament/${activePoll.eventId}#abstimmung`, external: false, hint: `läuft: ${activePoll.label} · ${activePoll.event.title}` }
          : { label: a.label, href: a.href, external: false, hint: "gerade läuft keine Abstimmung" };
      default:
        if (a.href === "discord") return discordUrl ? { label: a.label, href: discordUrl, external: true, hint: null } : null;
        return { label: a.label, href: a.href, external: false, hint: null };
    }
  };

  // Verlauf: eine Zeile je Woche (früher: je Monat)
  const history = new Map<string, { label: string; quests: Row[]; bonus: number }>();
  for (const q of historyQuests) {
    const key = q.weekStart ?? `${q.year}-${q.month}`;
    const entry = history.get(key) ?? {
      label: q.weekStart ? weekLabel(q.weekStart) : `${MONTH_NAMES[q.month - 1]} ${q.year}`,
      quests: [], bonus: q.weekStart ? bonusByWeek.get(q.weekStart) ?? 0 : 0,
    };
    entry.quests.push(toRow(q));
    history.set(key, entry);
  }

  const card = (q: Row, daysToGo: number, until: string) => {
    const type = q.type as QuestType;
    if (isQuestHidden(q, now)) {
      return (
        <article key={q.id} className="flex flex-col gap-3 rounded-card border border-dashed border-line-strong bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface-3 text-muted"><Glyph name="question" className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-extrabold leading-snug text-fg">Überraschungsquest</p>
              <p className="mt-0.5 text-xs text-subtle">Am Mittwoch siehst du, was es ist. Gezählt wird schon jetzt.</p>
            </div>
            <Reward coins={q.reward} />
          </div>
        </article>
      );
    }
    const meta = QUEST_TYPE_META[type];
    const action = q.completed ? null : actionFor(type);
    const paced = QUEST_PACED[type];
    const rate = paced ? dailyRate(q, daysToGo) : null;
    const pct = Math.round(questRatio(q) * 100);
    return (
      <article key={q.id} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><QuestGlyph type={type} className="size-5" /></span>
          <div className="min-w-0 flex-1">
            {q.surprise && <p className="text-xs font-semibold text-coin">Überraschung · doppelte Münzen</p>}
            <p className="text-base font-extrabold leading-snug text-fg">{q.title}</p>
            {QUEST_ACTIONS[type] && <p className="mt-0.5 text-xs text-subtle">{QUEST_ACTIONS[type]!.counts}</p>}
          </div>
          <Reward coins={q.reward} />
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
            <span className="font-bold tabular-nums text-fg">{q.current}/{q.target} <span className="font-normal text-muted">{meta?.unit}</span></span>
            <span className="text-xs font-semibold tabular-nums text-primary-fg">{pct} %</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          {(rate !== null || action?.hint) && (
            <p className="mt-1.5 text-xs text-muted">
              {rate !== null && <>~{rate} {paced!.unit} pro Tag bis {until}</>}
              {rate !== null && action?.hint && " · "}
              {action?.hint && <span className="text-primary-fg">{action.hint}</span>}
            </p>
          )}
        </div>
        {action && (action.external
          ? <a href={action.href} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md", "mt-auto")}>{action.label} ↗</a>
          : <Link href={action.href} className={buttonClasses("primary", "md", "mt-auto")}>{action.label} <ChevronRight className="w-4 h-4" /></Link>)}
      </article>
    );
  };

  return (
    <div className="px-4 pb-6 pt-0 sm:p-6 max-w-3xl mx-auto space-y-6 animate-fade-in">

      {/* ── Kopf: Wochenbonus + Münzen ── */}
      <section aria-label="Quest-Fortschritt" className="rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[200px] flex-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Quests</h1>
            {weekly.length > 0 ? (
              <>
                <p className="mt-1 text-sm text-muted">
                  {hasBonus
                    ? <span className="font-semibold text-success">Wochenbonus geholt</span>
                    : <><span className="font-semibold text-fg">{done.length} von {WEEK_BONUS_NEEDED}</span> für den Wochenbonus (+{WEEK_BONUS_COINS})</>}
                  {" · "}neue Quests {weekDays === 1 ? "morgen" : `in ${weekDays} Tagen`}
                </p>
                <div className="mt-3 flex max-w-sm gap-1.5" aria-hidden>
                  {weekly.map((q, i) => (
                    <span key={q.id} className={`h-2 flex-1 rounded-full ${i < done.length ? "bg-success" : i < WEEK_BONUS_NEEDED ? "bg-line-strong" : "bg-line"}`} />
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted">Ab Montag gibt es jede Woche fünf neue Quests. Drei davon reichen für den Wochenbonus.</p>
            )}
          </div>
          {weekly.length > 0 && (
            <div className="text-right">
              <p className="flex items-center justify-end gap-1 text-xl font-extrabold tabular-nums text-coin">
                <CoinIcon size={16} />{earned.toLocaleString("de-DE")}
                <span className="text-sm font-semibold text-subtle">/ {total.toLocaleString("de-DE")}</span>
              </p>
              <p className="mt-0.5 text-xs text-subtle">Münzen diese Woche</p>
            </div>
          )}
          {isStaff && weekly.length > 0 && <QuestRegenerateButton />}
        </div>
        {allDone && (
          <p className="mt-3 flex items-center gap-2 text-sm text-success">
            <CheckCircle2 className="size-4 shrink-0" /> Alle fünf geschafft. Am Montag gibt es neue Quests.
          </p>
        )}
      </section>

      {/* ── Diese Woche: am nächsten am Ziel zuerst ── */}
      {weekly.length > done.length && (
        <section aria-label="Quests dieser Woche" className="space-y-3">
          <h2 className="text-base font-extrabold text-fg">Diese Woche</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[...sortOpenQuests(weekly.filter(q => !isQuestHidden(q, now))), ...weekly.filter(q => isQuestHidden(q, now))].map(q => card(q, weekDays, "Sonntag"))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <details className="group overflow-hidden rounded-card border border-line bg-surface" open={allDone}>
          <summary className="flex min-h-11 cursor-pointer select-none list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <CheckCircle2 className="size-4 text-success" />
            <span className="text-sm font-semibold text-fg">{done.length} erledigt</span>
            <ChevronDown className="ml-auto size-4 text-subtle transition-transform group-open:rotate-180" />
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {done.map(q => <DoneRow key={q.id} type={q.type} title={q.title} coins={q.reward} />)}
            {hasBonus && <DoneRow type="" title="Wochenbonus" coins={bonusByWeek.get(week.key)!} />}
          </ul>
        </details>
      )}

      {goal && <MonthGoalPanel goal={goal} discordUrl={discordUrl} />}

      {/* ── Alte Monatsquests: laufen noch bis zum Monatsende ── */}
      {monthly.length > 0 && (
        <section aria-label="Letzte Monatsquests" className="space-y-3">
          <div>
            <h2 className="text-base font-extrabold text-fg">Letzte Monatsquests</h2>
            <p className="text-sm text-muted">Noch bis zum {formatBerlinDate(new Date(now.getTime() + (monthDays - 1) * 86_400_000), { day: "numeric", month: "long" })}, danach gibt es nur noch Wochenquests.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[...sortOpenQuests(monthly), ...monthly.filter(q => q.completed)].map(q => card(q, monthDays, "Monatsende"))}
          </div>
        </section>
      )}

      {/* ── Verlauf ── */}
      {history.size > 0 && (
        <section aria-label="Verlauf" className="space-y-2">
          <h2 className="text-base font-extrabold text-fg">Verlauf</h2>
          <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {Array.from(history.entries()).map(([key, { label, quests, bonus }]) => {
              const coins = questCoins(quests).earned + bonus;
              return (
                <details key={key} className="group">
                  <summary className="flex min-h-11 cursor-pointer select-none list-none items-center gap-3 px-4 py-2.5 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                    <span className="w-36 text-sm font-medium text-fg">{label}</span>
                    <span className="text-xs tabular-nums text-subtle">{quests.filter(q => q.completed).length} erledigt</span>
                    {coins > 0 && <span className="text-xs font-semibold tabular-nums text-coin">+{coins.toLocaleString("de-DE")}</span>}
                    <ChevronDown className="ml-auto size-4 text-subtle transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="pb-2">
                    {quests.map(q => (
                      <li key={q.id} className={`flex items-center gap-3 px-4 py-1.5 text-xs ${q.completed ? "text-fg" : "text-subtle"}`}>
                        <QuestGlyph type={q.type} className="size-3.5 text-subtle" />
                        <span className="min-w-0 flex-1 truncate">{q.title}</span>
                        <span className="tabular-nums">{q.completed ? `+${q.reward}` : `${q.current}/${q.target}`}</span>
                      </li>
                    ))}
                    {bonus > 0 && (
                      <li className="flex items-center gap-3 px-4 py-1.5 text-xs text-fg">
                        <Glyph name="star" className="size-3.5 text-subtle" />
                        <span className="min-w-0 flex-1 truncate">Wochenbonus</span>
                        <span className="tabular-nums">+{bonus}</span>
                      </li>
                    )}
                  </ul>
                </details>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function Reward({ coins }: { coins: number }) {
  return <span className="flex shrink-0 items-center gap-1 rounded-full bg-coin-soft px-2.5 py-1 text-sm font-bold tabular-nums text-coin">+{coins}<CoinIcon size={13} /></span>;
}

function DoneRow({ type, title, coins }: { type: string; title: string; coins: number }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span className="shrink-0 text-subtle">{type ? <QuestGlyph type={type} /> : <Glyph name="star" />}</span>
      <span className="min-w-0 flex-1 truncate text-sm text-fg">{title}</span>
      <span className="flex items-center gap-0.5 text-xs font-semibold tabular-nums text-success">+{coins}<CoinIcon size={11} /></span>
    </li>
  );
}
