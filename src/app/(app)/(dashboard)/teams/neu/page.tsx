import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { MAX_TEAMS_PER_USER } from "@/lib/teams-shared";
import TeamForm from "@/components/teams/TeamForm";

export default async function NewTeamPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login");
  const count = await prisma.squadMembership.count({ where: { userId: me.id } });

  return (
    <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-5">
      <Link href="/teams" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg transition-colors">
        <ChevronLeft className="w-4 h-4" /> Teams
      </Link>
      <PageHeader title="Team gründen" description="Du wirst Captain und kannst danach Mitspieler einladen." />
      {count >= MAX_TEAMS_PER_USER ? (
        <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Du bist schon in {MAX_TEAMS_PER_USER} Teams — mehr geht nicht. Verlasse erst ein Team, um ein neues zu gründen.
        </p>
      ) : (
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <TeamForm />
        </div>
      )}
    </div>
  );
}
