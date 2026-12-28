// OMAgeddon — Hinweis auf der Event-Seite: Zu diesem Event gibt es eine spielbare Geschichte

import Link from "next/link";
import { Play } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button-styles";
import { waveCount, type Story } from "@/lib/omageddon/campaign";
import { spriteIcon } from "./sprites";

export function EventStoryCard({ story: { id, campaign: c } }: { story: Story }) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spriteIcon(c.bosses[waveCount(c.length) / 5 - 1])} alt="" className="hidden h-16 w-16 shrink-0 object-contain sm:block" />
      <div className="min-w-0 grow">
        <p className="text-xs font-semibold text-muted">Dieses Event als Geschichte in OMAgeddon</p>
        <h2 className="font-bold text-fg [overflow-wrap:anywhere]">{c.title}</h2>
        <p className="text-sm text-muted [overflow-wrap:anywhere]">{c.story}</p>
      </div>
      <Link href={`/games/omageddon/geschichten/${id}`} className={`${buttonClasses("primary", "md")} shrink-0`}><Play className="size-4" /> Diese Geschichte spielen</Link>
    </div>
  );
}
