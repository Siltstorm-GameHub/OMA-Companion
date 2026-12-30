import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import type { HubDownloadDTO } from "@/lib/hub-downloads";
import DownloadsManager from "./DownloadsManager";

export const metadata: Metadata = { title: "Downloads verwalten | OMA Hub" };

/** OMA Hub → Downloads → Verwalten (nur Mods/Admins): hochladen, sortieren, verstecken, löschen. */
export default async function DownloadsVerwaltenPage() {
  await requireRole("moderator");
  const items = await prisma.hubDownload.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
  });
  const initial: HubDownloadDTO[] = items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }));

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/hub/downloads" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Downloads</Link>
      <PageHeader title="Downloads verwalten" description="Hintergrundbilder, Setup-Dateien und mehr hochladen, sortieren und verstecken." />
      <DownloadsManager initial={initial} />
    </div>
  );
}
