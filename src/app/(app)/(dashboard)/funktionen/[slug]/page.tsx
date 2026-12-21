import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Lightbulb } from "@/components/icons";
import { buttonClasses, Card } from "@/components/ui";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import FeedbackPanel from "@/components/funktionen/FeedbackPanel";
import WorkInProgress from "@/components/funktionen/WorkInProgress";
import { FeatureIcon, NewBadge } from "@/components/funktionen/ui";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { FEATURES, featureBySlug, isFeatureNew, NEW_FEATURE_SLUG } from "@/lib/funktionen/catalog";
import { changelogFor } from "@/lib/funktionen/changelog";
import { listFeedback, syncChangelogFixes } from "@/lib/funktionen/feedback";
import { isFeedbackKind } from "@/lib/funktionen/feedback-shared";
import { listWorkInProgress } from "@/lib/funktionen/work";
import { ChangeRow } from "../FunktionenClient";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ feedback?: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const f = featureBySlug(slug);
  return { title: `${slug === NEW_FEATURE_SLUG ? "Neue Funktion" : f?.title ?? "Funktion"} · Funktionen | OMA` };
}

/** Eine Funktion: Vorstellung, "So geht's", was sich getan hat, Jetzt in Arbeit, Feedback. "neue-funktion" = Wünsche ohne Funktion. */
export default async function FunktionPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { feedback: startKind } = await searchParams;
  const user = await getSessionUser();
  if (!user) notFound();
  const isNewWish = slug === NEW_FEATURE_SLUG;
  const f = featureBySlug(slug);
  if (!f && !isNewWish) notFound();

  await syncChangelogFixes().catch(() => {});
  const isTeam = hasMinRole(user.role, "moderator");
  const [feedback, work] = await Promise.all([
    listFeedback(slug, user),
    isNewWish ? Promise.resolve([]) : listWorkInProgress(user.id, slug),
  ]);
  const changes = isNewWish ? [] : changelogFor(slug);
  const related = f ? FEATURES.filter((x) => x.area === f.area && x.slug !== f.slug).slice(0, 4) : [];

  return (
    <div className="px-4 pb-8 pt-0 sm:p-6 max-w-4xl mx-auto w-full min-w-0 space-y-6 animate-fade-in">
      <Link href="/funktionen" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Alle Funktionen
      </Link>

      {f ? (
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${f.kind === "guide" ? "bg-coin-soft text-coin" : "bg-primary-soft text-primary-fg"}`}>
            <FeatureIcon name={f.icon} className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">{f.title}</h1>
              {isFeatureNew(f) && <NewBadge />}
            </div>
            <p className="mt-1 text-muted">{f.summary}</p>
          </div>
          {f.href && (
            <Link href={f.href} className={buttonClasses("primary", "md", "shrink-0")}>
              {f.kind === "guide" ? "Ansehen" : "Öffnen"} <ArrowRight className="size-4" />
            </Link>
          )}
        </header>
      ) : (
        <header className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-coin-soft text-coin"><Lightbulb className="size-7" /></span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Neue Funktion wünschen</h1>
            <p className="mt-1 text-muted">Dir fehlt etwas in der App? Beschreib es hier. Andere können „Will ich auch“ sagen — das Team sieht so, was der Community am wichtigsten ist.</p>
          </div>
        </header>
      )}

      {f && (
        <Card className="space-y-4">
          <MarkdownLite text={f.body} className="text-sm leading-relaxed text-fg" />
          {f.steps && f.steps.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-bold text-fg">So geht&apos;s</h2>
              <ol className="space-y-1.5">
                {f.steps.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-muted">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-bold text-primary-fg">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      )}

      {f && <WorkInProgress items={work} isTeam={isTeam} feature={slug} />}

      {changes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-fg">Was sich getan hat</h2>
          <Card padded={false}>
            <ul className="divide-y divide-line">
              {changes.map((e, i) => (
                <li key={`${e.date}-${i}`}><ChangeRow date={e.date} kind={e.kind} text={e.text} details={e.details} feature={null} /></li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <FeedbackPanel feature={slug} initial={feedback} isTeam={isTeam} isAdmin={hasMinRole(user.role, "admin")}
        startKind={isFeedbackKind(startKind) ? startKind : undefined} />

      {related.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-muted">Auch interessant</h2>
          <div className="flex flex-wrap gap-2">
            {related.map((r) => (
              <Link key={r.slug} href={`/funktionen/${r.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg">
                <FeatureIcon name={r.icon} className="size-4" /> {r.title}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
