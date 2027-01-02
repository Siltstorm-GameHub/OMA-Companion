import { notFound } from "next/navigation";
import { after } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { buildIssue, getIssue, markIssueOpened } from "@/lib/news/service";
import { rewindMetadata } from "@/lib/news/metadata";
import { parseNewsSlug } from "@/lib/news/types";
import NewsStoryPlayer from "@/components/news/NewsStoryPlayer";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return rewindMetadata((await params).slug);
}

/** OMA Rewind als Story. Mitglieder: mit "Dein Monat" und Belohnung am Ende; Gäste: öffentliche Fassung. */
export default async function RewindStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseNewsSlug(slug);
  if (!parsed) notFound();
  const [me, issue] = await Promise.all([getSessionUser(), getIssue(parsed.year, parsed.month)]);
  if (!issue) notFound();
  const data = await buildIssue(issue, me?.id ?? null);
  if (me) after(() => markIssueOpened(issue.id, me.id).catch(() => null));

  return (
    <NewsStoryPlayer
      slides={data.slides}
      music
      title={`Rewind #${data.number} · ${data.label}`}
      backHref="/rewind"
      completeUrl={me ? `/api/news/${slug}/complete` : undefined}
      articleHref={`/rewind/${slug}`}
      share={{ kind: "rewind", id: slug, text: `OMA Rewind #${data.number} – ${data.label}`, videoName: `oma-rewind-${slug}` }}
    />
  );
}
