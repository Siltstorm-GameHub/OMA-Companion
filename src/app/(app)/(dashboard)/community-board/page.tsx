import { redirect } from "next/navigation";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import CoachRatingSection from "./CoachRatingSection";
import BoardClient from "./BoardClient";
import Link from "next/link";
import { Trophy } from "@/components/icons";
import { runningClipVote } from "@/lib/board-clips";
import { formatBerlinDate } from "@/lib/time";
import { buttonClasses } from "@/components/ui/button-styles";

export const metadata = { title: "Community-Board | OMA" };

/**
 * Community-Board: Feed der Community wie in Social Media — hier entsteht auch alles (Verfassen-Feld mit allen
 * Werkzeugen). Rechts das Büro in kurz, das volle Büro unter /community-board/buero.
 * Links: ?neu=beitrag|anleitung|vorschlag&event=<id> öffnet das Verfassen-Feld vorbefüllt (compose.ts);
 * ?neu=idee leitet zu den Wünschen auf /funktionen (Ideen sind seit 2026-12 nicht mehr im Board).
 */
export default async function CommunityBoardPage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/community-board");
  // Ideen für die App gibt es seit 2026-12 nur noch als Wunsch auf /funktionen
  if ((await searchParams).neu === "idee") redirect("/funktionen/neue-funktion?feedback=wish");
  const vote = await runningClipVote().catch(() => null);

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-6xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="feed" />
      <PageHeader title="Community-Board" description="Teile Bilder, Clips, Berichte und Eventvorschläge — bewerte, was dir gefällt."
        actions={hasMinRole(me.role, "moderator") ? <Link href="/community-board/moderation" className={buttonClasses("outline", "sm")}>Moderation</Link> : undefined} />
      {/* Clip-Abstimmung läuft: Hinweis über dem Feed */}
      {vote && (
        <Link href={vote.href}
          className="card-hover flex min-h-14 items-center gap-3 rounded-card border border-coin/40 bg-coin-soft px-4 py-2.5">
          <Trophy className="size-5 shrink-0 text-coin" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-fg">{vote.label}: jetzt abstimmen</span>
            <span className="block text-xs text-muted">Abstimmung läuft bis {formatBerlinDate(vote.endsAt)}</span>
          </span>
          <span className="text-sm font-semibold text-coin">Abstimmen →</span>
        </Link>
      )}
      <BoardClient me={{ id: me.id, name: me.username ?? me.name ?? "du", image: me.image ?? null }} coachCard={<CoachRatingSection />} />
    </div>
  );
}
