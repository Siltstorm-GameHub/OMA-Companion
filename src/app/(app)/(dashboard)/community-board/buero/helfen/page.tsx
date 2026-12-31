import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChevronLeft } from "@/components/icons";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import HelpPanel from "./HelpPanel";

export const metadata = { title: "Anderen helfen · Büro | OMA" };

/** "Anderen helfen": Trainings, Hilfe-Anfragen, Mentees und Anleitungen (bis 2026-12 der Reiter "Coaching" im Büro). */
export default async function HelfenPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/community-board/buero/helfen");
  const user = await prisma.user.findUnique({ where: { id: me.id }, select: { coachAvailableUntil: true, coachSpecialties: true } });
  const until = user?.coachAvailableUntil && user.coachAvailableUntil > new Date() ? user.coachAvailableUntil.toISOString() : null;

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-4xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="buero" />
      <Link href="/community-board/buero" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted transition-colors hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> Büro
      </Link>
      <PageHeader title="Anderen helfen" description="Zeig neuen und unerfahrenen Spielern, wie es geht. Mitmachen kann jeder." />
      <HelpPanel availableUntil={until} specialties={user?.coachSpecialties ?? []} />
    </div>
  );
}
