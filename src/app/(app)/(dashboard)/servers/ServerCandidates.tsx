"use client";

import Link from "next/link";
import { useState } from "react";
import GameCover from "@/components/GameCover";
import RankedAvatar from "@/components/RankedAvatar";
import ServerInterestButtons, { type InterestState } from "@/components/games/ServerInterestButtons";
import { ChevronRight, Info, Sparkles } from "@/components/icons";
import type { ServerCandidate } from "@/lib/games/server-candidates-server";
import {
  SERVER_READY_MIN_INTEREST, SERVER_READY_MIN_REGULAR, SERVER_SCORE_WEIGHTS, SERVER_SOURCE_LABELS,
  candidateScore, isReadyForServer, missingForReady,
} from "@/lib/games/server-candidates";
import { formatPlayers, formatPrice, subscriptionBadges } from "@/lib/games/options";

function CandidateCard({ c, rank, canInterest }: { c: ServerCandidate; rank: number; canInterest: boolean }) {
  const [interest, setInterest] = useState<InterestState>({ level: c.myInterest, regular: c.regular, casual: c.casual });
  const counts = { ...interest, inCount: c.inCount, wishCount: c.wishCount };
  const score = candidateScore(counts);
  const ready = isReadyForServer(interest);
  const missing = missingForReady(interest);
  const players = formatPlayers(c.minPlayers, c.maxPlayers);
  const price = c.isFree ? "Kostenlos" : formatPrice(c.priceCents, c.priceCurrency);
  const subs = subscriptionBadges(c.subscriptions);
  const facts = [players, c.crossplay ? "Crossplay" : null, price, subs.length ? `Im Abo: ${subs.join(", ")}` : null]
    .filter(Boolean) as string[];

  return (
    <li className="space-y-2.5 py-3.5">
      <div className="flex items-start gap-3">
        <GameCover game={c.name} coverUrl={c.coverUrl} className="h-11 w-16 shrink-0" rounded="rounded-lg" fallbackVariant="plain" />
        <div className="min-w-0 flex-1">
          <Link href={`/spiele/${c.slug}`} className="flex w-fit max-w-full items-center gap-1 text-sm font-bold text-fg hover:text-primary-fg">
            <span className="truncate">{rank}. {c.name}</span> <ChevronRight className="size-3 shrink-0 text-subtle" />
          </Link>
          {/* Stand bis zur Schwelle: das Wichtigste, deshalb direkt unter dem Namen */}
          {ready
            ? <p className="flex items-center gap-1 text-xs font-bold text-primary-fg"><Sparkles className="size-3" /> Genug Zusagen, das Team ist dran</p>
            : <p className="text-xs text-muted"><b className="text-fg">{interest.regular + interest.casual} wären dabei</b>{missing && <>, es fehlen noch {missing.total > 0 ? missing.total : ""}{missing.total > 0 && missing.regular > 0 ? ", davon " : ""}{missing.regular > 0 ? `${missing.regular} regelmäßig` : ""}</>}</p>}
          <p className="truncate text-xs text-subtle">{[...facts, `${c.inCount} am Start`, `${c.wishCount} würden es holen`].join(" · ")}</p>
        </div>
        <span className="shrink-0 text-right text-xs tabular-nums text-subtle" title={c.source ? `Server-tauglich: ${SERVER_SOURCE_LABELS[c.source]}` : undefined}><b className="block text-base leading-none text-fg">{score}</b>Punkte</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {canInterest && <ServerInterestButtons slug={c.slug} initial={interest} onChange={setInterest} />}
        {c.people.length > 0 && (
          <span className="flex -space-x-1.5" aria-label="Zugesagt haben">
            {c.people.slice(0, 6).map(p => (
              <span key={p.id} title={p.name} className="rounded-full ring-2 ring-[var(--bg-surface)]"><RankedAvatar userId={p.id} src={p.image} alt={p.name} size={24} /></span>
            ))}
          </span>
        )}
      </div>
    </li>
  );
}

const FIRST = 5;
/** Kandidaten für neue Community-Server (aus GameSwipe), mit offen erklärtem Score. */
export default function ServerCandidates({ candidates, canInterest }: { candidates: ServerCandidate[]; canInterest: boolean }) {
  const w = SERVER_SCORE_WEIGHTS;
  const [all, setAll] = useState(false);
  return (
    <section id="kandidaten" className="scroll-mt-20 space-y-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
      <div>
        <h2 className="font-display text-lg font-extrabold text-fg">Welcher Server kommt als Nächstes?</h2>
        <p className="mt-1 text-sm text-muted">
          Sag, bei welchem Spiel du dabei wärst. Geht der Server online, wird deine Anfrage automatisch gestellt.
        </p>
      </div>

      {candidates.length === 0 ? (
        <p className="text-xs text-subtle">
          Noch keine Kandidaten. Markiere in <Link href="/spiele" className="text-primary-fg hover:underline">GameSwipe</Link> Spiele
          als server-tauglich, dann tauchen sie hier auf.
        </p>
      ) : (
        <ol className="divide-y divide-line">
          {(all ? candidates : candidates.slice(0, FIRST)).map((c, i) => <CandidateCard key={c.id} c={c} rank={i + 1} canInterest={canInterest} />)}
        </ol>
      )}
      {!all && candidates.length > FIRST && <button type="button" onClick={() => setAll(true)} className="min-h-11 w-full rounded-control border border-line-strong text-sm font-bold text-fg hover:bg-surface-2">Alle {candidates.length} anzeigen</button>}
      <details className="rounded-control bg-surface-2 border border-line px-3 py-2 text-xs text-muted">
        <summary className="cursor-pointer select-none flex min-h-9 items-center gap-1.5 text-fg/85">
          <Info className="w-3.5 h-3.5" /> So entsteht die Reihenfolge
        </summary>
        <ul className="mt-2 space-y-0.5 list-disc pl-4">
          <li>Punkte = regelmäßig dabei × {w.regular} + gelegentlich dabei × {w.casual} + „Am Start“ × {w.in} + „Würde ich holen“ × {w.wish}</li>
          <li>
            Bereit zum Einrichten ab {SERVER_READY_MIN_INTEREST} Zusagen, davon mindestens {SERVER_READY_MIN_REGULAR} regelmäßig —
            dann landet der Kandidat beim Team.
          </li>
          <li>Fehlt ein Spiel? Auf der Spielseite unter „Mithelfen“ als server-tauglich markieren.</li>
        </ul>
      </details>
    </section>
  );
}
