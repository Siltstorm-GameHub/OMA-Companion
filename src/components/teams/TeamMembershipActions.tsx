"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogOut, UserPlus } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { MAX_TEAMS_PER_USER, type TeamJoinMode } from "@/lib/teams-shared";
import { teamRequest } from "./team-api";

export type MyTeamState = "member" | "invited" | "requested" | "none";

/**
 * Knöpfe für den Betrachter: beitreten / anfragen / Einladung annehmen / Anfrage zurückziehen /
 * verlassen. `code` = Einladungscode aus dem Link (/teams/beitreten/[code]).
 */
export default function TeamMembershipActions({
  teamId, teamName, state, joinMode, atLimit, isCaptain, memberCount, code,
}: {
  teamId: string; teamName: string; state: MyTeamState; joinMode: TeamJoinMode; atLimit: boolean;
  isCaptain: boolean; memberCount: number; code?: string;
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    const res = await teamRequest<{ status: string }>(`/api/teams/${teamId}/join`, "POST", code ? { code } : {});
    setBusy(false);
    if (!res) return;
    toast.success(res.status === "joined" ? `Willkommen bei ${teamName}` : "Anfrage gesendet");
    if (code) router.replace(`/teams/${teamId}`); else router.refresh();
  }

  async function withdraw(message: string) {
    setBusy(true);
    const res = await teamRequest(`/api/teams/${teamId}/join`, "DELETE");
    setBusy(false);
    if (res) { toast.success(message); router.refresh(); }
  }

  async function leave() {
    const alone = isCaptain && memberCount <= 1;
    if (!(await confirm({
      title: alone ? "Team auflösen" : "Team verlassen",
      description: alone
        ? `Du bist das letzte Mitglied. Wenn du gehst, wird „${teamName}“ aufgelöst.`
        : `„${teamName}“ wirklich verlassen?`,
      variant: "danger",
    }))) return;
    setBusy(true);
    const res = await teamRequest<{ status: string }>(`/api/teams/${teamId}/leave`, "POST");
    setBusy(false);
    if (!res) return;
    toast.success(res.status === "dissolved" ? "Team aufgelöst" : "Du hast das Team verlassen");
    if (res.status === "dissolved") router.push("/teams"); else router.refresh();
  }

  const limitHint = `Du bist schon in ${MAX_TEAMS_PER_USER} Teams`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {ConfirmDialogElement}
      {state === "member" && (
        <Button variant="outline" size="sm" loading={busy} onClick={leave} icon={<LogOut className="size-3.5" />}>
          Team verlassen
        </Button>
      )}
      {state === "invited" && (
        <>
          <Button size="md" loading={busy} disabled={atLimit} title={atLimit ? limitHint : undefined} onClick={join} icon={<UserPlus className="size-4" />}>
            Einladung annehmen
          </Button>
          <Button variant="ghost" size="md" disabled={busy} onClick={() => withdraw("Einladung abgelehnt")}>Ablehnen</Button>
        </>
      )}
      {state === "requested" && (
        <>
          <span className="text-sm text-muted">Deine Anfrage wartet auf Antwort.</span>
          <Button variant="ghost" size="sm" loading={busy} onClick={() => withdraw("Anfrage zurückgezogen")}>Zurückziehen</Button>
        </>
      )}
      {state === "none" && (code || joinMode !== "invite") && (
        <Button size="md" loading={busy} disabled={atLimit} title={atLimit ? limitHint : undefined} onClick={join} icon={<UserPlus className="size-4" />}>
          {code || joinMode === "open" ? "Team beitreten" : "Beitritt anfragen"}
        </Button>
      )}
      {state === "none" && !code && joinMode === "invite" && (
        <span className="text-sm text-muted">Beitritt nur mit Einladung.</span>
      )}
      {state !== "member" && atLimit && <span className="text-xs text-subtle">{limitHint}.</span>}
    </div>
  );
}
