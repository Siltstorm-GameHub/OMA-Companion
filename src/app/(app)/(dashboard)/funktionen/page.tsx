import { notFound } from "next/navigation";
import { Sparkles } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { feedbackCounts, syncChangelogFixes } from "@/lib/funktionen/feedback";
import { listWorkInProgress } from "@/lib/funktionen/work";
import FunktionenClient from "./FunktionenClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Funktionen | OMA" };

/**
 * Funktionen (ersetzt die Roadmap): alle Funktionen der App aus lib/funktionen/catalog.ts, das
 * Änderungsprotokoll (lib/funktionen/changelog.ts, von Claude Code gepflegt), "Jetzt in Arbeit" (Team)
 * und je Funktion Feedback (Probleme, Wünsche, Fragen, Lob — lib/funktionen/feedback.ts).
 */
export default async function FunktionenPage() {
  const user = await getSessionUser();
  if (!user) notFound();
  await syncChangelogFixes().catch((err) => console.error("[funktionen] Abgleich fehlgeschlagen", err));
  const [counts, work] = await Promise.all([feedbackCounts(), listWorkInProgress(user.id)]);

  return (
    <div className="px-4 pb-8 pt-0 sm:p-6 max-w-6xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="roadmap" />
      <PageHeader
        title={<span className="flex items-center gap-2"><Sparkles className="size-6 text-primary" /> Funktionen</span>}
        description="Alles, was die App kann, was sich zuletzt getan hat — und dein Feedback dazu."
      />
      <FunktionenClient counts={counts} work={work} isTeam={hasMinRole(user.role, "moderator")} />
    </div>
  );
}
