"use client";
import Link from "next/link";
import { toast } from "sonner";
import { Clapperboard, MessageCircle, Pencil, Share, Trophy } from "@/components/icons";
import TwitchClipEmbed from "@/components/TwitchClipEmbed";
import { formatBerlinDate } from "@/lib/time";
import { clipPath, clipPostHref, type BoardClip } from "@/lib/clip-ref";

/*
 * Clips im Community-Board: eigene Feed-Karte (Studio-Clip oder Sieger-Clip) und die kleine Clip-Zeile in einem
 * Beitrag zu einem Clip. Daten aus lib/board-clips.ts.
 */

const ACTION = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg";

/** Twitch verlangt die eigene Domain als "parent" — erst beim Abspielen gebraucht (nach Klick, also im Browser) */
function embedParent(): string {
  return typeof window === "undefined" ? "localhost" : window.location.hostname;
}

/** Clip als eigener Eintrag im Feed */
export function ClipFeedCard({ clip, publishedAt, postCount, highlight = false, moreClips = [] }: {
  clip: BoardClip; publishedAt: string; postCount: number; highlight?: boolean;
  /** Clip des Monats mit mehreren Siegern: die weiteren Sieger */
  moreClips?: BoardClip[];
}) {
  async function share() {
    const url = `${window.location.origin}${clipPath(clip.ref)}`;
    const text = `🎬 ${clip.title}${clip.by ? ` von ${clip.by}` : ""}${clip.award ? ` · 🏆 ${clip.award}` : ""}`;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: clip.title, text, url }); } catch { /* abgebrochen */ }
      return;
    }
    try { await navigator.clipboard.writeText(`${text}\n\n👉 ${url}`); toast.success("Text mit Link kopiert"); }
    catch { toast.error("Konnte nicht kopiert werden"); }
  }

  return (
    <article id={`clip-${clip.ref}`}
      className={`scroll-mt-24 space-y-3 rounded-card border bg-surface p-4 shadow-card sm:p-5 ${clip.award ? "border-coin/40" : highlight ? "border-primary/60" : "border-line"}`}>
      <div className="flex items-center gap-2.5">
        <span className={`grid size-8 shrink-0 place-items-center rounded-full ${clip.award ? "bg-coin-soft text-coin" : "bg-danger/15 text-danger"}`}>
          {clip.award ? <Trophy className="size-4" /> : <Clapperboard className="size-4" />}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-fg">{clip.award ?? "Neuer Clip"}{moreClips.length > 0 ? ` · ${moreClips.length + 1} Sieger` : ""}</p>
          <p className="truncate text-xs text-subtle">
            {clip.by ? `von ${clip.by} · ` : ""}{formatBerlinDate(publishedAt)}{clip.game ? ` · ${clip.game}` : ""}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-control border border-line">
        <TwitchClipEmbed clipUrl={clip.videoUrl} thumbnailUrl={clip.thumbnailUrl} title={clip.title} parent={embedParent()} />
      </div>
      <Link href={clipPath(clip.ref)} className="block font-semibold text-fg hover:text-primary-fg">{clip.title}</Link>
      {moreClips.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-subtle">Ebenfalls gewonnen</p>
          {moreClips.map(c => <ClipMini key={c.ref} clip={c} />)}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <Link href={clipPostHref(clip.ref)} className={ACTION}><Pencil className="size-4" /> Beitrag schreiben</Link>
        <Link href={clipPath(clip.ref)} className={ACTION}>
          <MessageCircle className="size-4" /> <span className="tabular-nums">{postCount}</span>
          <span className="max-sm:sr-only">{postCount === 1 ? "Beitrag" : "Beiträge"}</span>
        </Link>
        <button type="button" onClick={share} className={ACTION}><Share className="size-4" /> <span className="max-sm:sr-only">Teilen</span></button>
      </div>
    </article>
  );
}

/** Kleine Clip-Zeile in einem Beitrag zu einem Clip */
export function ClipMini({ clip }: { clip: BoardClip }) {
  return (
    <Link href={clipPath(clip.ref)}
      className="flex items-center gap-3 rounded-control border border-line bg-surface-2 p-2 transition-colors hover:border-line-strong">
      <span className="relative grid aspect-video w-28 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-black">
        {clip.thumbnailUrl
          // eslint-disable-next-line @next/next/no-img-element -- Vorschaubilder von Twitch/Blob, Größe unbekannt
          ? <img src={clip.thumbnailUrl} alt="" className="size-full object-cover" loading="lazy" />
          : <Clapperboard className="size-5 text-subtle" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-subtle">🎬 Beitrag zum Clip{clip.award ? ` · 🏆 ${clip.award}` : ""}</span>
        <span className="block truncate text-sm font-semibold text-fg">{clip.title}</span>
        {clip.by && <span className="block truncate text-xs text-muted">von {clip.by}</span>}
      </span>
    </Link>
  );
}
