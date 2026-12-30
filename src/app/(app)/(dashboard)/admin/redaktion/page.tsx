import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { ChevronLeft, ChevronRight, Lightbulb } from "@/components/icons";
import PlanCalendar, { type PlanEntry } from "@/components/content/PlanCalendar";
import SettingsForm from "@/components/content/SettingsForm";
import { igFailed, openChannels, planNotes, postStatus, STATUS_LABELS, type PostStatus } from "@/lib/content/plan";
import { pauseEnd } from "@/lib/content/autopilot";
import { getAutopilot, loadStock } from "@/lib/content/autopilot-run";
import { getContentSettings, planPosts } from "@/lib/content/service";
import type { SeriesId } from "@/lib/content/series";
import { channelLabels, isSeriesId } from "@/lib/content/types";
import { formatBerlinDate, getBerlinDateParts, toDatetimeLocalBerlin } from "@/lib/time";

const DOT: Record<PostStatus, string> = { entwurf: "bg-amber-500", frei: "bg-sky-500", geplant: "bg-primary", gepostet: "bg-success" };
const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => { const p = getBerlinDateParts(d); return `${p.year}-${pad(p.month)}-${pad(p.day)}`; };
const monthKey = (y: number, m: number) => { const d = new Date(Date.UTC(y, m - 1, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };

/** Redaktionsplan: Monatskalender, Beiträge ohne Termin und Hinweise zu Lücken, Freigaben und Einwilligungen. */
export default async function RedaktionPage({ searchParams }: { searchParams: Promise<{ monat?: string }> }) {
  await requireRole("admin");
  const { monat } = await searchParams;
  const now = new Date();
  const today = getBerlinDateParts(now);
  const m = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(monat ?? "");
  const [year, month] = m ? [Number(m[1]), Number(m[2])] : [today.year, today.month];
  const [posts, settings, auto, stock] = await Promise.all([planPosts(), getContentSettings(), getAutopilot(), loadStock()]);
  const fresh = stock.entries.filter(e => e.state === "neu").length, pause = pauseEnd(auto, now);
  const notes = planNotes(posts, now, pause);

  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`);
  const monthName = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));

  const entries: PlanEntry[] = posts.filter(p => isSeriesId(p.series)).map(p => {
    const status = postStatus(p), at = p.publishedAt ?? p.scheduledAt, local = at ? toDatetimeLocalBerlin(at) : null, failed = igFailed(p), open = openChannels(p);
    return {
      id: p.id, series: p.series as SeriesId, title: p.title, first: p.first, count: p.count, day: local?.slice(0, 10) ?? null, time: local?.slice(11, 16) ?? null,
      dot: p.blocked.length || failed ? "bg-danger" : open.length ? "bg-amber-500" : DOT[status],
      status: p.blocked.length ? "Einwilligung fehlt" : failed ? "Instagram fehlgeschlagen" : open.length ? `Fehlt: ${channelLabels(open)}` : p.auto && status === "geplant" ? "Autopilot" : p.publishedAt && p.publishedAt > now ? "Vorgeplant" : STATUS_LABELS[status],
      movable: !p.publishedAt && p.igState !== "laeuft", auto: p.auto,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Redaktionsplan" description="Was wann auf Instagram, TikTok und YouTube erscheint. Was nicht automatisch rausgeht, bekommst du zum Termin als Erinnerung."
        actions={<Link href="/admin/redaktion/ideen" className={buttonClasses("primary", "lg")}><Lightbulb className="size-4" /> Neuer Beitrag</Link>} />

      <Link href={fresh && !pause ? "/admin/redaktion/vorrat" : "/admin/redaktion/autopilot"} className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface p-4 hover:border-primary/50">
        <span className={`size-2.5 shrink-0 rounded-full ${pause ? "bg-amber-500" : auto.on ? "bg-success" : "bg-surface-3"}`} aria-hidden />
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-bold text-fg">{pause ? `Pause bis ${formatBerlinDate(pause, { day: "numeric", month: "long" })}` : `Autopilot ist ${auto.on ? "an" : "aus"}`}</span>
          <span className="block text-muted">{pause ? "Bis dahin postet die App nichts von selbst." : fresh ? `${fresh === 1 ? "Ein Thema wartet" : `${fresh} Themen warten`} auf deine Freigabe.` : auto.on ? "Er füllt die nächsten zwei Wochen aus dem Textvorrat." : "Er kann regelmäßig fertige Beiträge für euch posten."}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted" />
      </Link>

      {notes.length > 0 && (
        <section aria-label="Hinweise" className="rounded-card border border-line bg-surface p-4">
          <ul className="space-y-2">
            {notes.map((n, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-fg">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.level === "wichtig" ? "bg-danger" : "bg-amber-500"}`} aria-hidden />
                <span>{n.level === "wichtig" && <span className="sr-only">Wichtig: </span>}{n.postId ? <Link href={`/admin/redaktion/${n.postId}`} className="hover:underline">{n.text}</Link> : n.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PlanCalendar entries={entries} cells={cells} lead={lead} today={dayKey(now)} time={auto.time} settings={settings} nav={
        <div className="flex items-center gap-2">
          <h2 id="monat" className="min-w-0 flex-1 text-lg font-bold text-fg">{monthName}</h2>
          <Link href={`?monat=${monthKey(year, month - 1)}`} aria-label="Voriger Monat" className={buttonClasses("secondary", "lg", "w-11 px-0")}><ChevronLeft className="size-4" /></Link>
          <Link href="/admin/redaktion" className={buttonClasses("secondary", "lg")}>Heute</Link>
          <Link href={`?monat=${monthKey(year, month + 1)}`} aria-label="Nächster Monat" className={buttonClasses("secondary", "lg", "w-11 px-0")}><ChevronRight className="size-4" /></Link>
        </div>
      } />

      <SettingsForm initial={settings} />
    </div>
  );
}
