"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Crown, Shield, UserMinus } from "@/components/icons";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { TEAM_ROLE_LABELS, normalizeTeamRole } from "@/lib/teams-shared";
import { teamRequest } from "./team-api";

type U = { id: string; name: string | null; username: string | null; image: string | null };
export type RosterMember = { userId: string; role: string; user: U };
const userName = (u: { name: string | null; username: string | null }) => u.username ?? u.name ?? "?";

function Avatar({ u }: { u: U }) {
  // eslint-disable-next-line @next/next/no-img-element -- Discord-Avatar, externe URL
  if (u.image) return <img src={u.image} alt="" className="size-9 rounded-full object-cover shrink-0" />;
  return <div className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-muted">{userName(u)[0]?.toUpperCase()}</div>;
}

function RoleBadge({ role }: { role: string }) {
  if (role === "member") return null;
  return (
    <span className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${role === "captain" ? "text-coin" : "text-primary-fg"}`}>
      {role === "captain" ? <Crown className="size-3.5" /> : <Shield className="size-3.5" />} {TEAM_ROLE_LABELS[normalizeTeamRole(role)]}
    </span>
  );
}

/**
 * Roster. canEditRoles (Captain/Mod): Rollen ändern und Captain übergeben. canRemove (Captain/Co-Captain/Mod):
 * Mitglieder entfernen — Co-Captains nur einfache Mitglieder (die API prüft das ebenso).
 */
export default function TeamRoster({
  teamId, members, meId, canEditRoles, canRemove, stats, showTrainings = true, compact = false,
}: {
  teamId: string; members: RosterMember[]; meId: string | null; canEditRoles: boolean; canRemove: boolean;
  /** Je Mitglied: Turniere im Lineup und Trainings (lib/team-page.ts) */
  stats?: Record<string, { tournaments: number; trainings: number }>;
  /** Trainings nur für Mitglieder (öffentliche Ansicht ohne Trainings) */
  showTrainings?: boolean;
  /** Einspaltig (Seitenleiste des Dashboards) */
  compact?: boolean;
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);

  async function setRole(m: RosterMember, role: string) {
    if (role === "captain" && !(await confirm({
      title: "Captain übergeben",
      description: `${userName(m.user)} wird Captain. ${members.some(x => x.userId === meId && x.role === "captain") ? "Du bleibst" : "Der bisherige Captain bleibt"} als Co-Captain im Team.`,
    }))) return;
    setBusy(m.userId);
    const res = await teamRequest(`/api/teams/${teamId}/members`, "PATCH", { userId: m.userId, role });
    setBusy(null);
    if (res) { toast.success(`${userName(m.user)} ist jetzt ${TEAM_ROLE_LABELS[normalizeTeamRole(role)]}`); router.refresh(); }
  }

  async function remove(m: RosterMember) {
    if (!(await confirm({ title: "Mitglied entfernen", description: `${userName(m.user)} wirklich aus dem Team entfernen?`, variant: "danger" }))) return;
    setBusy(m.userId);
    const res = await teamRequest(`/api/teams/${teamId}/members`, "DELETE", { userId: m.userId });
    setBusy(null);
    if (res) { toast.success(`${userName(m.user)} entfernt`); router.refresh(); }
  }

  return (
    <div className={compact ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
      {ConfirmDialogElement}
      {members.map(m => {
        const self = m.userId === meId;
        const removable = canRemove && !self && m.role !== "captain" && (canEditRoles || m.role === "member");
        return (
          <div key={m.userId} className={`flex items-center gap-3 rounded-card border border-line bg-surface ${compact ? "min-h-14 px-3 py-2" : "min-h-16 px-4 py-3"}`}>
            <Link href={`/profile/${m.user.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-primary-fg">
              <Avatar u={m.user} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-fg">{userName(m.user)}{self && <span className="font-normal text-subtle"> (du)</span>}</span>
                {stats?.[m.userId] && (
                  <span className="block text-xs text-subtle tabular-nums">
                    {stats[m.userId].tournaments} Turnier{stats[m.userId].tournaments === 1 ? "" : "e"}
                    {showTrainings && ` · ${stats[m.userId].trainings} Training${stats[m.userId].trainings === 1 ? "" : "s"}`}
                  </span>
                )}
              </span>
            </Link>
            {canEditRoles && !self && m.role !== "captain" ? (
              <select value={m.role} disabled={busy === m.userId} aria-label={`Rolle von ${userName(m.user)}`}
                onChange={e => setRole(m, e.target.value)}
                className="h-9 shrink-0 rounded-control border border-line bg-surface-2 px-2 text-xs text-fg focus:border-primary focus:outline-none">
                <option value="member">Mitglied</option>
                <option value="co_captain">Co-Captain</option>
                <option value="captain">Captain übergeben …</option>
              </select>
            ) : (
              <RoleBadge role={m.role} />
            )}
            {removable && (
              <button type="button" onClick={() => remove(m)} disabled={busy === m.userId} aria-label={`${userName(m.user)} entfernen`}
                className="grid size-9 shrink-0 place-items-center rounded-control text-subtle transition-colors hover:bg-danger-soft hover:text-danger">
                <UserMinus className="size-4" />
              </button>
            )}
          </div>
        );
      })}
      {members.length === 0 && <p className="col-span-full py-4 text-center text-sm text-muted">Noch keine Mitglieder.</p>}
    </div>
  );
}
