import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import PostHandover from "@/components/content/PostHandover";
import { channelsOf, igFailed, postCaptions } from "@/lib/content/plan";
import { blockedPeople, getContentSettings, postSlides } from "@/lib/content/service";
import { cleanChannels, isSeriesId, seriesById } from "@/lib/content/types";
import { formatBerlinDateTime } from "@/lib/time";

/** Übergabe zum Posten, fürs Handy gebaut: Bilder teilen oder speichern, Text kopieren, abhaken. */
export default async function PostenPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const post = await prisma.contentPost.findUnique({ where: { id: (await params).id } });
  if (!post || !isSeriesId(post.series)) notFound();
  const now = new Date();
  const [settings, blockedMap, next] = await Promise.all([
    getContentSettings(), blockedPeople([post]),
    // Zum Durcharbeiten: der nächste freigegebene Beitrag nach diesem
    prisma.contentPost.findFirst({ where: { id: { not: post.id }, approvedAt: { not: null }, publishedAt: null, scheduledAt: { gt: post.scheduledAt ?? now } }, orderBy: { scheduledAt: "asc" }, select: { id: true, title: true, scheduledAt: true } }),
  ]);
  const ahead = !!post.publishedAt && post.publishedAt > now;
  const blocked = blockedMap.get(post.id)!;
  const def = seriesById(post.series)!;
  const channels = channelsOf(post);
  // Früher pauschal abgehakt: gilt für alle Kanäle
  const done = post.publishedAt && !post.doneOn.length ? channels : cleanChannels(post.doneOn);
  // Automatisch auf Instagram geht 4:5; ist das erledigt, fehlen nur noch die Hochkant-Kanäle
  const format = done.includes("instagram") && done.length < channels.length ? "portrait" : post.instagram ? "post" : def.format;
  const when = post.publishedAt ? `${ahead ? "Vorgeplant für" : "Gepostet am"} ${formatBerlinDateTime(post.publishedAt, { dateStyle: "medium", timeStyle: "short" })}`
    : post.scheduledAt ? `Geplant für ${formatBerlinDateTime(post.scheduledAt, { dateStyle: "medium", timeStyle: "short" })}` : "Ohne Termin";
  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link href={`/admin/redaktion/${post.id}`} className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Beitrag bearbeiten</Link>
        <PageHeader title={post.title} description={`${def.name} · ${when}`} />
      </div>
      {blocked.length > 0 ? (
        <div className="space-y-2 rounded-card border border-danger/40 bg-danger-soft p-4 text-sm text-fg">
          <p className="font-bold">Bitte nicht posten</p>
          <p>Es fehlt die Einwilligung von {blocked.join(", ")}.{post.publishedAt ? " Der Beitrag ist schon draußen: Lösche ihn auf euren Kanälen." : " Nimm die Person aus dem Beitrag oder frag sie."}</p>
        </div>
      ) : !post.approvedAt && !post.publishedAt ? (
        <div className="space-y-3 rounded-card border border-line bg-surface p-4">
          <p className="text-sm text-fg">Dieser Beitrag ist noch nicht freigegeben. Danach findest du hier Bilder und Text.</p>
          <Link href={`/admin/redaktion/${post.id}`} className={buttonClasses("primary", "lg")}>Ansehen und freigeben</Link>
        </div>
      ) : (
        <PostHandover id={post.id} slideCount={postSlides(post).length} defaultFormat={format} version={post.updatedAt.getTime()} poll={post.series === "entscheide"}
          captions={postCaptions(post, settings.link)} channels={channels} done={done} ahead={ahead} upcoming={!!post.scheduledAt && post.scheduledAt > now} publishedUrl={post.publishedUrl ?? ""}
          instagram={post.igState === "fertig" || post.igState === "laeuft" || igFailed(post) ? { state: post.igState as "fertig" | "laeuft" | "fehler", error: post.igError } : null} />
      )}
      {next && <Link href={`/admin/redaktion/${next.id}/posten`} className={buttonClasses("secondary", "lg")}>Nächster Beitrag: {next.title} ({formatBerlinDateTime(next.scheduledAt!, { weekday: "short", day: "numeric", month: "numeric" })})</Link>}
    </div>
  );
}
