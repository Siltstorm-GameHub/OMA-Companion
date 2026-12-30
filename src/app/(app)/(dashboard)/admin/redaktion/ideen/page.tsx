import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import IdeaBoard from "@/components/content/IdeaBoard";
import { getContentSettings, getSeriesLooks } from "@/lib/content/service";
import { getSuggestions } from "@/lib/content/suggestions";
import { formatBerlinDate } from "@/lib/time";

/** Neuer Beitrag: fertige Vorschläge aus Community, Spieleshops, Anlässen und Themensammlung oder eine leere Serie. */
export default async function IdeenPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  await requireRole("admin");
  const { tag } = await searchParams;
  const day = tag && /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(tag) ? tag : null;
  const [{ list, failed }, settings, looks] = await Promise.all([getSuggestions(), getContentSettings(), getSeriesLooks()]);
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/admin/redaktion" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Redaktionsplan</Link>
        <PageHeader title={day ? `Beitrag für ${formatBerlinDate(new Date(`${day}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" })}` : "Ideen"}
          description="„Übernehmen“ legt einen Beitrag an, den du frei anpassen kannst. „Vorlage ändern“ ändert Text und Design dauerhaft und gibt die Idee auch für den Autopiloten frei. Oder starte eine Serie mit eigenem Inhalt." />
      </div>
      {failed.length > 0 && <p className="rounded-card border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-fg">Gerade nicht erreichbar: {failed.join(", ")}. Die übrigen Vorschläge sind vollständig.</p>}
      <IdeaBoard suggestions={list} settings={settings} day={day} looks={looks} />
    </div>
  );
}
