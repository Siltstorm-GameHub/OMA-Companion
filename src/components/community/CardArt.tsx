// Gestaltung für Board-Einträge ohne eigenes Bild: Farbverlauf je Art, großes Symbol im Hintergrund,
// Text als Zitat. Genutzt im Feed (CommunityBoardClient) und auf der Übersicht (CommunityBoardWidget).

import { BookOpen, CalendarDays, ImagePlus, Lightbulb, Megaphone, Newspaper } from "@/components/icons";

export type ArtKind = "report" | "asset" | "marketing_post" | "idea" | "guide" | "proposal" | "clip";

const ART: Record<ArtKind, { gradient: string; icon: typeof Newspaper; quote: string }> = {
  report: { gradient: "linear-gradient(135deg, #0f3d3a 0%, #12262f 55%, #141a24 100%)", icon: Newspaper, quote: "text-primary-fg" },
  asset: { gradient: "linear-gradient(135deg, #2e1f4d 0%, #1c1a33 60%, #141a24 100%)", icon: ImagePlus, quote: "text-violet-300" },
  clip: { gradient: "linear-gradient(135deg, #4a1d2b 0%, #2a1824 60%, #141a24 100%)", icon: ImagePlus, quote: "text-danger" },
  marketing_post: { gradient: "linear-gradient(135deg, #4a3a12 0%, #2a2416 60%, #141a24 100%)", icon: Megaphone, quote: "text-coin" },
  idea: { gradient: "linear-gradient(135deg, #4a3a12 0%, #2a2416 60%, #141a24 100%)", icon: Lightbulb, quote: "text-coin" },
  guide: { gradient: "linear-gradient(135deg, #33215a 0%, #211d3a 60%, #141a24 100%)", icon: BookOpen, quote: "text-violet-300" },
  proposal: { gradient: "linear-gradient(135deg, #123f2c 0%, #16291f 55%, #141a24 100%)", icon: CalendarDays, quote: "text-success" },
};

export function artFor(kind: ArtKind) {
  return ART[kind] ?? ART.report;
}

/** Fläche mit Farbverlauf und großem, blassem Symbol — Kinder liegen darüber */
export function ArtSurface({ kind, className = "", children }: { kind: ArtKind; className?: string; children?: React.ReactNode }) {
  const a = artFor(kind);
  const Icon = a.icon;
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: a.gradient }}>
      <Icon aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 size-36 rotate-[-12deg] text-white opacity-[0.07]" />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

/** Erster Satz bzw. Anfang eines Textes als Zitat (ohne Markdown-Zeichen) */
export function quoteFrom(text: string | null | undefined, max = 220): string | null {
  if (!text) return null;
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_~`>#]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return null;
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > max * 0.5 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).trimEnd()} …`;
}

/** Text als Zitat-Karte (Feed: Beiträge nur aus Text) */
export function QuoteArt({ kind, children, className = "", clamp = true }: { kind: ArtKind; children: React.ReactNode; className?: string; clamp?: boolean }) {
  const a = artFor(kind);
  return (
    <ArtSurface kind={kind} className={`rounded-control border border-white/5 ${className}`}>
      <div className="flex gap-3 p-4 sm:p-5">
        <span aria-hidden className={`-mt-2 select-none font-serif text-5xl leading-none ${a.quote}`}>“</span>
        <p className={`whitespace-pre-line text-[0.9375rem] font-medium leading-relaxed text-fg ${clamp ? "line-clamp-6" : ""}`}>{children}</p>
      </div>
    </ArtSurface>
  );
}
