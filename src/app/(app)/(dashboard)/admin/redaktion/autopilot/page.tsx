import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { ArrowLeft, ChevronRight } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import AutopilotForm from "@/components/content/AutopilotForm";
import InstagramCard from "@/components/content/InstagramCard";
import PauseCard from "@/components/content/PauseCard";
import { pauseEnd, stockLeft } from "@/lib/content/autopilot";
import { getAutopilot, loadStock } from "@/lib/content/autopilot-run";
import { igAccount, igApp, igRedirectUri } from "@/lib/content/instagram-account";
import { getContentSettings } from "@/lib/content/service";
import { formatBerlinDate, toDatetimeLocalBerlin } from "@/lib/time";

const LONG = { day: "numeric", month: "long", year: "numeric" } as const;

/** Autopilot: feste Posting-Tage, Pause und Instagram-Konto. Die Texte liegen auf der Seite „Textvorrat“. */
export default async function AutopilotPage({ searchParams }: { searchParams: Promise<{ instagram?: string }> }) {
  await requireRole("admin");
  const [{ instagram }, auto, stock, account, app, settings] = await Promise.all([searchParams, getAutopilot(), loadStock(), igAccount(), igApp(), getContentSettings()]);
  const now = new Date(), left = stockLeft(stock.approved, stock.used), weeks = Math.floor(left / auto.days.length);
  const fresh = stock.entries.filter(e => e.state === "neu").length, pause = pauseEnd(auto, now);
  // Mittags gerechnet, damit die Zeitumstellung keinen Tag verschiebt
  const inDays = (n: number) => { const d = new Date(`${toDatetimeLocalBerlin(now).slice(0, 10)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/admin/redaktion" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Redaktionsplan</Link>
        <PageHeader title="Autopilot" description="Postet regelmäßig aus eurem Textvorrat, auch wenn gerade nichts los ist. Eigene Beiträge gehen vor." />
      </div>
      {pause && <PauseCard until={formatBerlinDate(pause, LONG)} min={inDays(1)} suggested={inDays(7)} />}
      <AutopilotForm initial={{ on: auto.on, days: auto.days, time: auto.time, games: auto.games }} approved={left} />
      <Link href="/admin/redaktion/vorrat" className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface p-4 hover:border-primary/50">
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-fg">Textvorrat</span>
          <span className="block text-sm text-muted">{fresh > 0 && `${fresh === 1 ? "Ein Thema wartet" : `${fresh} Themen warten`} auf deine Freigabe. `}{left ? `Freigegeben und noch nicht verplant: ${left} Themen, das reicht ${weeks < 1 ? "keine Woche" : weeks === 1 ? "etwa eine Woche" : `etwa ${weeks} Wochen`}.` : "Zum Posten ist gerade kein Thema freigegeben."}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted" />
      </Link>
      {!pause && <PauseCard until={null} min={inDays(1)} suggested={inDays(7)} />}
      <InstagramCard appId={app?.id ?? null} settings={settings} redirectUri={igRedirectUri()} result={instagram} account={account ? { username: account.username, valid: account.valid, until: formatBerlinDate(account.expiresAt, LONG) } : null} />
    </div>
  );
}
