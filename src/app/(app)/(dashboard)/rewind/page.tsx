/* eslint-disable @next/next/no-img-element -- Spiel-Cover von außen */
import Link from "next/link";
import { getSessionUser } from "@/lib/roles";
import { buildIssue, listIssues, latestIssue } from "@/lib/news/service";
import { isWeekStoryDay, loadWeekData } from "@/lib/news/weekly-data";
import { hasWeekActivity } from "@/lib/news/weekly-slides";
import { NEWS_WATCH_COINS, newsLabel, newsSlug } from "@/lib/news/types";
import OmaWordmark, { OMA_PRODUCTS } from "@/components/OmaWordmark";
import ShareCardButton from "@/components/share/ShareCardButton";
import { Play, Sparkles } from "@/components/icons";

export const metadata = {
  title: "OMA Rewind",
  description: "Der Monat der Old Masters Ally: Sieger, Pokale, Clips, Neues in der App und aus der Gaming-Welt.",
};

/**
 * OMA Rewind: neueste Monatsausgabe groß, darunter das Archiv. Öffentlich (auch für Gäste).
 * "Dein Replay" (persönliche Woche) nur für eingeloggte Mitglieder, montags bis mittwochs.
 */
export default async function RewindPage() {
  const me = await getSessionUser();
  const now = new Date();
  const [issues, all, latest, week] = await Promise.all([
    listIssues(),
    listIssues({ includeHidden: true }),
    latestIssue(),
    me && isWeekStoryDay(now) ? loadWeekData(me.id, now).catch(() => null) : null,
  ]);
  const latestData = latest ? await buildIssue(latest, me?.id ?? null) : null;
  const cover = latestData?.slides[0];
  // Nummern zählen auch zurückgezogene Ausgaben mit (wie in der Ausgabe selbst)
  const numberOf = new Map([...all].reverse().map((i, k) => [i.id, k + 1]));
  const older = issues.filter(i => !latest || i.id !== latest.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 animate-fade-in sm:p-6">
      <header className="space-y-1">
        <h1><OmaWordmark product="rewind" size="lg" /></h1>
        <p className="text-sm text-muted">{OMA_PRODUCTS.rewind.tagline}: Sieger, Pokale, Clips, Neues in der App und aus der Gaming-Welt.</p>
      </header>

      {week && hasWeekActivity(week) && (
        <Link href="/replay" className="flex items-center gap-3 rounded-card border border-orange-400/30 bg-orange-400/10 p-4 card-hover">
          <span className="grid size-10 place-items-center rounded-full bg-orange-400 text-[#1a0f05]"><Play className="size-4" /></span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-fg">Dein Replay · KW {week.week}</p>
            <p className="text-xs text-muted">{week.label} – deine Woche als Story</p>
          </div>
        </Link>
      )}

      {latestData && latest && cover ? (
        <section aria-label={`Neueste Ausgabe: Rewind #${latestData.number}, ${latestData.label}`} className="relative overflow-hidden rounded-card border border-line bg-surface">
          {cover.image && <img src={cover.image} alt="" className="absolute inset-0 size-full object-cover opacity-25" />}
          <div className="absolute inset-0 bg-gradient-to-r from-[#06080f] via-[#06080f]/85 to-transparent" />
          <div className="relative p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-orange-300">Rewind #{latestData.number} · {latestData.label}</p>
            <h2 className="mt-2 text-3xl font-extrabold leading-tight text-white sm:text-4xl">{cover.title}</h2>
            {cover.text && <p className="mt-2 max-w-xl text-sm text-white/75">{cover.text}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/rewind/${latestData.slug}/story`} className="inline-flex items-center gap-2 rounded-control bg-primary px-4 py-2.5 text-sm font-bold text-primary-ink hover:bg-primary-hover">
                <Play className="size-4" /> Story ansehen
              </Link>
              <Link href={`/rewind/${latestData.slug}`} className="rounded-control border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                Als Artikel lesen
              </Link>
              <ShareCardButton kind="rewind" id={latestData.slug} label="Teilen" text={`OMA Rewind #${latestData.number} – ${latestData.label}`} />
            </div>
            {me && <p className="mt-3 flex items-center gap-1.5 text-xs text-white/60"><Sparkles className="size-3.5" /> Bis zum Ende ansehen: +{NEWS_WATCH_COINS} Münzen</p>}
          </div>
        </section>
      ) : (
        <div className="rounded-card border border-line bg-surface p-8 text-center text-sm text-muted">
          Das erste OMA Rewind erscheint am 1. des nächsten Monats um 18 Uhr.
        </div>
      )}

      {older.length > 0 && (
        <section aria-label="Frühere Ausgaben" className="space-y-2">
          <h2 className="text-sm font-semibold text-muted">Frühere Ausgaben</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {older.map(i => (
              <li key={i.id}>
                <Link href={`/rewind/${newsSlug(i.year, i.month)}`} className="flex items-center justify-between rounded-control border border-line bg-surface px-4 py-3 card-hover">
                  <span className="font-semibold text-fg"><span className="text-orange-300">#{numberOf.get(i.id)}</span> · {newsLabel(i.year, i.month)}</span>
                  <span className="text-xs text-muted">Lesen →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
