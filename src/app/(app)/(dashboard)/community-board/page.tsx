import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import CoachRatingSection from "./CoachRatingSection";
import BoardClient from "./BoardClient";

export const metadata = { title: "Community-Board | OMA" };

/**
 * Community-Board: Feed der Community wie in Social Media — hier entsteht auch alles (Verfassen-Feld mit allen
 * Werkzeugen der Community-Jobs). Rechts das Büro in kurz, das volle Büro unter /community-board/buero.
 * Links: ?neu=beitrag|anleitung|vorschlag&event=<id> öffnet das Verfassen-Feld vorbefüllt (compose.ts);
 * ?neu=idee leitet zu den Wünschen auf /funktionen (Ideen sind seit 2026-12 nicht mehr im Board).
 */
export default async function CommunityBoardPage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/community-board");
  // Ideen für die App gibt es seit 2026-12 nur noch als Wunsch auf /funktionen
  if ((await searchParams).neu === "idee") redirect("/funktionen/neue-funktion?feedback=wish");

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-6xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="feed" />
      <PageHeader title="Community-Board" description="Teile Bilder, Clips, Berichte und Eventvorschläge — bewerte, was dir gefällt." />
      <BoardClient me={{ id: me.id, name: me.username ?? me.name ?? "du", image: me.image ?? null }} coachCard={<CoachRatingSection />} />
    </div>
  );
}
