import Link from "next/link";
import type { ReactNode } from "react";
import { Clapperboard, Play, Trophy } from "@/components/icons";
import { NewContentPing } from "@/components/NewContentPing";
import HubTile, { type HubRow } from "@/components/HubTile";
import { berlinDayDiff } from "@/lib/event-display";
import { rotateTied } from "@/lib/clip-home";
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

/** Sieger der letzten Wahl zum Clip des Jahres — nur in den Wochen nach dem Ergebnis (lib/clip-home.ts) */
export type YearWinner = {
  contestId: string;
  year: number;
  /** Bei Gleichstand mehrere — groß stehen sie abwechselnd (lib/clip-home.ts → rotateTied) */
  clips: WinnerClip[];
  votes: number | null;
  /** "big": groß in der Kachel · "row": goldene erste Zeile */
  phase: "big" | "row";
};

interface Props {
  winners: WinnerClip[];
  /** Monat des abgeschlossenen Wettbewerbs, z.B. "Oktober" */
  monthLabel: string;
  finishedContestId: string | null;
  active: ActiveClipContest | null;
  ranking: ClipRankingEntry[];
  /** Clip des Jahres nach dem Ergebnis (sonst null) */
  yearWinner?: YearWinner | null;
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

function Pill({ children, gold }: { children: ReactNode; gold?: boolean }) {
  return (
    <span className={`absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-canvas/90 px-2.5 py-1 text-xs font-bold shadow-card ${gold ? "text-yellow-300" : "text-violet-300"}`}>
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

/** Stimmenzahl erst ab so vielen zeigen — "1 Stimme" macht einen Sieg klein */
const MIN_VOTES_SHOWN = 3;
const votesLabel = (n: number | null | undefined) => (n != null && n >= MIN_VOTES_SHOWN ? `${n} Stimmen` : null);
/** Höchstens so viele Zeilen unter dem Clip */
const MAX_ROWS = 3;

/**
 * Startseiten-Kachel "Clip des Monats" im selben Gerüst wie die Events-Kachel (HubTile), ab lg quer:
 * fest der Sieger-Clip (kein Karussell mehr), darunter Platz 2 und 3. Läuft gerade eine Abstimmung, steht sie vorne.
 * Nach der Wahl zum Clip des Jahres steht deren Sieger erst groß in der Kachel (der Monatssieger rückt in die
 * Zeilen), danach noch eine Weile als goldene erste Zeile — eine laufende Abstimmung verdrängt er nie.
 */
export default function ClipOfMonthTile({ winners: tiedWinners, monthLabel, finishedContestId, active, ranking, yearWinner, nowIso, embedParent }: Props) {
  const now = new Date(nowIso);
  // Gleichstand: die Sieger wechseln sich vorne ab
  const winners = rotateTied(tiedWinners, now);
  const winner = winners[0] ?? null;
  const showVoting = !!active;
  const voteHref = active?.kind === "year" ? "/clip-des-jahres" : "/clip-des-monats";
  const voteTitle = active?.kind === "year" ? `Clip des Jahres ${active.label}` : active ? `Clip des Monats ${active.label}` : "";

  // Groß gezeigt: Jahressieger (frisch, keine Abstimmung) oder Monatssieger
  const year = yearWinner && yearWinner.clips.length > 0 ? { ...yearWinner, clips: rotateTied(yearWinner.clips, now) } : null;
  const yearBig = !showVoting && !!year && year.phase === "big";
  const shownAll = yearBig ? year!.clips : winners;
  const shown = shownAll[0] ?? null;
  const shownHref = yearBig ? "/clip-des-jahres" : "/clip-des-monats";
  const shownPill = yearBig ? `Clip des Jahres ${year!.year}` : `${monthLabel} · Platz 1`;
  const shownVotes = yearBig ? year!.votes : ranking[0]?.votes;
  const pingId = showVoting ? `voting-${active!.id}` : yearBig ? `year-winner-${year!.contestId}` : winner ? `winner-${finishedContestId}` : null;

  const thumb = (url: string) => url.replace("%{width}", "480").replace("%{height}", "270");
  const pillContent = <span className="inline-flex items-center gap-1"><Trophy className="w-3.5 h-3.5" />{shownPill}</span>;

  // Nach der Abstimmung: der Sieger-Clip direkt startbar (großer Player in der Kachel)
  const media = !showVoting && shown && embedParent ? (
    <div className="absolute inset-0 [&>*]:h-full">
      <TwitchClipEmbed clipUrl={shown.clipUrl} thumbnailUrl={shown.thumbnailUrl} title={shown.clipTitle ?? shownPill} parent={embedParent}
        overlay={<>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 shadow-card">
              <Play className="ml-0.5 h-5 w-5 text-black" fill="black" />
            </span>
          </span>
          <Pill gold={yearBig}>{pillContent}</Pill>
        </>} />
    </div>
  ) : (
    <Link href={showVoting ? voteHref : shownHref} className="group absolute inset-0 block" aria-label={showVoting ? "Zur Abstimmung" : "Clip ansehen"}>
      {showVoting ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/clip-contest-voting.png" alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : shown?.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb(shown.thumbnailUrl)} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a0b3d]">
          <Clapperboard className="w-8 h-8 text-gray-600" />
        </div>
      )}
      {!showVoting && shown && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
            <Play className="w-4 h-4 text-black ml-0.5" fill="black" />
          </span>
        </span>
      )}
      <Pill gold={yearBig}>
        <NewContentPing id={pingId} storageKey="clip-hub-ping-seen">
          {showVoting ? <>Abstimmung {voteTitle}</> : shown ? pillContent : "Clip des Monats"}
        </NewContentPing>
      </Pill>
    </Link>
  );

  const creatorOf = (c: WinnerClip) => c.twitchCreatorLogin
    ? <span className="inline-flex items-center gap-1 text-violet-300"><TwitchIcon className="w-3 h-3 shrink-0" />{c.twitchCreatorLogin}</span>
    : <>von {c.submittedBy?.username ?? c.submittedBy?.name ?? "Unbekannt"}</>;

  const main = showVoting ? (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight lg:line-clamp-3 lg:whitespace-normal xl:text-lg">
          {active!.kind === "year" ? <>Welcher Clip wird Clip des Jahres {active!.label}?</> : <>Welcher Clip gewinnt den {active!.label}?</>}
        </p>
        <p className="truncate text-xs text-muted">{active!.nominationCount} Clips im Rennen · {daysLeftLabel(new Date(active!.votingEndsAt), now)}</p>
      </div>
      <Link href={voteHref} className={`${BTN} bg-violet-500 text-white hover:bg-violet-400`}>Abstimmen</Link>
    </>
  ) : shown ? (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight lg:line-clamp-3 lg:whitespace-normal xl:text-lg">{shown.clipTitle ?? shownPill}</p>
        <p className="truncate text-xs text-muted">
          {creatorOf(shown)}{votesLabel(shownVotes) && <> · {votesLabel(shownVotes)}</>}
          {shownAll.length > 1 && <> · geteilter 1. Platz</>}
        </p>
      </div>
      <Link href={shownHref} className={`${BTN} border border-line bg-line text-gray-300 hover:bg-line`}>
        <Play className="w-3 h-3" fill="currentColor" /> Ansehen
      </Link>
    </>
  ) : (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-white leading-tight lg:line-clamp-3 lg:whitespace-normal xl:text-lg">Noch keine Clips</p>
        <p className="truncate text-xs text-muted">Reich deinen besten Moment ein.</p>
      </div>
      <Link href="/clip-des-monats" className={`${BTN} border border-line bg-line text-gray-300 hover:bg-line`}>Ansehen</Link>
    </>
  );

  // Goldene Zeile für den Jahressieger (wenn er nicht schon groß steht)
  const yearRow: HubRow[] = year && !yearBig ? [{
    key: "year-winner", href: "/clip-des-jahres",
    lead: <span className="inline-flex items-center gap-0.5 text-yellow-300"><Trophy className="w-3 h-3" aria-hidden />{year.year}</span>,
    label: year.clips[0].clipTitle ?? `Clip des Jahres ${year.year}`,
    hint: <span className="text-yellow-300/80 lg:hidden xl:inline">Clip des Jahres</span>,
  }] : [];
  // Steht der Jahressieger groß: die Mitsieger bei Gleichstand als goldene Zeilen
  const yearTiedRows: HubRow[] = yearBig ? year!.clips.slice(1).map((c): HubRow => ({
    key: `year-tied-${c.id}`, href: "/clip-des-jahres",
    lead: <span className="inline-flex items-center gap-0.5 text-yellow-300"><Trophy className="w-3 h-3" aria-hidden />#1</span>,
    label: c.clipTitle ?? `Clip des Jahres ${year!.year}`,
    hint: <span className="text-yellow-300/80 lg:hidden xl:inline">Clip des Jahres</span>,
  })) : [];
  const lastMonthRow: HubRow[] = winner
    ? [{ key: "last-winner", href: "/clip-des-monats", lead: <span className="text-yellow-300">{monthLabel.slice(0, 3)}</span>, label: winner.clipTitle ?? "Clip des Monats", hint: <span className="text-gray-500">Sieger</span> }]
    : [];

  // Zeilen: im Abstimmungsmodus Jahressieger + Sieger des Vormonats; steht der Jahressieger groß, seine Mitsieger
  // und der Monatssieger; sonst Jahressieger + die nächsten Plätze. Höchstens MAX_ROWS (Abstimmung: zwei).
  const rows: HubRow[] = (showVoting
    ? [...yearRow, ...(active!.kind === "month" ? lastMonthRow : [])]
    : yearBig
      ? [...yearTiedRows, ...lastMonthRow]
      : [
          ...yearRow,
          // Ohne den oben gezeigten Sieger (bei Gleichstand steht er nicht zwingend an Stelle 0 der Rangliste)
          ...ranking.filter(r => r.id !== winner?.id).map((entry): HubRow => {
            // Gleichstand: gleiche Stimmen = gleicher Platz (1, 1, 3) — ein Mitsieger steht als "#1" mit Pokal da, nicht als "#2"
            const place = 1 + ranking.filter(r => r.votes > entry.votes).length;
            return {
              key: entry.id,
              href: "/clip-des-monats",
              lead: place === 1
                ? <span className="inline-flex items-center gap-0.5 text-yellow-300"><Trophy className="w-3 h-3" aria-hidden />#1</span>
                : `#${place}`,
              label: entry.title,
              hint: <span className="text-gray-500 tabular-nums">{votesLabel(entry.votes)}</span>,
            };
          }),
        ]
  ).slice(0, MAX_ROWS);

  return (
    <HubTile
      ariaLabel={showVoting ? voteTitle : yearBig ? shownPill : "Clip des Monats"}
      accent="violet"
      stage
      wideMedia
      highlighted={showVoting}
      className="animate-slide-up stagger-2"
      media={media}
      main={main}
      rows={rows}
      // Nur während der Abstimmung — sonst stünde "Clip einreichen" doppelt da (Fußzeile)
      placeholderRow={showVoting ? { label: "Clip einreichen", href: "/clip-des-monats#einreichen" } : undefined}
      footer={{ label: showVoting ? "Alle Clips ansehen" : "Clip einreichen", href: showVoting ? voteHref : "/clip-des-monats#einreichen" }}
    />
  );
}
