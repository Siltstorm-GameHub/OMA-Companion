import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { ArrowLeft } from "@/components/icons";
import PostEditor from "@/components/content/PostEditor";
import { contentMembers, getContentSettings, nextEpisode, postSlides } from "@/lib/content/service";
import { channelsOf } from "@/lib/content/plan";
import { igAccount } from "@/lib/content/instagram-account";
import { withKeys } from "@/lib/content/series";
import { isSeriesId, seriesById } from "@/lib/content/types";
import { toDatetimeLocalBerlin } from "@/lib/time";

export default async function BeitragPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const post = await prisma.contentPost.findUnique({ where: { id: (await params).id } });
  if (!post || !isSeriesId(post.series)) notFound();
  const [settings, members, admins, upcoming, instagram] = await Promise.all([
    getContentSettings(), contentMembers(),
    prisma.user.findMany({ where: { role: "admin", deletedAt: null }, select: { id: true, name: true, username: true }, orderBy: { name: "asc" } }),
    nextEpisode(post.series), igAccount(),
  ]);
  // Unlesbare Folien (sollte nicht vorkommen): mit der Startfassung weitermachen, statt die Seite abzubrechen
  const stored = postSlides(post);
  const slides = stored.length ? stored : withKeys(seriesById(post.series)!.start);
  return (
    <div className="space-y-5">
      <Link href="/admin/redaktion" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Redaktionsplan</Link>
      <PostEditor
        // Nach dem Speichern bleibt der Editor stehen, bei einem anderen Beitrag fängt er neu an
        key={post.id}
        post={{
          id: post.id, series: post.series, episode: post.episode, title: post.title, slides, caption: post.caption, hashtags: post.hashtags, peopleIds: post.peopleIds,
          scheduledAt: post.scheduledAt ? toDatetimeLocalBerlin(post.scheduledAt) : "", assigneeId: post.assigneeId ?? post.createdById,
          approved: !!post.approvedAt, published: !!post.publishedAt, updatedAt: post.updatedAt.toISOString(), auto: post.auto && !!post.approvedAt && !post.publishedAt, instagram: post.instagram, channels: channelsOf(post),
        }}
        instagramOn={!!instagram?.valid} nextEpisode={upcoming} settings={settings} members={members.options} names={members.names}
        admins={admins.map(a => ({ id: a.id, name: a.name ?? a.username ?? "Admin" }))}
      />
    </div>
  );
}
