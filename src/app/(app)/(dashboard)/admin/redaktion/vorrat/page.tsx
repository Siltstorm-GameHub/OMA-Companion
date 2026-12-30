import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import StockBoard from "@/components/content/StockBoard";
import { stockRow } from "@/lib/content/autopilot";
import { loadStock } from "@/lib/content/autopilot-run";
import { getContentSettings } from "@/lib/content/service";

/** Textvorrat: Themen freigeben, streichen und umschreiben. Daraus postet der Autopilot. */
export default async function VorratPage() {
  await requireRole("admin");
  const [stock, settings] = await Promise.all([loadStock(), getContentSettings()]);
  const rows = stock.entries.map(e => stockRow(e, stock.used.has(e.item.key)));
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
