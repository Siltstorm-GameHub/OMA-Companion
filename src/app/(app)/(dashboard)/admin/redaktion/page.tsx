import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { ChevronLeft, ChevronRight, Lightbulb, Plus } from "@/components/icons";
import SettingsForm from "@/components/content/SettingsForm";
import { planNotes, postStatus, STATUS_LABELS, type PostStatus } from "@/lib/content/plan";
import { getAutopilot, loadStock } from "@/lib/content/autopilot-run";
import { getContentSettings, planPosts } from "@/lib/content/service";
import { seriesById } from "@/lib/content/types";
import { formatBerlinDate, formatBerlinTime, getBerlinDateParts } from "@/lib/time";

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
  const fresh = [...stock.states.values()].filter(x => x === "neu").length;
  const notes = planNotes(posts, now);

  const byDay = new Map<string, typeof posts>();
  for (const p of posts) {
    const at = p.publishedAt ?? p.scheduledAt;
    if (at) byDay.set(dayKey(at), [...(byDay.get(dayKey(at)) ?? []), p]);
  }
  for (const list of byDay.values()) list.sort((a, b) => +(a.publishedAt ?? a.scheduledAt!) - +(b.publishedAt ?? b.scheduledAt!));
  const loose = posts.filter(p => !p.scheduledAt && !p.publishedAt);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`);
  const todayKey = dayKey(now);
  const monthName = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));

  const entry = (p: (typeof posts)[number], withTime: boolean) => {
    const status = postStatus(p), at = p.publishedAt ?? p.scheduledAt;
    return (
      <Link key={p.id} href={`/admin/redaktion/${p.id}`} className="flex min-h-11 items-start gap-2 rounded-control bg-surface-2 px-2 py-1.5 hover:bg-surface-3">
        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${p.blocked.length || p.igState === "fehler" ? "bg-danger" : DOT[status]}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-xs font-semibold text-fg">{p.title}</span>
          <span className="block text-xs text-muted">{withTime && at ? `${formatBerlinTime(at, { hour: "2-digit", minute: "2-digit" })} · ` : `${seriesById(p.series)?.name ?? p.series} · `}{p.blocked.length ? "Einwilligung fehlt" : p.igState === "fehler" ? "Instagram fehlgeschlagen" : p.auto && status === "geplant" ? "Autopilot" : STATUS_LABELS[status]}</span>
        </span>
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Redaktionsplan" description="Was wann auf Instagram, TikTok und YouTube erscheint. Was nicht automatisch rausgeht, bekommst du zum Termin als Erinnerung."
        actions={<Link href="/admin/redaktion/ideen" className={buttonClasses("primary", "lg")}><Lightbulb className="size-4" /> Neuer Beitrag</Link>} />

      <Link href="/admin/redaktion/autopilot" className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface p-4 hover:border-primary/50">
        <span className={`size-2.5 shrink-0 rounded-full ${auto.on ? "bg-success" : "bg-surface-3"}`} aria-hidden />
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-bold text-fg">Autopilot ist {auto.on ? "an" : "aus"}</span>
          <span className="block text-muted">{fresh ? `${fresh === 1 ? "Ein neues Thema wartet" : `${fresh} neue Themen warten`} auf deine Freigabe.` : auto.on ? "Er füllt die nächsten zwei Wochen aus dem Textvorrat." : "Er kann regelmäßig fertige Beiträge für euch posten."}</span>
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

      {loose.length > 0 && (
        <section aria-labelledby="ohne-termin" className="space-y-2">
          <h2 id="ohne-termin" className="text-lg font-bold text-fg">Ohne Termin</h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{loose.map(p => entry(p, false))}</div>
        </section>
      )}

      <section aria-labelledby="monat" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 id="monat" className="min-w-0 flex-1 text-lg font-bold text-fg">{monthName}</h2>
          <Link href={`?monat=${monthKey(year, month - 1)}`} aria-label="Voriger Monat" className={buttonClasses("secondary", "lg", "w-11 px-0")}><ChevronLeft className="size-4" /></Link>
          <Link href="/admin/redaktion" className={buttonClasses("secondary", "lg")}>Heute</Link>
          <Link href={`?monat=${monthKey(year, month + 1)}`} aria-label="Nächster Monat" className={buttonClasses("secondary", "lg", "w-11 px-0")}><ChevronRight className="size-4" /></Link>
        </div>

        <div className="hidden overflow-hidden rounded-card border border-line bg-line lg:block">
          <div className="grid grid-cols-7 gap-px">
            {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => <div key={d} className="bg-surface px-2 py-1.5 text-xs font-semibold text-muted">{d}</div>)}
            {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} className="bg-surface-2" />)}
            {cells.map((key, i) => (
              <div key={key} className="group min-h-28 space-y-1 bg-surface p-1.5">
                <div className="flex items-center justify-between">
                  <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${key === todayKey ? "bg-primary text-primary-ink" : "text-muted"}`}>{i + 1}</span>
                  {key >= todayKey && <Link href={`/admin/redaktion/ideen?tag=${key}`} aria-label={`Beitrag für den ${i + 1}. ${monthName} anlegen`} className="grid size-7 place-items-center rounded-control text-subtle hover:bg-surface-2 hover:text-fg"><Plus className="size-4" /></Link>}
                </div>
                {(byDay.get(key) ?? []).map(p => entry(p, true))}
              </div>
            ))}
            {Array.from({ length: (7 - ((lead + days) % 7)) % 7 }, (_, i) => <div key={`r${i}`} className="bg-surface-2" />)}
          </div>
        </div>

        <ul className="space-y-3 lg:hidden">
          {cells.filter(k => byDay.has(k)).map(k => (
            <li key={k} className="space-y-1">
              <h3 className="text-sm font-semibold text-muted">{formatBerlinDate(new Date(`${k}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" })}</h3>
              {byDay.get(k)!.map(p => entry(p, true))}
            </li>
          ))}
          {!cells.some(k => byDay.has(k)) && <li className="text-sm text-muted">In diesem Monat ist noch nichts geplant.</li>}
        </ul>
      </section>

      <SettingsForm initial={settings} />
    </div>
  );
}
