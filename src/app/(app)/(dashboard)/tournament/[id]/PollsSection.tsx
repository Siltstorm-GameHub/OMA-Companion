"use client";
import { useState, useCallback } from "react";
import { ELIGIBILITY_TEXT, voterAllowed } from "@/lib/event-polls-shared";
import { useNow } from "@/lib/useNow";
import { usePolling } from "@/lib/usePolling";
import { ChevronDown, ChevronUp } from "@/components/icons";
import { Vote, Clock, Trophy, Check } from "@/components/icons";
import { usePollCountdown } from "@/components/PollCountdown";
import RankedAvatar from "@/components/RankedAvatar";
import CoinIcon from "@/components/CoinIcon";
import RankPointsIcon from "@/components/RankPointsIcon";
import { eventVoteReward, VOTE_REWARD_ONCE_HINT } from "@/lib/poll-vote-reward";

type PollAnswer = {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  rankPoints: number;
};

type Poll = {
  id: string;
  label: string;
  question: string;
  voterEligibility: string;
  answerType: string;
  customAnswers: string[];
  startAt: string;
  endAt: string;
  rewardsPaid: boolean;
  winnerIds: string[] | null;
  participationCoins: number;
  participationSeriesPoints: number;
  winnerCoins: number;
  winnerRankPoints: number;
  /** Tabellenpunkte für den Sieger (nur Reihentabelle) */
  winnerTablePoints?: number;
  voteCounts: Record<string, number>;
  myVote: string | null;
  answerOptions: PollAnswer[] | null;
  excludedUserIds: string[];
};

type Props = {
  eventId: string;
  userId: string | undefined;
  initialPolls: Poll[];
  /** Eigene Anmeldung beim Event ("player" | "spectator" | null) — wer abstimmen darf, steht vor dem Klick fest */
  myRole?: string | null;
  /** Anzahl Stimmberechtigter je voterEligibility ("players" …) für "12 von 18 haben abgestimmt" —
   *  bei "all" (alle Mitglieder) gibt es keine sinnvolle Gesamtzahl, dann nur die Stimmenzahl. */
  eligibleCounts?: Partial<Record<string, number>>;
};

/** Unter einer Stunde Restzeit: Countdown in Warnfarbe */
const URGENT_MS = 3_600_000;

function CountdownBadge({ startAt }: { startAt: string }) {
  const t = usePollCountdown(startAt);
  return (
    <span className="flex items-center gap-1 text-xs text-subtle">
      <Clock className="size-3.5" /> Startet in {t}
    </span>
  );
}

/** Restzeit gut sichtbar — unter einer Stunde in Warnfarbe */
function EndsCountdown({ endAt, urgent }: { endAt: string; urgent: boolean }) {
  const t = usePollCountdown(endAt);
  return (
    <span className={`flex items-center gap-1 text-xs font-bold tabular-nums ${urgent ? "text-warning" : "text-primary-fg"}`}>
      <Clock className="size-3.5" /> endet in {t}
    </span>
  );
}

/** "12 von 18 haben abgestimmt" mit Balken — ohne Gesamtzahl nur die Stimmen */
function Turnout({ votes, eligible }: { votes: number; eligible: number | null }) {
  if (!eligible) return <span className="text-xs text-subtle tabular-nums">{votes} {votes === 1 ? "Stimme" : "Stimmen"}</span>;
  const pct = Math.min(100, Math.round((votes / eligible) * 100));
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span className="truncate text-xs text-muted tabular-nums">{votes} von {eligible} haben abgestimmt</span>
    </span>
  );
}

function PollCard({
  poll,
  userId,
  eventId,
  onVoted,
  myRole,
  eligible,
}: {
  poll: Poll;
  userId: string | undefined;
  eventId: string;
  onVoted: (pollId: string, targetId: string) => void;
  myRole: string | null;
  eligible: number | null;
}) {
  // Nicht berechtigt: Knopf gesperrt und Hinweis — statt erst nach dem Klick eine Fehlermeldung
  const allowed = voterAllowed(poll.voterEligibility, myRole);
  const now = useNow();
  const startAt = new Date(poll.startAt).getTime();
  const endAt   = new Date(poll.endAt).getTime();
  const isActive = now >= startAt && now <= endAt;
  const isPast   = now > endAt;
  const isUpcoming = now < startAt;

  const [voting, setVoting] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(isPast && !isActive);

  const totalVotes = Object.values(poll.voteCounts).reduce((a, b) => a + b, 0);

  // rankPoints bleibt undefined bei freien Textantworten — daran hängt, ob ein Avatar gezeichnet wird.
  const answers: { id: string; label: string; image?: string | null; rankPoints?: number }[] =
    poll.answerType === "custom"
      ? poll.customAnswers.map(a => ({ id: a, label: a }))
      : (poll.answerOptions ?? []).map(u => ({
          id: u.id,
          label: u.username ?? u.name ?? u.id,
          image: u.image,
          rankPoints: u.rankPoints,
        }));

  async function castVote(targetId: string) {
    if (!userId || voting) return;
    setVoting(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${eventId}/polls/${poll.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        setError(d.error ?? "Fehler beim Abstimmen");
      } else {
        onVoted(poll.id, targetId);
      }
    } catch {
      setError("Netzwerkfehler");
    } finally {
      setVoting(false);
    }
  }

  const urgent = isActive && endAt - now < URGENT_MS;
  // Noch keine eigene Stimme, obwohl man darf: deutlich auffordern
  const needsMyVote = isActive && !!userId && allowed && !poll.myVote;

  const statusBadge = isActive
    ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-fg">
        <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />Läuft
      </span>
    : isPast
    ? <span className="shrink-0 rounded-full bg-surface-3 px-2 py-0.5 text-xs font-semibold text-subtle">Beendet</span>
    : <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5 text-xs font-semibold text-muted"><Clock className="size-3" />Bald</span>;

  return (
    <div className={`overflow-hidden rounded-card border bg-surface shadow-card ${needsMyVote ? "border-primary/50" : isActive ? "border-primary/25" : "border-line"}`}>
      {/* Kopf: Titel + Status, darunter Restzeit und Beteiligung */}
      <button
        type="button"
        aria-expanded={!collapsed}
        className="flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-surface-2"
        onClick={() => setCollapsed(v => !v)}
      >
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex min-w-0 items-center gap-2">
            <Vote className={`size-4 shrink-0 ${isActive ? "text-primary" : "text-subtle"}`} />
            <span className="truncate text-sm font-bold text-fg">{poll.label}</span>
            {statusBadge}
          </span>
          {(isActive || totalVotes > 0) && (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {isActive && <EndsCountdown endAt={poll.endAt} urgent={urgent} />}
              <Turnout votes={totalVotes} eligible={eligible} />
            </span>
          )}
        </span>
        {collapsed ? <ChevronDown className="mt-0.5 size-4 shrink-0 text-subtle" /> : <ChevronUp className="mt-0.5 size-4 shrink-0 text-subtle" />}
      </button>

      {!collapsed && (
        <div className="space-y-3 px-4 pb-4">
          <p className="text-sm font-semibold text-fg">{poll.question}</p>

          {isUpcoming && <CountdownBadge startAt={poll.startAt} />}

          {/* Sieger-Belohnung je Umfrage. Die Belohnung fürs Abstimmen steht einmal oben in der Sektion
              (gilt event-weit, nicht je Umfrage). */}
          {(poll.winnerCoins > 0 || poll.winnerRankPoints > 0 || (poll.winnerTablePoints ?? 0) > 0) && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="flex items-center gap-1.5 rounded-full bg-coin-soft px-2.5 py-1 text-coin">
                <Trophy className="size-3" /> Gewinner
                {poll.winnerCoins > 0 && <span className="flex items-center gap-0.5 font-bold">+{poll.winnerCoins} <CoinIcon size={12} /></span>}
                {poll.winnerRankPoints > 0 && <span className="flex items-center gap-0.5 font-bold">+{poll.winnerRankPoints} <RankPointsIcon size={12} /></span>}
              </span>
              {(poll.winnerTablePoints ?? 0) > 0 && (
                <span className="rounded-full bg-primary-soft px-2.5 py-1 font-bold text-primary-fg">+{poll.winnerTablePoints} Tabellenpunkte</span>
              )}
            </div>
          )}

          {needsMyVote && (
            <p className="rounded-control bg-primary-soft px-3 py-2 text-xs font-semibold text-primary-fg">
              Deine Stimme fehlt noch, tippe auf eine Antwort.
            </p>
          )}
          {poll.myVote && (
            <p className="flex items-center gap-1 text-xs font-semibold text-success">
              <Check className="size-3.5" />
              Du hast für „{answers.find(a => a.id === poll.myVote)?.label ?? poll.myVote}“ gestimmt{isActive ? " · ändern geht bis zum Ende" : ""}
            </p>
          )}

          {isActive && userId && !allowed && (
            <p className="rounded-control border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
              {ELIGIBILITY_TEXT[poll.voterEligibility] ?? "Du darfst hier nicht abstimmen"}.
            </p>
          )}
          {poll.winnerIds && poll.winnerIds.length > 1 && (
            <p className="text-xs text-coin">Gleichstand: alle Gleichplatzierten gewinnen und bekommen die volle Sieger-Belohnung.</p>
          )}

          {/* Answer options */}
          <div className="space-y-2">
            {answers.map(answer => {
              const count  = poll.voteCounts[answer.id] ?? 0;
              const pct    = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isWon  = poll.winnerIds?.includes(answer.id) ?? false;
              const isMine = poll.myVote === answer.id;
              const canVote = isActive && userId && allowed && !voting;

              return (
                <div
                  key={answer.id}
                  className={`relative w-full overflow-hidden rounded-control border bg-surface-2 transition-colors ${
                    isMine ? "border-success/50" : isWon ? "border-coin/50" : "border-line"
                  } ${canVote ? "hover:border-primary/50" : ""}`}
                >
                  {/* Anteil als Balken */}
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-500 ${isMine ? "bg-success/15" : isWon ? "bg-coin/15" : "bg-fg/5"}`}
                    style={{ width: `${pct}%` }}
                    aria-hidden
                  />
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => canVote && castVote(answer.id)}
                    className={`relative flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left ${canVote ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {answer.rankPoints !== undefined && (
                        <RankedAvatar
                          userId={answer.id}
                          src={answer.image}
                          alt={answer.label}
                          size={20}
                          className="w-5 h-5"
                        />
                      )}
                      <span className={`truncate text-sm font-semibold ${isMine ? "text-success" : isWon ? "text-coin" : "text-fg"}`}>
                        {answer.label}
                      </span>
                      {isWon && <Trophy className="size-3.5 shrink-0 text-coin" />}
                      {isMine && <Check className="size-3.5 shrink-0 text-success" />}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 text-xs tabular-nums text-subtle">
                      <span>{count}</span>
                      <span className="w-9 text-right font-semibold text-muted">{pct}%</span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}
          {voting && <p className="text-xs text-subtle">Stimme wird abgegeben…</p>}
        </div>
      )}
    </div>
  );
}

export default function PollsSection({ eventId, userId, initialPolls, myRole = null, eligibleCounts = {} }: Props) {
  const [polls, setPolls] = useState<Poll[]>(initialPolls);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${eventId}/polls`);
      if (res.ok) setPolls(await res.json() as Poll[]);
    } catch { /* ignore */ }
  }, [eventId]);

  usePolling(refresh, 30_000, { immediate: false });

  function handleVoted(pollId: string, targetId: string) {
    setPolls(prev =>
      prev.map(p => {
        if (p.id !== pollId) return p;
        const newCounts = { ...p.voteCounts };
        // Remove old vote count
        if (p.myVote) newCounts[p.myVote] = Math.max(0, (newCounts[p.myVote] ?? 1) - 1);
        // Add new vote count
        newCounts[targetId] = (newCounts[targetId] ?? 0) + 1;
        return { ...p, myVote: targetId, voteCounts: newCounts };
      })
    );
  }

  const now = useNow();
  const activePolls   = polls.filter(p => now >= new Date(p.startAt).getTime() && now <= new Date(p.endAt).getTime());
  const upcomingPolls = polls.filter(p => now < new Date(p.startAt).getTime());
  const pastPolls     = polls.filter(p => now > new Date(p.endAt).getTime());

  if (polls.length === 0) return null;
  const voteReward = eventVoteReward(polls);
  const hasVoted = polls.some(p => !!p.myVote);
  const card = (p: Poll) => (
    <PollCard key={p.id} poll={p} userId={userId} eventId={eventId} onVoted={handleVoted} myRole={myRole}
      eligible={eligibleCounts[p.voterEligibility] ?? null} />
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Vote className="size-4 text-primary" />
        <h2 className="text-base font-extrabold text-fg">Abstimmung nach dem Event</h2>
        {activePolls.length > 0 && (
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-fg">
            {activePolls.length} aktiv
          </span>
        )}
      </div>

      {(voteReward.participationCoins > 0 || voteReward.participationSeriesPoints > 0) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-control bg-surface-2 px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-fg">Fürs Abstimmen</span>
          {voteReward.participationCoins > 0 && <span className="flex items-center gap-0.5 font-bold text-coin">+{voteReward.participationCoins} <CoinIcon size={12} /></span>}
          {voteReward.participationSeriesPoints > 0 && <span className="font-bold text-primary-fg">+{voteReward.participationSeriesPoints} Tabellenpunkte</span>}
          <span>· {hasVoted ? "Hast du dir schon gesichert. Weitere Umfragen bringen keine zusätzliche Belohnung." : VOTE_REWARD_ONCE_HINT}</span>
        </div>
      )}

      {activePolls.length > 0 && (
        <div className="space-y-2">
          {activePolls.map(card)}
        </div>
      )}

      {upcomingPolls.length > 0 && (
        <div className="space-y-2">
          {upcomingPolls.map(card)}
        </div>
      )}

      {pastPolls.length > 0 && (
        <div className="space-y-2">
          {pastPolls.map(card)}
        </div>
      )}
    </div>
  );
}
