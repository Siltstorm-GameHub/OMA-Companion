"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Users } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { teamModeLabel } from "@/lib/teams-shared";
import { teamRequest } from "./team-api";

type Person = { id: string; name: string };
export type PanelEntry = { id: string; name: string; squadId: string | null; lineup: (Person & { ready: boolean })[] };
export type PanelLeadTeam = { id: string; name: string; members: Person[] };

/**
 * Team-Modus auf der Eventseite (lib/team-entries.ts): alle gemeldeten Teams mit Lineup, dazu für
 * Captains/Co-Captains Anmelden, Lineup ändern und Abmelden ihrer Teams.
 */
export default function TeamEntriesPanel({
  eventId, entries, leadTeams, managerTeams = [], readyOpen = false, teamSize, teamMaxRoster, maxTeams, canJoin, canWithdraw, canEditLineup, myEntryId, showReady,
}: {
  eventId: string; entries: PanelEntry[]; leadTeams: PanelLeadTeam[];
  /** Verwalter des Events: alle übrigen Teams (fremde Teams eintragen, Lineups ändern) */
  managerTeams?: PanelLeadTeam[];
  /** "Bin bereit" ist geöffnet (bzw. Verwalter): Leads können ihr Team gesammelt bereit melden */
  readyOpen?: boolean;
  teamSize: number | null; teamMaxRoster: number | null; maxTeams: number | null;
  /** Neue Teams dürfen sich anmelden (Anmeldung offen, nicht ausgelost) */
  canJoin: boolean;
  /** Teams dürfen sich noch abmelden (vor Start bzw. Auslosung) */
  canWithdraw: boolean;
  /** Lineup darf noch geändert werden (bis zum Abschluss) */
  canEditLineup: boolean;
  myEntryId: string | null;
  /** Check-in läuft: "bereit" je Spieler zeigen */
  showReady: boolean;
}) {
  const full = !!maxTeams && entries.length >= maxTeams;
  // Verwalter: gemeldete fremde Teams bearbeiten, nicht gemeldete per Auswahl eintragen
  const [pickId, setPickId] = useState("");
  const managedEntries = managerTeams.filter(t => entries.some(e => e.squadId === t.id));
  const addable = managerTeams.filter(t => !entries.some(e => e.squadId === t.id));
  const picked = addable.find(t => t.id === pickId) ?? null;
  return (
    <section id="teams" className="scroll-mt-36 mb-5 rounded-card border border-line bg-surface-2 p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-extrabold text-fg flex items-center gap-2">
          <Users className="size-4" /> Teams
          <span className="text-xs font-semibold text-subtle tabular-nums">{entries.length}{maxTeams ? `/${maxTeams}` : ""}</span>
        </h2>
        <span className="text-xs text-subtle">{teamModeLabel({ teamSize, teamMaxRoster })} · Captains melden ihr Team mit Lineup an</span>
      </div>

      {leadTeams.map(team => {
        const entry = entries.find(e => e.squadId === team.id) ?? null;
        return (
          <LeadControls key={team.id} eventId={eventId} team={team} entry={entry} teamSize={teamSize} teamMaxRoster={teamMaxRoster}
            canJoin={canJoin && !full} full={full} canWithdraw={canWithdraw} canEditLineup={canEditLineup} showReady={readyOpen} />
        );
      })}

      {managedEntries.length > 0 && (
        <details className="rounded-control border border-line bg-surface p-3">
          <summary className="cursor-pointer text-sm font-semibold text-fg">Gemeldete Teams verwalten ({managedEntries.length})</summary>
          <div className="mt-3 space-y-3">
            {managedEntries.map(team => (
              <LeadControls key={team.id} eventId={eventId} team={team} entry={entries.find(e => e.squadId === team.id) ?? null}
                teamSize={teamSize} teamMaxRoster={teamMaxRoster} canJoin={false} full={full} canWithdraw={canWithdraw} canEditLineup={canEditLineup} showReady={readyOpen} />
            ))}
          </div>
        </details>
      )}

      {addable.length > 0 && canJoin && !full && (
        <div className="space-y-2">
          <label className="flex flex-wrap items-center gap-2 text-sm text-muted">
            Team eintragen (Verwalter):
            <select value={pickId} onChange={e => setPickId(e.target.value)}
              className="rounded-control border border-line bg-surface px-2 py-1 text-sm text-fg">
              <option value="">Team wählen …</option>
              {addable.map(t => <option key={t.id} value={t.id}>{t.name} ({t.members.length})</option>)}
            </select>
          </label>
          {picked && (
            <LeadControls key={picked.id} eventId={eventId} team={picked} entry={null} teamSize={teamSize} teamMaxRoster={teamMaxRoster}
              canJoin full={false} canWithdraw={canWithdraw} canEditLineup={canEditLineup} />
          )}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-muted">Noch kein Team angemeldet.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {entries.map(e => (
            <li key={e.id} className={`rounded-control border p-3 ${e.id === myEntryId ? "border-primary/50 bg-primary-soft" : "border-line bg-surface"}`}>
              <p className="font-bold text-fg text-sm">{e.name}{e.id === myEntryId ? " (dein Team)" : ""}</p>
              <p className="mt-1 text-xs text-muted">
                {e.lineup.map((p, i) => (
                  <span key={p.id}>
                    {i > 0 && ", "}
                    <span className={showReady && p.ready ? "text-success" : undefined}>{p.name}</span>
                  </span>
                ))}
              </p>
              {teamSize && e.lineup.length > teamSize && (
                <p className="mt-1 text-[11px] text-subtle">{e.lineup.length - teamSize} Ersatz · alle spielberechtigt</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LeadControls({
  eventId, team, entry, teamSize, teamMaxRoster, canJoin, full, canWithdraw, canEditLineup, showReady = false,
}: {
  eventId: string; team: PanelLeadTeam; entry: PanelEntry | null; teamSize: number | null; teamMaxRoster: number | null;
  canJoin: boolean; full: boolean; canWithdraw: boolean; canEditLineup: boolean;
  /** Check-in läuft: ganzes Team bereit melden */
  showReady?: boolean;
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(entry?.lineup.map(p => p.id) ?? []));
  const min = Math.max(1, teamSize ?? 1);
  const tooMany = !!teamMaxRoster && picked.size > teamMaxRoster;

  function toggle(id: string) {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    const lineup = [...picked];
    const res = entry
      ? await teamRequest(`/api/events/${eventId}/teams/${entry.id}`, "PATCH", { lineup })
      : await teamRequest(`/api/events/${eventId}/teams`, "POST", { squadId: team.id, lineup });
    setBusy(false);
    if (!res) return;
    toast.success(entry ? "Lineup gespeichert" : `${team.name} ist angemeldet`);
    setEditing(false);
    router.refresh();
  }

  async function withdraw() {
    if (!entry) return;
    const ok = await confirm({
      title: `${team.name} abmelden?`,
      description: "Alle Spieler im Lineup sind dann nicht mehr angemeldet.",
      variant: "danger",
    });
    if (!ok) return;
    setBusy(true);
    const res = await teamRequest(`/api/events/${eventId}/teams/${entry.id}`, "DELETE");
    setBusy(false);
    if (res) { toast.success(`${team.name} ist abgemeldet`); router.refresh(); }
  }

  // Team-Check-in (lib/team-entries.ts checkInTeam): alle im Lineup auf einmal bereit melden bzw. zurücknehmen
  const readyCount = entry?.lineup.filter(p => p.ready).length ?? 0;
  const allReady = !!entry && entry.lineup.length > 0 && readyCount === entry.lineup.length;
  async function teamReady(ready: boolean) {
    if (!entry) return;
    setBusy(true);
    const res = await teamRequest(`/api/events/${eventId}/teams/${entry.id}/checkin`, ready ? "POST" : "DELETE");
    setBusy(false);
    if (res) { toast.success(ready ? `${team.name} ist bereit` : `Bereit-Meldung von ${team.name} zurückgenommen`); router.refresh(); }
  }

  if (!entry && !canJoin) {
    return (
      <p className="text-sm text-muted">
        <span className="font-semibold text-fg">{team.name}</span>: {full ? "alle Team-Plätze sind vergeben." : "die Anmeldung ist geschlossen."}
      </p>
    );
  }

  return (
    <div className="rounded-control border border-line bg-surface p-3 space-y-3">
      {ConfirmDialogElement}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <span className="font-bold text-fg">{team.name}</span>{" "}
          <span className="text-muted">{entry ? `ist angemeldet (${entry.lineup.length} im Lineup)` : "ist noch nicht angemeldet"}</span>
        </p>
        {!editing && (
          <div className="flex gap-2">
            {(entry ? canEditLineup : canJoin) && (
              <Button size="sm" variant={entry ? "secondary" : "primary"} onClick={() => setEditing(true)}>
                {entry ? "Lineup ändern" : "Team anmelden"}
              </Button>
            )}
            {entry && showReady && (
              allReady
                ? <Button size="sm" variant="ghost" onClick={() => teamReady(false)} disabled={busy}>Bereit zurücknehmen</Button>
                : <Button size="sm" onClick={() => teamReady(true)} loading={busy}>Team bereit melden ({readyCount}/{entry.lineup.length})</Button>
            )}
            {entry && canWithdraw && <Button size="sm" variant="ghost" onClick={withdraw} disabled={busy}>Abmelden</Button>}
          </div>
        )}
      </div>

      {editing && (
        <div className="space-y-3">
          <p className="text-xs text-subtle">
            Wähle das Lineup: mindestens {min}{teamMaxRoster ? `, höchstens ${teamMaxRoster}` : ""} Spieler. Alle im Lineup dürfen spielen und bekommen die Belohnungen.
          </p>
          <div className="flex flex-wrap gap-2">
            {team.members.map(m => {
              const on = picked.has(m.id);
              return (
                <button key={m.id} type="button" onClick={() => toggle(m.id)} aria-pressed={on}
                  className={`rounded-full border px-3 py-1 text-sm transition-colors ${on ? "border-primary bg-primary-soft text-fg font-semibold" : "border-line text-muted hover:text-fg"}`}>
                  {m.name}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={save} disabled={busy || picked.size < min || tooMany}>
              {entry ? "Lineup speichern" : `Anmelden (${picked.size})`}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Abbrechen</Button>
            <span className={`text-xs ${picked.size < min || tooMany ? "text-warning" : "text-subtle"}`}>
              {picked.size} gewählt
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
