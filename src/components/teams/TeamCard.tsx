import Link from "next/link";
import { Crown, Users } from "@/components/icons";
import { Glyph } from "@/components/ui/Glyph";
import { resolveSeriesColor } from "@/lib/series-icons";
import SeriesIcon from "@/components/SeriesIcon";
import { TEAM_JOIN_MODE_LABELS, TEAM_ROLE_LABELS, normalizeJoinMode, normalizeTeamRole } from "@/lib/teams-shared";

export type TeamCardData = {
  id: string;
  name: string;
  game: string | null;
  icon: string | null;
  coverImageUrl: string | null;
  joinMode: string;
  memberCount: number;
  captains: string[];
  /** Eigene Rolle (nur in „Meine Teams“) */
  myRole?: string | null;
};

/** Kachel eines Teams — Liste „Alle Teams“ und „Meine Teams“. */
export default function TeamCard({ team }: { team: TeamCardData }) {
  const color = resolveSeriesColor(team.icon);
  return (
    <Link href={`/teams/${team.id}`}
      className="group overflow-hidden rounded-card border border-line bg-surface shadow-card transition-colors hover:border-line-strong">
      {/* Cover; ohne Bild eine Fläche in der Team-Farbe mit großem Symbol — so sind alle Kacheln gleich hoch */}
      <div className="relative h-24 overflow-hidden">
        {team.coverImageUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- externe Blob-URL, siehe ImageUploadField-Konvention */}
            <img src={team.coverImageUrl} alt="" className="w-full h-full object-cover scale-105 group-hover:scale-110 transition-transform duration-500" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--color-surface) 80%, transparent), transparent 70%)" }} />
          </>
        ) : (
          <div className="grid h-full place-items-center" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 22%, var(--color-surface-2)), var(--color-surface-2))` }}>
            <SeriesIcon name={team.icon} className="size-10 opacity-80" />
          </div>
        )}
        {team.myRole ? (
          <span className="absolute right-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-fg">
            {TEAM_ROLE_LABELS[normalizeTeamRole(team.myRole)]}
          </span>
        ) : (
          <span className="absolute right-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-muted">
            {TEAM_JOIN_MODE_LABELS[normalizeJoinMode(team.joinMode)]}
          </span>
        )}
      </div>
      <div className="space-y-1.5 p-4">
        <div className="flex items-center gap-2">
          <SeriesIcon name={team.icon} className="size-5 shrink-0" />
          <p className="text-base font-extrabold text-fg truncate group-hover:text-primary-fg transition-colors">{team.name}</p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-subtle">
          {team.game && <><Glyph name="gamepad" className="size-3.5" /><span className="truncate">{team.game}</span><span aria-hidden>·</span></>}
          <Users className="size-3.5 shrink-0" /> {team.memberCount} {team.memberCount === 1 ? "Mitglied" : "Mitglieder"}
        </p>
        {team.captains.length > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted truncate">
            <Crown className="size-3.5 shrink-0 text-coin" />
            <span className="truncate">{team.captains.join(", ")}</span>
          </p>
        )}
      </div>
    </Link>
  );
}
