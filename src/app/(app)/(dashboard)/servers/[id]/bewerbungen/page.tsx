import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRight } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import ApplicationsManager from "./ApplicationsManager";

export const metadata = { title: "Bewerbungen · Gameserver | OMA" };

/** Bewerbungen für einen Gameserver (nur Serverwarte und Admins): annehmen, ablehnen, Zugang entziehen. */
export default async function ServerApplicationsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRight("servers");
  const { id: serverId } = await params;

  const server = await prisma.gameServer.findUnique({ where: { id: serverId } });
  if (!server) notFound();

  const applications = await prisma.serverApplication.findMany({
    where: { serverId },
    orderBy: { appliedAt: "desc" },
    include: { user: { select: { id: true, name: true, username: true, image: true } } },
  });

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-5 px-5 py-5 animate-fade-in sm:p-6">
      <Link href="/servers" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Gameserver</Link>
      <PageHeader title={`Bewerbungen für ${server.name}`} description={server.openAccess ? `${server.game} · Ohne Bewerbung für alle offen` : `${server.game} · Höchstens ${server.maxSlots} Plätze`} />
      <ApplicationsManager
        initialApplications={applications.map((a) => ({
          ...a,
          appliedAt: a.appliedAt.toISOString(),
          lastConnectedAt: a.lastConnectedAt ? a.lastConnectedAt.toISOString() : null,
        }))}
      />
    </div>
  );
}
