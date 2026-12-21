"use client";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useNow } from "@/lib/useNow";
import { toast } from "sonner";
import { UserX } from "@/components/icons";
import { Vote, Trophy, Clock, CheckCircle2, Trash2 } from "@/components/icons";

type User = { id: string; name: string | null; username: string | null; image: string | null };

type PublicPoll = {
  id: string;
  label: string;
  question: string;
  answerType: string;
  customAnswers: string[];
  startAt: string;
  endAt: string;
  winnerIds: string[] | null;
  voteCounts: Record<string, number>;
  answerOptions: { id: string; name: string | null; username: string | null; image: string | null }[] | null;
  excludedUserIds: string[];
  participationCoins: number;
  participationSeriesPoints: number;
  winnerCoins: number;
  /** Rang-Punkte für den Sieger (feste Regeln) */
  winnerRankPoints: number;
  /** Tabellenpunkte für den Sieger (nur Reihentabelle) */
  winnerTablePoints?: number;
};

type AdminPoll = {
  id: string;
  voterEligibility: string;
  votes: { voterId: string; targetId: string; isManual: boolean }[];
};

type Props = {
  eventId: string;
  /** Stimmen einsehen/nachtragen/entfernen — nur Admins */
  isAdmin: boolean;
  /** Kandidaten ausschließen — Moderatoren und Admins */
  isMod: boolean;
  /** Event ist bereits vollständig abgeschlossen ("finished") — nur noch Ergebnis-Übersicht,
   * keine Stimmen-/Kandidaten-Verwaltung mehr (die ist nur während der Umfragephase sinnvoll). */
  readOnly?: boolean;
  registeredUsers: User[];
  spectatorUsers: User[];
  /** Alle User der Plattform — nötig für Umfragen mit voterEligibility "all", bei denen auch
   * Nicht-Teilnehmer abstimmen dürfen. */
  allUsers: User[];
};

function userName(u: User) { return u.username ?? u.name ?? "?"; }

/** Wer darf laut voterEligibility der Umfrage überhaupt abstimmen? "all" ist NICHT auf
 * Event-Teilnehmer beschränkt — dort darf buchstäblich jeder App-User abstimmen. */
function eligibleVoters(voterEligibility: string, registeredUsers: User[], spectatorUsers: User[], allUsers: User[]): User[] {
  if (voterEligibility === "players") return registeredUsers;
  if (voterEligibility === "spectators") return spectatorUsers;
  if (voterEligibility === "participants") return [...registeredUsers, ...spectatorUsers];
  return allUsers; // "all"
}

function answerOptionsFor(poll: PublicPoll, registeredUsers: User[], spectatorUsers: User[]): { id: string; label: string }[] {
  const excluded = new Set(poll.excludedUserIds);
  if (poll.answerType === "custom") return poll.customAnswers.map(a => ({ id: a, label: a }));
  if (poll.answerType === "players") return registeredUsers.filter(u => !excluded.has(u.id)).map(u => ({ id: u.id, label: userName(u) }));
  if (poll.answerType === "spectators") return spectatorUsers.filter(u => !excluded.has(u.id)).map(u => ({ id: u.id, label: userName(u) }));
  return [];
}

/** Voller Kandidatenpool (auch bereits ausgeschlossene) — Basis für die Ausschluss-Verwaltung.
 * Bei "custom" gibt es keine User-Kandidaten, die man ausschließen könnte. */
function candidatePoolFor(poll: PublicPoll, registeredUsers: User[], spectatorUsers: User[]): User[] {
  if (poll.answerType === "players") return registeredUsers;
  if (poll.answerType === "spectators") return spectatorUsers;
  return [];
}

/** Textfeld mit Tipp-Vorschlägen statt langer nativer Dropdown-Liste — tippt man, werden die
 * Optionen live nach Übereinstimmung im Namen gefiltert; Klick auf einen Vorschlag wählt ihn aus. */
function SearchableSelect({
  options, value, onChange, disabled, placeholder,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  disabled: boolean;
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.id === value);

  const filtered = useMemo(() => {
    const sorted = [...options].sort((a, b) => a.label.localeCompare(b.label));
    const q = query.trim().toLowerCase();
    return q ? sorted.filter(o => o.label.toLowerCase().includes(q)) : sorted;
  }, [options, query]);

  return (
    <div className="relative flex-1 min-w-[120px]">
      <input
        type="text"
        disabled={disabled}
        value={selected ? selected.label : query}
        onChange={e => {
          setQuery(e.target.value);
          if (value) onChange("");
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className="w-full rounded-control px-2 py-1 text-xs text-fg bg-surface-2 border border-line focus:border-primary outline-none transition-colors disabled:opacity-50"
      />
      {open && !disabled && filtered.length > 0 && (
        <div className="absolute z-10 mt-1 left-0 right-0 max-h-40 overflow-y-auto rounded-control border border-gray-700 bg-gray-800 shadow-lg">
          {filtered.map(o => (
            <button
              key={o.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => { onChange(o.id); setQuery(""); setOpen(false); }}
              className="w-full text-left px-2 py-1.5 text-xs text-fg truncate block hover:bg-violet-600/30 transition-colors"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AddVoteForm({
  candidates, answers, saving, onSubmit,
}: {
  candidates: User[];
  answers: { id: string; label: string }[];
  saving: boolean;
  onSubmit: (voterId: string, targetId: string) => void;
}) {
  const [voterId, setVoterId] = useState("");
  const [targetId, setTargetId] = useState("");
  const voterOptions = candidates.map(u => ({ id: u.id, label: userName(u) }));

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <SearchableSelect options={voterOptions} value={voterId} onChange={setVoterId} disabled={saving} placeholder="Person suchen…" />
      <SearchableSelect options={answers} value={targetId} onChange={setTargetId} disabled={saving} placeholder="Stimme für…" />
      <button
        type="button"
        disabled={!voterId || !targetId || saving}
        onClick={() => { onSubmit(voterId, targetId); setVoterId(""); setTargetId(""); }}
        className="text-xs px-2.5 py-1 rounded-control bg-violet-600 hover:bg-violet-500 text-fg disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
      >
        Eintragen
      </button>
    </div>
  );
}

export default function LivePollsPanel({ eventId, isAdmin, isMod, readOnly = false, registeredUsers, spectatorUsers, allUsers }: Props) {
  const [polls, setPolls] = useState<PublicPoll[] | null>(null);
  const [adminPolls, setAdminPolls] = useState<Record<string, AdminPoll>>({});
  const [savingFor, setSavingFor] = useState<string | null>(null);
  const canManage = isAdmin && !readOnly;
  const canExclude = isMod && !readOnly;

  const userById = useMemo(() => new Map(allUsers.map(u => [u.id, u])), [allUsers]);
  // Muss oberhalb der frühen Returns stehen: nach einem bedingten return darf kein Hook folgen.
  const now = useNow();

  const refresh = useCallback(async () => {
    const publicRes = await fetch(`/api/events/${eventId}/polls`);
    if (publicRes.ok) setPolls(await publicRes.json() as PublicPoll[]);
    if (canManage) {
      const adminRes = await fetch(`/api/admin/events/${eventId}/polls`);
      if (adminRes.ok) {
        const data = await adminRes.json() as AdminPoll[];
        setAdminPolls(Object.fromEntries(data.map(p => [p.id, p])));
      }
    }
  }, [eventId, canManage]);

  // Daten beim Öffnen laden (der State wird erst nach dem fetch gesetzt, nicht synchron im Effect)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh(); }, [refresh]);

  async function submitVote(pollId: string, voterId: string, targetId: string) {
    if (!targetId) return;
    setSavingFor(`${pollId}:${voterId}`);
    try {
      const res = await fetch(`/api/admin/polls/${pollId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manualVoterId: voterId, manualTargetId: targetId }),
      });
      if (res.ok) {
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error((err as { error?: string }).error ?? "Fehler beim Eintragen der Stimme");
      }
    } catch {
      toast.error("Netzwerkfehler beim Eintragen der Stimme");
    } finally {
      setSavingFor(null);
    }
  }

  async function toggleExcluded(poll: PublicPoll, userId: string) {
    const next = poll.excludedUserIds.includes(userId)
      ? poll.excludedUserIds.filter(id => id !== userId)
      : [...poll.excludedUserIds, userId];
    setSavingFor(`${poll.id}:exclude:${userId}`);
    try {
      const res = await fetch(`/api/admin/polls/${poll.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excludedUserIds: next }),
      });
      if (res.ok) {
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error((err as { error?: string }).error ?? "Fehler beim Ausschließen");
      }
    } catch {
      toast.error("Netzwerkfehler beim Ausschließen");
    } finally {
      setSavingFor(null);
    }
  }

  async function removeVote(pollId: string, voterId: string) {
    setSavingFor(`${pollId}:${voterId}`);
    try {
      const res = await fetch(`/api/admin/polls/${pollId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeVoterId: voterId }),
      });
      if (res.ok) {
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error((err as { error?: string }).error ?? "Fehler beim Entfernen der Stimme");
      }
    } catch {
      toast.error("Netzwerkfehler beim Entfernen der Stimme");
    } finally {
      setSavingFor(null);
    }
  }

  if (polls === null) return null;
  if (polls.length === 0) return null;

  return (
    <div className="rounded-control p-4 space-y-4" style={{ background: "rgba(139,92,246,0.05)", border: "1px solid rgba(139,92,246,0.15)" }}>
      <div className="flex items-center gap-2">
        <Vote className="w-3.5 h-3.5 text-violet-400" />
        <span className="text-xs font-semibold text-violet-300">Live-Umfragen</span>
        {!canManage && (
          <span className="text-xs text-subtle ml-auto">
            {readOnly ? "Nur lesend – Event ist bereits abgeschlossen" : "Stimmen nachtragen erfordert Admin-Rechte"}
          </span>
        )}
      </div>

      <div className="space-y-4">
        {polls.map(poll => {
          const isOpen = now <= new Date(poll.endAt).getTime();
          const answers = answerOptionsFor(poll, registeredUsers, spectatorUsers);
          const candidatePool = candidatePoolFor(poll, registeredUsers, spectatorUsers);
          const excludedSet = new Set(poll.excludedUserIds);
          const totalVotes = Object.values(poll.voteCounts).reduce((a, b) => a + b, 0);
          const admin = adminPolls[poll.id];

          const voteByVoter = new Map<string, string>();
          if (admin) for (const v of admin.votes) voteByVoter.set(v.voterId, v.targetId);

          // Bereits abgestimmt (Name wird über allUsers aufgelöst — bei voterEligibility "all"
          // können auch Nicht-Teilnehmer des Events abgestimmt haben)
          const votedRows = admin
            ? [...admin.votes]
                .map(v => ({ vote: v, user: userById.get(v.voterId) ?? { id: v.voterId, name: v.voterId, username: null, image: null } }))
                .sort((a, b) => userName(a.user).localeCompare(userName(b.user)))
            : [];

          // Wer ist laut voterEligibility grundsätzlich stimmberechtigt, hat aber noch nicht abgestimmt?
          const notYetVoted = admin
            ? eligibleVoters(admin.voterEligibility, registeredUsers, spectatorUsers, allUsers).filter(u => !voteByVoter.has(u.id))
            : [];

          return (
            <div key={poll.id} className="rounded-control border border-line bg-black/10 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-fg truncate">{poll.label}</p>
                  <p className="text-xs text-subtle truncate">{poll.question}</p>
                </div>
                {isOpen ? (
                  <span className="text-xs text-amber-400 bg-amber-500/10 border border-warning/30 px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Läuft noch
                  </span>
                ) : (
                  <span className="text-xs text-subtle bg-line border border-line px-2 py-0.5 rounded-full shrink-0">Beendet</span>
                )}
              </div>

              {/* Belohnungs-Hinweis */}
              {(poll.participationCoins > 0 || poll.participationSeriesPoints > 0 || poll.winnerCoins > 0 || poll.winnerRankPoints > 0 || (poll.winnerTablePoints ?? 0) > 0) && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-subtle">
                  {(poll.participationCoins > 0 || poll.participationSeriesPoints > 0) && (
                    <span>
                      Fürs Abstimmen (einmal pro Event, nicht je Umfrage):{" "}
                      {poll.participationCoins > 0 && <span className="text-amber-400 font-medium">{poll.participationCoins} Münzen</span>}
                      {poll.participationCoins > 0 && poll.participationSeriesPoints > 0 && " + "}
                      {poll.participationSeriesPoints > 0 && <span className="text-primary font-medium">{poll.participationSeriesPoints} Tabellenpunkte</span>}
                    </span>
                  )}
                  {(poll.winnerCoins > 0 || poll.winnerRankPoints > 0 || (poll.winnerTablePoints ?? 0) > 0) && (
                    <span className="flex items-center gap-1">
                      <Trophy className="w-3 h-3 text-amber-400" />
                      Gewinner:{" "}
                      {[
                        poll.winnerCoins > 0 ? <span key="c" className="text-amber-400 font-medium">{poll.winnerCoins} Münzen</span> : null,
                        poll.winnerRankPoints > 0 ? <span key="r" className="text-purple-400 font-medium">{poll.winnerRankPoints} Rang-Punkte</span> : null,
                        (poll.winnerTablePoints ?? 0) > 0 ? <span key="t" className="text-primary font-medium">{poll.winnerTablePoints} Tabellenpunkte</span> : null,
                      ].filter(Boolean).flatMap((n, i) => i === 0 ? [n] : [" + ", n])}
                    </span>
                  )}
                </div>
              )}

              {/* Moderator/Admin: Kandidaten von der Umfrage ausschließen (Klick auf den Namen) */}
              {canExclude && candidatePool.length > 0 && (
                <div className="rounded-control border border-danger/30 bg-danger-soft p-2.5 space-y-2">
                  <div className="flex items-start gap-1.5">
                    <UserX className="w-3.5 h-3.5 text-danger shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-danger">Kandidaten ausschließen</p>
                      <p className="text-xs text-muted leading-snug">
                        Klick auf einen Namen schließt die Person aus dieser Umfrage aus (bereits abgegebene Stimmen für sie werden entfernt). Erneuter Klick lässt sie wieder zu.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {candidatePool.map(u => {
                      const isExcluded = excludedSet.has(u.id);
                      const isSaving = savingFor === `${poll.id}:exclude:${u.id}`;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          disabled={isSaving}
                          onClick={() => toggleExcluded(poll, u.id)}
                          title={isExcluded ? "Wieder zur Wahl zulassen" : "Von der Umfrage ausschließen"}
                          className={`inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                            isExcluded
                              ? "border-red-700/60 bg-danger-soft text-danger/80 line-through"
                              : "border-line-strong bg-line text-fg hover:border-danger/30 hover:bg-danger-soft hover:text-danger"
                          } max-lg:min-h-10`}
                        >
                          {isExcluded && <UserX className="w-3 h-3 shrink-0" />}
                          {userName(u)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Aggregierte Ergebnisse (für alle sichtbar) */}
              <div className="space-y-1.5">
                {answers.map(a => {
                  const count = poll.voteCounts[a.id] ?? 0;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const isWinner = poll.winnerIds?.includes(a.id) ?? false;
                  return (
                    <div key={a.id} className="relative rounded-control overflow-hidden" style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-line)" }}>
                      <div className="absolute inset-0" style={{ width: `${pct}%`, background: isWinner ? "rgba(251,191,36,0.10)" : "rgba(255,255,255,0.03)" }} />
                      <div className="relative flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className={`text-xs truncate flex items-center gap-1 ${isWinner ? "text-amber-300 font-medium" : "text-fg/90"}`}>
                          {isWinner && <Trophy className="w-3 h-3 shrink-0" />}
                          {a.label}
                        </span>
                        <span className="text-xs text-subtle shrink-0">{count} · {pct}%</span>
                      </div>
                    </div>
                  );
                })}
                {answers.length === 0 && <p className="text-xs text-subtle italic">Keine Antwortoptionen.</p>}
              </div>

              {/* Admin: Stimmen einsehen/ändern + neue Stimmen (auch für Nicht-Teilnehmer bei "all") nachtragen */}
              {canManage && admin && (
                <div className="pt-2 border-t border-line space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-xs text-subtle uppercase tracking-widest mb-1">Bereits abgestimmt ({votedRows.length})</p>
                    {votedRows.map(({ vote, user }) => {
                      const isSaving = savingFor === `${poll.id}:${vote.voterId}`;
                      return (
                        <div key={vote.voterId} className="flex items-center gap-2">
                          <span className="flex-1 text-xs text-fg/90 truncate">{userName(user)}</span>
                          <span className="text-xs text-success flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            {answers.find(a => a.id === vote.targetId)?.label ?? vote.targetId}
                            {vote.isManual && <span className="text-subtle">(manuell)</span>}
                          </span>
                          <select
                            value=""
                            disabled={isSaving}
                            onChange={e => submitVote(poll.id, vote.voterId, e.target.value)}
                            className="w-32 rounded-control px-2 py-1 text-xs text-fg bg-surface-2 border border-line focus:border-primary outline-none transition-colors shrink-0 disabled:opacity-50"
                          >
                            <option value="">Ändern…</option>
                            {answers.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                          </select>
                          <button
                            type="button"
                            title="Stimme entfernen"
                            disabled={isSaving}
                            onClick={() => removeVote(poll.id, vote.voterId)}
                            className="p-1 rounded-md text-subtle hover:text-danger hover:bg-surface-2 transition-colors disabled:opacity-40 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    {votedRows.length === 0 && <p className="text-xs text-subtle italic">Noch keine Stimmen.</p>}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-subtle uppercase tracking-widest mb-1">
                      Stimme nachtragen (z.B. für wer nicht über die App abgestimmt hat)
                    </p>
                    <AddVoteForm
                      candidates={notYetVoted}
                      answers={answers}
                      saving={savingFor?.startsWith(`${poll.id}:`) ?? false}
                      onSubmit={(voterId, targetId) => submitVote(poll.id, voterId, targetId)}
                    />
                    {notYetVoted.length === 0 && (
                      <p className="text-xs text-subtle italic">Alle stimmberechtigten Personen haben bereits abgestimmt.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
