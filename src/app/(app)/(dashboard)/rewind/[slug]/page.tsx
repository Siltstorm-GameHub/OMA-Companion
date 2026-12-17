import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { buildIssue, getIssue } from "@/lib/news/service";
import { rewindMetadata } from "@/lib/news/metadata";
import { NEWS_WATCH_COINS, parseNewsSlug } from "@/lib/news/types";
import OmaWordmark from "@/components/OmaWordmark";
import NewsArticle from "@/components/news/NewsArticle";
import NewsAdminPanel from "@/components/news/NewsAdminPanel";
import ShareCardButton from "@/components/share/ShareCardButton";
import { ArrowLeft, Play } from "@/components/icons";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return rewindMetadata((await params).slug);
}

/** OMA Rewind als Artikel (öffentlich). Admins sehen darunter Folien-Steuerung und Video-Export. */
export default async function RewindIssuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseNewsSlug(slug);
  if (!parsed) notFound();
  const me = await getSessionUser();
  const isAdmin = !!me && hasMinRole(me.role, "admin");
  const issue = await getIssue(parsed.year, parsed.month, { includeHidden: isAdmin });
  if (!issue) notFound();

  const [data, all] = await Promise.all([
    buildIssue(issue, me?.id ?? null),
    isAdmin ? buildIssue(issue, null, { audience: "public", withHidden: true }) : null,
  ]);
  const hasPersonal = data.slides.some(s => s.key === "personal");
  const shareText = `OMA Rewind #${data.number} – ${data.label}`;

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 animate-fade-in sm:p-6">
      <Link href="/rewind" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Alle Ausgaben</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <OmaWordmark product="rewind" size="sm" suffix={`#${data.number}`} />
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-fg">{data.label}</h1>
          {issue.hidden && <p className="mt-1 text-sm font-semibold text-red-400">Zurückgezogen – nur für Admins sichtbar</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/rewind/${slug}/story`} className="inline-flex items-center gap-2 rounded-control bg-primary px-4 py-2.5 text-sm font-bold text-primary-ink hover:bg-primary-hover">
            <Play className="size-4" /> Als Story ansehen{me ? ` · +${NEWS_WATCH_COINS} Münzen` : ""}
          </Link>
          {!issue.hidden && <ShareCardButton kind="rewind" id={slug} label="Teilen" text={shareText} />}
          {!issue.hidden && hasPersonal && <ShareCardButton kind="rewind" id={slug} params={{ s: "personal" }} label="Mein Monat teilen" text={`Mein ${data.label} bei OMA`} />}
        </div>
      </header>
      <NewsArticle slides={data.slides} />
      {isAdmin && all && (
        <NewsAdminPanel
          slug={slug}
          hidden={issue.hidden}
          hiddenSlides={issue.hiddenSlides}
          slides={all.slides.map(s => ({ key: s.key, kicker: s.kicker, title: s.title }))}
          publicSlides={data.slides.filter(s => !s.memberOnly).length}
        />
      )}
    </div>
  );
}
