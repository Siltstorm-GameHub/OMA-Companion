import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { ChevronRight, GraduationCap, Plus } from "@/components/icons";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import OfficeTips from "./OfficeTips";
import OfficeTools from "./OfficeTools";
import MyPosts from "./MyPosts";

export const metadata = { title: "Büro · Community-Board | OMA" };

/**
 * Büro: Vorschläge, was man fürs Community-Board machen könnte, alle Werkzeuge als Kacheln und die eigenen Beiträge.
 * Geschrieben wird im Verfassen-Feld des Feeds (compose.ts). Trainings und Hilfe liegen unter ./helfen
 * ("?job=coach" aus alten Links leitet dorthin). "?entwurf=<id>" öffnet einen eigenen Beitrag zum Bearbeiten.
 */
export default async function BueroPage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { job } = await searchParams;
  if (job === "coach") redirect("/community-board/buero/helfen");
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/community-board/buero");

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-4xl mx-auto w-full min-w-0 space-y-7 animate-fade-in">
      <div className="space-y-5">
        <BoardSectionNav active="buero" />
        <PageHeader title="Büro" description="Ideen und Werkzeuge für deine Beiträge im Community-Board."
          actions={<Link href="/community-board?neu=beitrag" className={buttonClasses("primary", "md")}><Plus className="size-4" /> Neuer Beitrag</Link>} />
      </div>
      <OfficeTips />
      <OfficeTools />
      <Suspense><MyPosts /></Suspense>
      <Link href="/community-board/buero/helfen"
        className="flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong hover:bg-surface-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><GraduationCap className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-fg">Anderen helfen</span>
          <span className="block text-xs text-muted">Trainings anbieten, Anfragen beantworten und neue Spieler begleiten</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
      </Link>
    </div>
  );
}
