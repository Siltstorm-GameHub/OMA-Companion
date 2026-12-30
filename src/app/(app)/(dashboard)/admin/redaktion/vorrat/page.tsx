import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import StockBoard, { type StockRow } from "@/components/content/StockBoard";
import { stockHash } from "@/lib/content/autopilot";
import { loadStock } from "@/lib/content/autopilot-run";
import { withKeys } from "@/lib/content/series";
import { getContentSettings } from "@/lib/content/service";

/** Textvorrat: Themen freigeben, streichen und umschreiben. Daraus postet der Autopilot. */
export default async function VorratPage() {
  await requireRole("admin");
  const [stock, settings] = await Promise.all([loadStock(), getContentSettings()]);
  const rows: StockRow[] = stock.entries.map(({ item: i, state, edited }) => ({
    key: i.key, hash: stockHash(i), series: i.series, title: i.title, caption: i.caption, hashtags: i.hashtags, slides: withKeys(i.slides), state, edited, planned: stock.used.has(i.key), occasion: i.occasion?.name ?? null,
  }));
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/admin/redaktion/autopilot" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Autopilot</Link>
        <PageHeader title="Textvorrat" description="Streiche oder ändere, was nicht zu euch passt, und gib den Rest gesammelt frei. Nur Freigegebenes wird gepostet." />
      </div>
      <StockBoard rows={rows} settings={settings} />
    </div>
  );
}
