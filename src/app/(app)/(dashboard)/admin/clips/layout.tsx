import { PageHeader } from "@/components/ui/PageHeader";
import { prisma } from "@/lib/prisma";
import ClipTabs from "./ClipTabs";

/** Admin → Clips & Partner: Freigaben aus der App, Abstimmungen, Overlay-Clips und Twitch-Partner als Reiter. */
export default async function AdminClipsLayout({ children }: { children: React.ReactNode }) {
  const pending = await prisma.studioClip.count({ where: { status: "pending" } });
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title="Clips & Partner" />
      <ClipTabs pending={pending} />
      {children}
    </div>
  );
}
