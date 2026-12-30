import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import AutopilotForm from "@/components/content/AutopilotForm";
import InstagramCard from "@/components/content/InstagramCard";
import StockBoard, { type StockRow } from "@/components/content/StockBoard";
import { STOCK, stockHash, stockLeft } from "@/lib/content/autopilot";
import { getAutopilot, loadStock } from "@/lib/content/autopilot-run";
import { igAccount, igApp, igRedirectUri } from "@/lib/content/instagram-account";
import { withKeys } from "@/lib/content/series";
import { getContentSettings } from "@/lib/content/service";
import { formatBerlinDate } from "@/lib/time";

/** Autopilot: feste Posting-Tage, Instagram-Konto und der Textvorrat, aus dem die App selbst postet. */
export default async function AutopilotPage({ searchParams }: { searchParams: Promise<{ instagram?: string }> }) {
  await requireRole("admin");
  const [{ instagram }, auto, stock, settings, account] = await Promise.all([searchParams, getAutopilot(), loadStock(), getContentSettings(), igAccount()]);
  const left = stockLeft(stock.approved, stock.used), weeks = Math.floor(left / auto.days.length);
  const rows: StockRow[] = STOCK.map(i => ({
    key: i.key, hash: stockHash(i), series: i.series, title: i.title, caption: i.caption, slides: withKeys(i.slides), state: stock.states.get(i.key)!, planned: stock.used.has(i.key), occasion: i.occasion?.name ?? null,
  }));
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/admin/redaktion" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Redaktionsplan</Link>
        <PageHeader title="Autopilot" description={`Postet regelmäßig aus eurem Textvorrat, auch wenn gerade nichts los ist. Eigene Beiträge gehen vor.${left ? ` Freigegeben und noch nicht verplant: ${left} Themen, das reicht ${weeks < 1 ? "keine Woche" : weeks === 1 ? "etwa eine Woche" : `etwa ${weeks} Wochen`}.` : ""}`} />
      </div>
      <AutopilotForm initial={{ on: auto.on, days: auto.days, time: auto.time, games: auto.games }} approved={left} />
      <InstagramCard ready={!!igApp()} redirectUri={igRedirectUri()} result={instagram} account={account ? { username: account.username, valid: account.valid, until: formatBerlinDate(account.expiresAt, { day: "numeric", month: "long", year: "numeric" }) } : null} />
      <StockBoard rows={rows} settings={settings} />
    </div>
  );
}
