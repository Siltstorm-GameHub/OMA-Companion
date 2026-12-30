"use client";
// Ein Spiel für die Pflege durchs Team: Status, Bearbeiten, Abgleich mit Steam/IGDB, Zusammenführen, Löschen.
// Genutzt in der Liste (/spiele/verwalten) und direkt am Spiel (/spiele/[slug]/bearbeiten, standalone).

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import GameCover from "@/components/GameCover";
import GameFieldsForm, { Chip } from "@/components/games/GameFieldsForm";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { Check, ExternalLink, Eye, EyeOff, GitBranch, Pencil, RefreshCw, Trash2 } from "@/components/icons";
import type { GameFields } from "@/lib/games/draft";
import { AUTO_SUBSCRIPTIONS, GAME_SUBSCRIPTIONS, MAX_GAME_NAME_LENGTH, type GameSubscription } from "@/lib/games/options";
import type { AdminGame } from "./admin-game";

const STATUS_BADGE: Record<AdminGame["status"], { tone: "success" | "warning" | "neutral"; label: string }> = {
  APPROVED: { tone: "success", label: "Freigeschaltet" },
  PENDING:  { tone: "warning", label: "Wartet" },
  HIDDEN:   { tone: "neutral", label: "Ausgeblendet" },
};

export async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data;
}

function Editor({ game, onDone }: { game: AdminGame; onDone: (slug?: string) => void }) {
  const router = useRouter();
  const [name, setName] = useState(game.name);
  const [steamAppId, setSteamAppId] = useState(game.steamAppId?.toString() ?? "");
  const [igdbId, setIgdbId] = useState(game.igdbId?.toString() ?? "");
  const [aliases, setAliases] = useState(game.aliases.join(", "));
  const [subs, setSubs] = useState<string[]>(game.subscriptions);
  const [fields, setFields] = useState<GameFields>(game.fields);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const { slug } = await call(`/api/admin/games/${game.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name, fields, aliases, subscriptions: subs,
          steamAppId: steamAppId.trim() === "" ? null : steamAppId.trim(),
          igdbId: igdbId.trim() === "" ? null : igdbId.trim(),
        }),
      });
      toast.success("Gespeichert");
      onDone(slug);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  const input = "bg-line border border-line-strong rounded-lg px-2.5 py-1.5 text-sm text-fg focus:outline-none focus:border-primary/40";
  return (
    <div className="border-t border-line p-4 space-y-5 bg-surface-2">
      <div className="grid sm:grid-cols-[1fr_9rem_9rem] gap-3">
        <label className="space-y-1">
          <span className="text-xs font-semibold text-muted">Name</span>
          <input value={name} onChange={e => setName(e.target.value.slice(0, MAX_GAME_NAME_LENGTH))} className={`${input} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-muted">Steam-App-ID</span>
          <input value={steamAppId} onChange={e => setSteamAppId(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="z.B. 252950" className={`${input} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-muted">IGDB-ID</span>
          <input value={igdbId} onChange={e => setIgdbId(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="z.B. 11198" className={`${input} w-full`} />
        </label>
      </div>
      <label className="block space-y-1 -mt-2">
        <span className="text-xs font-semibold text-muted">Andere Schreibweisen</span>
        <input value={aliases} onChange={e => setAliases(e.target.value)} placeholder="z.B. CS2, CS:GO 2" className={`${input} w-full`} />
        <span className="block text-xs text-subtle">Komma-getrennt. Events, Gameserver und Profile mit diesen Namen werden dem Spiel zugeordnet.</span>
      </label>
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-muted">Im Abo enthalten</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(GAME_SUBSCRIPTIONS) as GameSubscription[]).map(k => (
            <Chip key={k} active={subs.includes(k)} onClick={() => setSubs(x => (x.includes(k) ? x.filter(y => y !== k) : [...x, k]))}>
              {GAME_SUBSCRIPTIONS[k]}{AUTO_SUBSCRIPTIONS.includes(k) ? " (auto)" : ""}
            </Chip>
          ))}
        </div>
        <span className="block text-xs text-subtle">„auto“ = wird täglich mit dem Game-Pass-Katalog abgeglichen (über Name und andere Schreibweisen). Die übrigen pflegt ihr hier.</span>
      </div>
      <p className="text-xs text-subtle">Geänderte Steam-/IGDB-ID → Cover und automatische Angaben werden neu geladen. Was du hier änderst, überschreiben Steam/IGDB später nicht mehr.</p>
      <GameFieldsForm value={fields} onChange={setFields} showDescription />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onDone()}>Abbrechen</Button>
        <Button onClick={save} loading={saving} icon={<Check className="w-4 h-4" />}>Speichern</Button>
      </div>
    </div>
  );
}

/** targets: alle Spiele, in die sich dieses zusammenführen lässt. standalone: eigene Seite, führt danach zum Spiel zurück. */
export default function GameTeamCard({ game: g, targets, initialEditing = false, standalone = false }: {
  game: AdminGame;
  targets: { id: string; slug: string; name: string }[];
  initialEditing?: boolean;
  standalone?: boolean;
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [editing, setEditing] = useState(initialEditing);
  const [merging, setMerging] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  const setStatus = (status: AdminGame["status"]) => act(async () => {
    await call(`/api/admin/games/${g.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    toast.success(status === "APPROVED" ? `${g.name} freigeschaltet` : status === "HIDDEN" ? `${g.name} ausgeblendet` : "Gespeichert");
  });

  const refresh = () => act(async () => {
    const { outcome } = await call(`/api/admin/games/${g.id}/refresh`, { method: "POST" });
    if (outcome === "enriched") toast.success("Angaben aktualisiert");
    else if (outcome === "not_found") toast.info("Bei Steam/IGDB nichts Passendes gefunden — ID ggf. von Hand eintragen.");
    else toast.error("Steam/IGDB nicht erreichbar");
  });

  async function remove() {
    if (!(await confirm({ title: "Spiel löschen", description: `${g.name} mit allen Bewertungen löschen?`, variant: "danger" }))) return;
    await act(async () => { await call(`/api/admin/games/${g.id}`, { method: "DELETE" }); toast.success("Gelöscht"); if (standalone) router.push("/spiele"); });
  }

  async function merge() {
    const target = targets.find(x => x.id === mergeTarget);
    if (!target) return;
    if (!(await confirm({
      title: "Zusammenführen",
      description: `„${g.name}“ in „${target.name}“ aufgehen lassen? Bewertungen wandern mit, „${g.name}“ wird gelöscht.`,
      variant: "danger",
    }))) return;
    await act(async () => {
      await call(`/api/admin/games/${g.id}/merge`, { method: "POST", body: JSON.stringify({ targetId: target.id }) });
      toast.success("Zusammengeführt");
      setMerging(false);
      if (standalone) router.push(`/spiele/${target.slug}`);
    });
  }

  return (
    <div className="surface rounded-2xl overflow-hidden">
      {ConfirmDialogElement}
      <div className="p-3 flex items-center gap-3 flex-wrap sm:flex-nowrap">
        <GameCover game={g.name} coverUrl={g.coverUrl} className="w-20 h-10" rounded="rounded-md" fallbackVariant="plain" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link href={`/spiele/${g.slug}`} className="font-semibold text-sm text-fg hover:text-primary-fg truncate">{g.name}</Link>
            <Badge tone={STATUS_BADGE[g.status].tone}>{STATUS_BADGE[g.status].label}</Badge>
            {!g.enriched && g.status !== "HIDDEN" && <Badge tone="info">Abgleich offen</Badge>}
          </div>
          <p className="text-xs text-subtle mt-0.5 truncate">
            {g.steamAppId ? (
              <a href={`https://store.steampowered.com/app/${g.steamAppId}/`} target="_blank" rel="noopener noreferrer" className="hover:text-fg inline-flex items-center gap-0.5">
                Steam {g.steamAppId} <ExternalLink className="w-2.5 h-2.5" />
              </a>
            ) : "ohne Steam"}
            {g.igdbId && " · IGDB"}
            {" · "}{g.ratingCount} Bewertungen · {g.inCount}× am Start
            {g.addedBy && ` · von ${g.addedBy}`}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          {g.status !== "APPROVED" && (
            <Button size="sm" onClick={() => setStatus("APPROVED")} loading={busy} icon={<Eye className="w-3.5 h-3.5" />}>Freischalten</Button>
          )}
          {g.status !== "HIDDEN" && (
            <Button size="sm" variant="ghost" onClick={() => setStatus("HIDDEN")} disabled={busy} icon={<EyeOff className="w-3.5 h-3.5" />}>Ausblenden</Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setEditing(e => !e)} icon={<Pencil className="w-3.5 h-3.5" />}>Bearbeiten</Button>
          <Button size="sm" variant="ghost" onClick={() => refresh()} disabled={busy} icon={<RefreshCw className="w-3.5 h-3.5" />} title="Steam-/IGDB-Daten neu laden">Abgleich</Button>
          <Button size="sm" variant="ghost" onClick={() => { setMerging(x => !x); setMergeTarget(""); }} icon={<GitBranch className="w-3.5 h-3.5" />} title="Dublette zusammenführen">Zusammenführen</Button>
          <Button size="sm" variant="ghost" onClick={() => remove()} disabled={busy} icon={<Trash2 className="w-3.5 h-3.5 text-red-400" />} aria-label="Löschen" />
        </div>
      </div>

      {merging && (
        <div className="border-t border-line p-3 flex flex-wrap items-center gap-2 bg-surface-2 text-xs text-muted">
          <span>„{g.name}“ aufgehen lassen in:</span>
          <select value={mergeTarget} onChange={e => setMergeTarget(e.target.value)} className="input-glass rounded-card px-2 py-1.5 text-xs text-fg max-w-xs">
            <option value="">Spiel wählen …</option>
            {targets.filter(x => x.id !== g.id).sort((a, b) => a.name.localeCompare(b.name, "de")).map(x => (
              <option key={x.id} value={x.id}>{x.name}</option>
            ))}
          </select>
          <Button size="sm" variant="danger" onClick={() => merge()} disabled={!mergeTarget} loading={busy}>Zusammenführen</Button>
        </div>
      )}

      {editing && <Editor game={g} onDone={slug => { if (standalone) router.push(`/spiele/${slug ?? g.slug}`); else setEditing(false); }} />}
    </div>
  );
}
