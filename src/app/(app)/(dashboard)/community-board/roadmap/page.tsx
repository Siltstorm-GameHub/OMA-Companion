import { notFound } from "next/navigation";
import { Rocket } from "@/components/icons";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { getRoadmap } from "@/lib/roadmap-service";
import { listRoadmapNews } from "@/lib/roadmap-news";
import { PageHeader } from "@/components/ui/PageHeader";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import RoadmapClient from "./RoadmapClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Roadmap · Community-Board | OMA" };

/**
 * Roadmap: was aus den Ideen der Community wird und woran das Team arbeitet (lib/roadmap-service.ts),
 * dazu "Neuigkeiten" — kleine Meldungen zu Bugfixes, Updates und Infos (lib/roadmap-news.ts).
 * Team (Mods/Admins) legt eigene Punkte an, postet Infos mit Screenshots und Neuigkeiten.
 * ?ansicht=neuigkeiten öffnet direkt die Neuigkeiten.
 */
export default async function RoadmapPage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  const user = await getSessionUser();
  if (!user) notFound();
  const [{ entries }, news, { ansicht }] = await Promise.all([getRoadmap(user.id), listRoadmapNews(), searchParams]);

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-6xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="roadmap" />
      <PageHeader title={<span className="flex items-center gap-2"><Rocket className="size-6 text-primary" /> Roadmap</span>}
        description="Ihr habt gewünscht — das wird daraus. Woran das Team gerade arbeitet und was sich zuletzt getan hat." />
      <RoadmapClient entries={entries} news={news} initialView={ansicht === "neuigkeiten" ? "news" : "board"}
        isTeam={hasMinRole(user.role, "moderator")} />
    </div>
  );
}
