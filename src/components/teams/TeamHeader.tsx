import type { ReactNode } from "react";
import { EyeOff } from "@/components/icons";
import SeriesIcon from "@/components/SeriesIcon";
import { TEAM_JOIN_MODE_LABELS, normalizeJoinMode } from "@/lib/teams-shared";

/** Kopf einer Team-Seite: Banner (Cover oder ruhige Fläche), Symbol, Name, Spiel, Mitgliederzahl. */
export default function TeamHeader({
  team, memberCount, children,
}: {
  team: { name: string; game: string | null; icon: string | null; coverImageUrl: string | null; hidden: boolean; joinMode: string };
  memberCount: number;
  /** Aktionen unter dem Namen (beitreten, verlassen …) */
  children?: ReactNode;
}) {
  return (
    <section aria-label={team.name} className="relative overflow-hidden rounded-card border border-line bg-surface">
      <div className="relative h-36 sm:h-48 bg-surface-2">
        {team.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- externe Blob-URL, siehe ImageUploadField-Konvention
          <img src={team.coverImageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
      </div>
      <div className="relative -mt-10 flex flex-col gap-3 px-4 pb-4 sm:flex-row sm:items-end sm:px-6 sm:pb-5">
        <div className="flex min-w-0 flex-1 items-end gap-4">
          <span className="grid size-20 shrink-0 place-items-center rounded-card border-4 border-surface bg-surface-2">
            <SeriesIcon name={team.icon} className="w-10 h-10" />
          </span>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-fg truncate">{team.name}</h1>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
              {team.game && <span>{team.game}</span>}
              <span>{memberCount} {memberCount === 1 ? "Mitglied" : "Mitglieder"}</span>
              <span className="text-subtle">· {TEAM_JOIN_MODE_LABELS[normalizeJoinMode(team.joinMode)]}</span>
              {team.hidden && <span className="inline-flex items-center gap-1 text-subtle"><EyeOff className="w-3.5 h-3.5" /> ausgeblendet</span>}
            </p>
          </div>
        </div>
        {children && <div className="shrink-0 sm:pb-1">{children}</div>}
      </div>
    </section>
  );
}
