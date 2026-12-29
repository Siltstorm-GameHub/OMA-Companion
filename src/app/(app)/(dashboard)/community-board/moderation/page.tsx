import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import ModerationClient from "./ModerationClient";
import AuditClient from "./AuditClient";

export const metadata = { title: "Moderation · Community-Board | OMA" };
export const dynamic = "force-dynamic";

/**
 * Moderation des Community-Boards (nur Team): alle Inhalte durchsuchen, aus- und einblenden oder entfernen,
 * dazu das Protokoll der Team-Aktionen. Einzelne Beiträge moderiert das Team direkt an der Karte ("⋯").
 */
export default async function BoardModerationPage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  await requireRole("moderator");
  const log = (await searchParams).ansicht === "protokoll";
  const tabs = [
    { label: "Inhalte", href: "/community-board/moderation", on: !log },
    { label: "Protokoll", href: "/community-board/moderation?ansicht=protokoll", on: log },
  ];

  return (
    <div className="px-4 pb-5 pt-0 sm:p-6 max-w-4xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <BoardSectionNav active="feed" />
      <PageHeader title="Moderation"
        description={log
          ? "Was das Team im Community-Board geändert hat, neueste zuerst."
          : "Beiträge ausblenden und wieder einblenden, Kommentare und anderes entfernen. Einzelne Beiträge moderierst du auch direkt im Feed über „⋯“."} />
      <nav aria-label="Ansicht" className="flex gap-1.5">
        {tabs.map(t => (
          <Link key={t.label} href={t.href} aria-current={t.on ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
              t.on ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
            }`}>{t.label}</Link>
        ))}
      </nav>
      {log ? <AuditClient /> : <ModerationClient />}
    </div>
  );
}
