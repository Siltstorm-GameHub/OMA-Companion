"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserMinus } from "@/components/icons";
import { UserPlus, Crown } from "@/components/icons";
import { TEAM_ROLE_LABELS, normalizeTeamRole, type TeamRole } from "@/lib/teams-shared";
import { useConfirm } from "@/components/admin/ConfirmDialog";

type User = { id: string; name: string | null; username: string | null; image: string | null };
type Membership = { id: string; userId: string; role: string; user: User };

const inputCls = "w-full rounded-lg px-3 py-2 text-sm text-white outline-none bg-gray-800 border border-gray-700 focus:border-primary/50 transition-colors";
const userName = (u: User) => u.username ?? u.name ?? "?";

function Avatar({ u }: { u: User }) {
  if (u.image) return <img src={u.image} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />;
  return (
    <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-xs font-semibold text-gray-400 shrink-0">
      {userName(u)[0]?.toUpperCase()}
    </div>
  );
}

/** Roster-Verwaltung eines Teams im Admin-Bereich (Moderator/Admin). Captains verwalten ihr Team auf
 *  /teams/[id] (components/teams). Die API prüft die Rechte und das Team-Limit je User. */
export default function SquadRosterManager({
  squadId, memberships, allUsers,
}: {
  squadId: string;
  memberships: Membership[];
  allUsers: User[];
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [loading, setLoading] = useState(false);
  const [addUserId, setAddUserId] = useState("");
  const [addRole, setAddRole]     = useState<TeamRole>("member");

  const memberUserIds = new Set(memberships.map(m => m.userId));
  const addableUsers = allUsers.filter(u => !memberUserIds.has(u.id));

  async function addMember() {
    if (!addUserId) return;
    setLoading(true);
    const res = await fetch(`/api/admin/squads/${squadId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: addUserId, role: addRole }),
    });
    setLoading(false);
    if (res.ok) { setAddUserId(""); setAddRole("member"); toast.success("Mitglied hinzugefügt"); router.refresh(); }
    else { const e = await res.json().catch(() => ({})); toast.error(e.error ?? "Fehler beim Hinzufügen"); }
  }

  async function setRole(m: Membership, nextRole: TeamRole) {
    setLoading(true);
    const res = await fetch(`/api/admin/squads/${squadId}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: m.userId, role: nextRole }),
    });
    setLoading(false);
    if (res.ok) {
      toast.success(`${userName(m.user)} ist jetzt ${TEAM_ROLE_LABELS[nextRole]}`);
      router.refresh();
    } else toast.error("Fehler");
  }

  async function removeMember(m: Membership) {
    if (!(await confirm({ title: "Mitglied entfernen", description: `"${userName(m.user)}" wirklich aus dem Team entfernen?`, variant: "danger" }))) return;
    setLoading(true);
    const res = await fetch(`/api/admin/squads/${squadId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: m.userId }),
    });
    setLoading(false);
    if (res.ok) { toast.success(`${userName(m.user)} entfernt`); router.refresh(); }
    else toast.error("Fehler beim Entfernen");
  }

  return (
    <div className="space-y-3">
      {ConfirmDialogElement}
      <div className="space-y-1.5">
        {memberships.map(m => (
          <div key={m.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-surface-2 border border-line">
            <Avatar u={m.user} />
            <span className="text-sm text-white flex-1 truncate">{userName(m.user)}</span>
            {m.role === "captain" && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            <select value={normalizeTeamRole(m.role)} disabled={loading} aria-label={`Rolle von ${userName(m.user)}`}
              onChange={e => setRole(m, e.target.value as TeamRole)}
              className="rounded-control px-2 py-1 text-xs text-fg outline-none bg-surface-2 border border-line focus:border-primary shrink-0">
              <option value="member">Mitglied</option>
              <option value="co_captain">Co-Captain</option>
              <option value="captain">Captain</option>
            </select>
            <button onClick={() => removeMember(m)} disabled={loading}
              title="Aus Team entfernen"
              className="p-1.5 rounded text-gray-600 hover:text-red-400 transition-colors shrink-0">
              <UserMinus className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {memberships.length === 0 && (
          <p className="text-sm text-gray-600 text-center py-4">Noch keine Mitglieder.</p>
        )}
      </div>

      {/* Mitglied hinzufügen */}
      <div className="pt-3 border-t border-line flex items-center gap-2 flex-wrap">
        <select value={addUserId} onChange={e => setAddUserId(e.target.value)}
          className={`${inputCls} flex-1 min-w-[180px]`}>
          <option value="">– User auswählen –</option>
          {addableUsers.map(u => <option key={u.id} value={u.id}>{userName(u)}</option>)}
        </select>
        <select value={addRole} onChange={e => setAddRole(e.target.value as TeamRole)}
          className="rounded-control px-3 py-2 text-sm text-fg outline-none bg-surface-2 border border-line focus:border-primary transition-colors">
          <option value="member">Mitglied</option>
          <option value="co_captain">Co-Captain</option>
          <option value="captain">Captain</option>
        </select>
        <button onClick={addMember} disabled={loading || !addUserId}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-primary-fg border border-primary/30 bg-primary/5 hover:border-primary/50 hover:bg-primary/10 transition-colors disabled:opacity-50">
          <UserPlus className="w-4 h-4" /> Hinzufügen
        </button>
      </div>
    </div>
  );
}
