"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, Link2, RefreshCw, Search, UserPlus, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { teamRequest } from "./team-api";

type U = { id: string; name: string | null; username: string | null; image: string | null };
type Pending = { userId: string; user: U };
const userName = (u: { name: string | null; username: string | null }) => u.username ?? u.name ?? "?";
const noopSubscribe = () => () => {};

function Avatar({ u }: { u: U }) {
  // eslint-disable-next-line @next/next/no-img-element -- Discord-Avatar, externe URL
  if (u.image) return <img src={u.image} alt="" className="size-8 rounded-full object-cover shrink-0" />;
  return <div className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-muted">{userName(u)[0]?.toUpperCase()}</div>;
}

/** Verwaltung für Captain/Co-Captains: Anfragen, Einladungen, Einladungslink. Das Roster selbst: TeamRoster. */
export default function TeamManagePanel({
  teamId, requests, invites, inviteCode, memberIds, canAddDirectly = false,
}: {
  teamId: string; requests: Pending[]; invites: Pending[]; inviteCode: string | null; memberIds: string[];
  /** Mods/Admins: ohne Einladung direkt aufnehmen */
  canAddDirectly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<U[]>([]);
  // Origin erst im Browser (Server rendert ohne) — ohne setState im Effect
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  // Treffer nur zeigen, solange die Suche lang genug ist (alte Treffer bleiben sonst stehen)
  const shown = query.trim().length >= 2 ? found : [];

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      fetch(`/api/users/search?q=${encodeURIComponent(q)}`).then(r => (r.ok ? r.json() : [])).then(setFound).catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const blocked = new Set([...memberIds, ...invites.map(i => i.userId)]);

  async function call(key: string, url: string, method: string, body: unknown, success: string) {
    setBusy(key);
    const res = await teamRequest(url, method, body);
    setBusy(null);
    if (res) { toast.success(success); router.refresh(); }
    return res;
  }

  const link = inviteCode ? `${origin}/teams/beitreten/${inviteCode}` : "";

  return (
    <div className="space-y-5">
      {requests.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-fg">Beitrittsanfragen <span className="text-subtle">{requests.length}</span></h3>
          <div className="rounded-card border border-line divide-y divide-line">
            {requests.map(r => (
              <div key={r.userId} className="flex items-center gap-3 px-3 py-2">
                <Avatar u={r.user} />
                <span className="flex-1 truncate text-sm font-semibold text-fg">{userName(r.user)}</span>
                <Button size="sm" variant="ghost" disabled={!!busy} aria-label={`Anfrage von ${userName(r.user)} ablehnen`}
                  onClick={() => call(`d-${r.userId}`, `/api/teams/${teamId}/requests`, "POST", { userId: r.userId, action: "decline" }, "Anfrage abgelehnt")}>
                  <X className="size-4" />
                </Button>
                <Button size="sm" loading={busy === `a-${r.userId}`} disabled={!!busy} icon={<Check className="size-3.5" />}
                  onClick={() => call(`a-${r.userId}`, `/api/teams/${teamId}/requests`, "POST", { userId: r.userId, action: "accept" }, `${userName(r.user)} ist jetzt im Team`)}>
                  Annehmen
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-fg">Mitspieler einladen</h3>
        {canAddDirectly && <p className="text-xs text-subtle">Als Mod kannst du Mitglieder auch ohne Einladung direkt hinzufügen.</p>}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name suchen …" aria-label="Mitglied suchen"
            className={`${FIELD_CLASSES} h-11 pl-9`} />
        </div>
        {shown.length > 0 && (
          <div className="rounded-card border border-line divide-y divide-line">
            {shown.map(u => (
              <div key={u.id} className="flex items-center gap-3 px-3 py-2">
                <Avatar u={u} />
                <span className="flex-1 truncate text-sm text-fg">{userName(u)}</span>
                {blocked.has(u.id) ? (
                  <span className="text-xs text-subtle">{memberIds.includes(u.id) ? "Im Team" : "Eingeladen"}</span>
                ) : (
                  <Button size="sm" variant="secondary" loading={busy === `i-${u.id}`} disabled={!!busy} icon={<UserPlus className="size-3.5" />}
                    onClick={async () => { if (await call(`i-${u.id}`, `/api/teams/${teamId}/invites`, "POST", { userId: u.id }, `${userName(u)} eingeladen`)) setQuery(""); }}>
                    Einladen
                  </Button>
                )}
                {canAddDirectly && !memberIds.includes(u.id) && (
                  <Button size="sm" loading={busy === `m-${u.id}`} disabled={!!busy}
                    onClick={async () => { if (await call(`m-${u.id}`, `/api/teams/${teamId}/members`, "POST", { userId: u.id }, `${userName(u)} ist jetzt im Team`)) setQuery(""); }}>
                    Hinzufügen
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
        {invites.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-xs font-semibold text-subtle">Offene Einladungen</p>
            <div className="flex flex-wrap gap-2">
              {invites.map(i => (
                <span key={i.userId} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1 pl-3 pr-1 text-xs text-fg">
                  {userName(i.user)}
                  <button type="button" disabled={!!busy} aria-label={`Einladung an ${userName(i.user)} zurückziehen`}
                    onClick={() => call(`x-${i.userId}`, `/api/teams/${teamId}/invites`, "DELETE", { userId: i.userId }, "Einladung zurückgezogen")}
                    className="grid size-6 place-items-center rounded-full text-subtle hover:bg-surface-3 hover:text-fg">
                    <X className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-fg flex items-center gap-1.5"><Link2 className="size-4" /> Einladungslink</h3>
        <p className="text-xs text-subtle">Wer den Link hat, tritt ohne Anfrage bei — egal, wie der Beitritt eingestellt ist.</p>
        {inviteCode ? (
          <div className="flex flex-wrap items-center gap-2">
            <input readOnly value={link} aria-label="Einladungslink" onFocus={e => e.currentTarget.select()} className={`${FIELD_CLASSES} h-10 min-w-0 flex-1`} />
            <Button size="sm" variant="secondary" icon={<Copy className="size-3.5" />}
              onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link kopiert"), () => toast.error("Kopieren nicht möglich"))}>
              Kopieren
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy} icon={<RefreshCw className="size-3.5" />} title="Neuer Link — der alte gilt dann nicht mehr"
              onClick={() => call("code", `/api/teams/${teamId}/invite-code`, "POST", { enabled: true }, "Neuer Link erstellt")}>
              Neu
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy}
              onClick={() => call("code", `/api/teams/${teamId}/invite-code`, "POST", { enabled: false }, "Link abgeschaltet")}>
              Abschalten
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="secondary" loading={busy === "code"} icon={<Link2 className="size-3.5" />}
            onClick={() => call("code", `/api/teams/${teamId}/invite-code`, "POST", { enabled: true }, "Einladungslink erstellt")}>
            Link erstellen
          </Button>
        )}
      </div>
    </div>
  );
}
