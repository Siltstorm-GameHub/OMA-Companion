import { PageHeader } from "@/components/ui/PageHeader";
import { prisma } from "@/lib/prisma";
import PageTabs from "@/components/admin/PageTabs";

/** Admin → Clips & Partner: Freigaben aus der App, Abstimmungen, Overlay-Clips und Twitch-Partner als Reiter. */
export default async function AdminClipsLayout({ children }: { children: React.ReactNode }) {
  const pending = await prisma.studioClip.count({ where: { status: "pending" } });
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title="Clips & Partner" />
      <PageTabs label="Clips & Partner" tabs={[
        { href: "/admin/clips", label: "App-Clips", count: pending },
        { href: "/admin/clips/abstimmungen", label: "Abstimmungen" },
        { href: "/admin/clips/overlay", label: "Overlay-Clips" },
        { href: "/admin/clips/partner", label: "Partner" },
      ]} />
      {children}
    </div>
  );
}
