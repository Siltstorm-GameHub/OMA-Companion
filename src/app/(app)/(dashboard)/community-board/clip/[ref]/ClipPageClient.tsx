"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Pencil, Trophy } from "@/components/icons";
import TwitchClipEmbed from "@/components/TwitchClipEmbed";
import { buttonClasses } from "@/components/ui/button-styles";
import { clipPostHref, type BoardClip } from "@/lib/clip-ref";
import { FeedCard, type FeedEntry } from "../../CommunityBoardClient";

export default function ClipPageClient({ clip, posts }: { clip: BoardClip; posts: FeedEntry[] }) {
  const router = useRouter();
  const { data: session } = useSession();
  const currentUserId = (session?.user as { id?: string } | undefined)?.id;
  const parent = typeof window === "undefined" ? "localhost" : window.location.hostname;

  return (
    <>
      <section aria-label="Clip" className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <TwitchClipEmbed clipUrl={clip.videoUrl} thumbnailUrl={clip.thumbnailUrl} title={clip.title} parent={parent}
          overlay={clip.award ? (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-coin px-2 py-1 text-xs font-bold text-canvas">
              <Trophy className="size-3" /> {clip.award}
            </span>
          ) : undefined} />
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold text-fg">{clip.title}</h1>
            <p className="text-sm text-muted">{clip.by ? `von ${clip.by}` : "Clip"}{clip.game ? ` · ${clip.game}` : ""}</p>
          </div>
          <Link href={clipPostHref(clip.ref)} className={buttonClasses("primary", "sm")}>
            <Pencil className="size-4" /> Beitrag schreiben
          </Link>
        </div>
      </section>

      <h2 className="px-1 text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-subtle">
        {posts.length === 0 ? "Noch keine Beiträge" : `${posts.length} ${posts.length === 1 ? "Beitrag" : "Beiträge"} zum Clip`}
      </h2>
      {posts.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-6 text-center text-sm text-muted">
          Was war hier los? Schreib als Erstes etwas dazu.
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map(p => (
            <FeedCard key={p.id} entry={{ ...p, clip: null }} currentUserId={currentUserId} isJournalist={!!currentUserId} onChanged={() => router.refresh()} />
          ))}
        </div>
      )}
    </>
  );
}
