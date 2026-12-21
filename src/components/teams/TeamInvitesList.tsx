"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import SeriesIcon from "@/components/SeriesIcon";
import { Button } from "@/components/ui/Button";
import { MAX_TEAMS_PER_USER } from "@/lib/teams-shared";
import { teamRequest } from "./team-api";

type Invite = { teamId: string; teamName: string; icon: string | null; invitedBy: string | null };
type Request = { teamId: string; teamName: string; icon: string | null };

/** Offene Einladungen an mich (annehmen/ablehnen) und meine offenen Anfragen (zurückziehen). */
export default function TeamInvitesList({ invites, requests, atLimit }: { invites: Invite[]; requests: Request[]; atLimit: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, url: string, method: string, success: string) {
    setBusy(key);
    const ok = await teamRequest(url, method);
    setBusy(null);
    if (ok) { toast.success(success); router.refresh(); }
  }

  return (
    <section aria-labelledby="team-invites" className="space-y-3">
      <h2 id="team-invites" className="text-base font-extrabold text-fg">Einladungen &amp; Anfragen</h2>
      <div className="rounded-card border border-line bg-surface divide-y divide-line">
        {invites.map(i => (
          <div key={`i-${i.teamId}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <SeriesIcon name={i.icon} className="size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link href={`/teams/${i.teamId}`} className="block truncate text-sm font-bold text-fg hover:text-primary-fg">{i.teamName}</Link>
              <p className="text-xs text-subtle">{i.invitedBy ? `Einladung von ${i.invitedBy}` : "Einladung"}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={!!busy}
                onClick={() => run(`d-${i.teamId}`, `/api/teams/${i.teamId}/join`, "DELETE", "Einladung abgelehnt")}>
                Ablehnen
              </Button>
              <Button size="sm" loading={busy === `a-${i.teamId}`} disabled={!!busy || atLimit}
                title={atLimit ? `Du bist schon in ${MAX_TEAMS_PER_USER} Teams` : undefined}
                onClick={() => run(`a-${i.teamId}`, `/api/teams/${i.teamId}/join`, "POST", `Willkommen bei ${i.teamName}`)}>
                Annehmen
              </Button>
            </div>
          </div>
        ))}
        {requests.map(r => (
          <div key={`r-${r.teamId}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <SeriesIcon name={r.icon} className="size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link href={`/teams/${r.teamId}`} className="block truncate text-sm font-bold text-fg hover:text-primary-fg">{r.teamName}</Link>
              <p className="text-xs text-subtle">Deine Anfrage wartet auf Antwort</p>
            </div>
            <Button size="sm" variant="ghost" loading={busy === `w-${r.teamId}`} disabled={!!busy}
              onClick={() => run(`w-${r.teamId}`, `/api/teams/${r.teamId}/join`, "DELETE", "Anfrage zurückgezogen")}>
              Zurückziehen
            </Button>
          </div>
        ))}
      </div>
      {atLimit && invites.length > 0 && (
        <p className="text-xs text-subtle">Du bist schon in {MAX_TEAMS_PER_USER} Teams. Verlasse erst ein Team, um eine Einladung anzunehmen.</p>
      )}
    </section>
  );
}
