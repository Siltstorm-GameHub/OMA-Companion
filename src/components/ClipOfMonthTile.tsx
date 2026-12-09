import Link from "next/link";
import type { ReactNode } from "react";
import { Clapperboard, Play, Trophy } from "@/components/icons";
import { NewContentPing } from "@/components/NewContentPing";
import HubTile, { type HubRow } from "@/components/HubTile";
import { berlinDayDiff } from "@/lib/event-display";
import TwitchClipEmbed from "@/components/TwitchClipEmbed";

export type WinnerClip = {
  id: string;
  clipUrl: string;
  thumbnailUrl: string | null;
  clipTitle: string | null;
  twitchCreatorLogin: string | null;
  submittedBy: { name: string | null; username: string | null } | null;
};

/** Platzierung des letzten abgeschlossenen Wettbewerbs (nach Stimmen) */
export type ClipRankingEntry = { id: string; title: string; votes: number };

/** Laufende Abstimmung — Clip des Monats oder Clip des Jahres (beide gleich präsent auf der Übersicht) */
export type ActiveClipContest = {
  kind: "month" | "year";
  id: string;
  /** "Oktober" bzw. "2026" */
  label: string;
  votingEndsAt: string;
  nominationCount: number;
};

interface Props {
  winners: WinnerClip[];
  /** Monat des abgeschlossenen Wettbewerbs, z.B. "Oktober" */
  monthLabel: string;
  finishedContestId: string | null;
  active: ActiveClipContest | null;
  ranking: ClipRankingEntry[];
  nowIso: string;
  /** Host für den Twitch-Player (parent=…) — ohne ihn öffnet "Ansehen" die Clip-Seite */
  embedParent?: string | null;
}

const BTN = "shrink-0 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-control px-4 text-sm font-bold transition-colors";

function TwitchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#9146ff" aria-hidden="true">
      <path d="M4.32 1.5 1.5 6.87v13.63h5.14V24h2.9l2.9-2.9h4.35L22.5 15.4V1.5H4.32Zm16.24 13.09-3.19 3.19h-5.14l-2.9 2.9v-2.9H4.98V3.35h15.58v11.24Z" />
      <path d="M17.15 6.87h-1.93v5.79h1.93zM11.83 6.87h-1.93v5.79h1.93z" />
    </svg>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-canvas/90 px-2.5 py-1 text-xs font-bold text-violet-300 shadow-card">
      {children}
    </span>
  );
}

const daysLeftLabel = (endsAt: Date, now: Date) => {
  const d = berlinDayDiff(now, endsAt);
  if (endsAt.getTime() <= now.getTime()) return "endet gleich";
  if (d <= 0) return "endet heute";
  if (d === 1) return "endet morgen";
  return `noch ${d} Tage`;
};

/**
 * Startseiten-Kachel "Clip des Monats" im selben Gerüst wie die Events-Kachel (HubTile):
 * fest der Sieger-Clip (kein Karussell mehr), darunter Platz 2 und der laufende Wettbewerb.
 * Läuft gerade eine Abstimmung, steht sie vorne.
 */
export default function ClipOfMonthTile({ winners, monthLabel, finishedContestId, active, ranking, nowIso, embedParent }: Props) {
  const now = new Date(nowIso);
  const winner = winners[0] ?? null;
  const showVoting = !!active;
  const voteHref = active?.kind === "year" ? "/clip-des-jahres" : "/clip-des-monats";
  const voteTitle = active?.kind === "year" ? `Clip des Jahres ${active.label}` : active ? `Clip des Monats ${active.label}` : "";
  const pingId = showVoting ? `voting-${active!.id}` : winner ? `winner-${finishedContestId}` : null;

  const thumb = (url: string) => url.replace("%{width}", "480").replace("%{height}", "270");

  // Nach der Abstimmung: der Sieger-Clip direkt startbar (großer Player in der Kachel)
  const media = !showVoting && winner && embedParent ? (
    <div className="absolute inset-0 [&>*]:h-full">
      <TwitchClipEmbed clipUrl={winner.clipUrl} thumbnailUrl={winner.thumbnailUrl} title={winner.clipTitle ?? "Clip des Monats"} parent={embedParent}
        overlay={<>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 shadow-card">
              <Play className="ml-0.5 h-5 w-5 text-black" fill="black" />
            </span>
          </span>
          <Pill><span className="inline-flex items-center gap-1"><Trophy className="w-3.5 h-3.5" />{monthLabel} · Platz 1</span></Pill>
        </>} />
    </div>
  ) : (
    <Link href={showVoting ? voteHref : "/clip-des-monats"} className="group absolute inset-0 block" aria-label={showVoting ? "Zur Abstimmung" : "Clip ansehen"}>
      {showVoting ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/clip-contest-voting.png" alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : winner?.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb(winner.thumbnailUrl)} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a0b3d]">
          <Clapperboard className="w-8 h-8 text-gray-600" />
        </div>
      )}
      {!showVoting && winner && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
            <Play className="w-4 h-4 text-black ml-0.5" fill="black" />
          </span>
        </span>
      )}
      <Pill>
        <NewContentPing id={pingId} storageKey="clip-hub-ping-seen">
          {showVoting
            ? <>Abstimmung {voteTitle}</>
            : winner
              ? <span className="inline-flex items-center gap-1"><Trophy className="w-3.5 h-3.5" />{monthLabel} · Platz 1</span>
              : "Clip des Monats"}
        </NewContentPing>
      </Pill>
    </Link>
  );

  const winnerVotes = ranking[0]?.votes;
  const creator = winner
    ? winner.twitchCreatorLogin
      ? <span className="inline-flex items-center gap-1 text-violet-300"><TwitchIcon className="w-3 h-3 shrink-0" />{winner.twitchCreatorLogin}</span>
      : <>von {winner.submittedBy?.username ?? winner.submittedBy?.name ?? "Unbekannt"}</>
    : null;

  const main = showVoting ? (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight">
          {active!.kind === "year" ? <>Welcher Clip wird Clip des Jahres {active!.label}?</> : <>Welcher Clip gewinnt den {active!.label}?</>}
        </p>
        <p className="truncate text-xs text-muted">{active!.nominationCount} Clips im Rennen · {daysLeftLabel(new Date(active!.votingEndsAt), now)}</p>
      </div>
      <Link href={voteHref} className={`${BTN} bg-violet-500 text-white hover:bg-violet-400`}>Abstimmen</Link>
    </>
  ) : winner ? (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight">{winner.clipTitle ?? "Clip des Monats"}</p>
        <p className="truncate text-xs text-muted">
          {creator}{winnerVotes != null && <> · {winnerVotes} {winnerVotes === 1 ? "Stimme" : "Stimmen"}</>}
          {winners.length > 1 && <> · Gleichstand mit {winners.length - 1}</>}
        </p>
      </div>
      <Link href="/clip-des-monats" className={`${BTN} border border-line bg-line text-gray-300 hover:bg-line`}>
        <Play className="w-3 h-3" fill="currentColor" /> Ansehen
      </Link>
    </>
  ) : (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight">Noch keine Clips</p>
        <p className="truncate text-xs text-muted">Reich deinen besten Moment ein.</p>
      </div>
      <Link href="/clip-des-monats" className={`${BTN} border border-line bg-line text-gray-300 hover:bg-line`}>Ansehen</Link>
    </>
  );

  // Zeilen: im Abstimmungsmodus der Sieger des Vormonats (Rest: "Clip einreichen"); sonst Platz 2 und 3.
  const rows: HubRow[] = showVoting
    ? winner && active!.kind === "month"
      ? [{ key: "last-winner", href: "/clip-des-monats", lead: <span className="text-yellow-300">{monthLabel.slice(0, 3)}</span>, label: winner.clipTitle ?? "Clip des Monats", hint: <span className="text-gray-500">Sieger</span> }]
      : []
    : ranking.slice(1, 3).map((entry, i) => ({
        key: entry.id,
        href: "/clip-des-monats",
        lead: `#${i + 2}`,
        label: entry.title,
        hint: <span className="text-gray-500 tabular-nums">{entry.votes} {entry.votes === 1 ? "Stimme" : "Stimmen"}</span>,
      }));

  return (
    <HubTile
      ariaLabel={showVoting ? voteTitle : "Clip des Monats"}
      accent="violet"
      highlighted={showVoting}
      className="animate-slide-up stagger-2"
      media={media}
      main={main}
      rows={rows}
      placeholderRow={{ label: "Clip einreichen", href: "/clip-des-monats#einreichen" }}
      footer={{ label: showVoting ? "Alle Clips ansehen" : "Clip einreichen", href: showVoting ? voteHref : "/clip-des-monats#einreichen" }}
    />
  );
}
