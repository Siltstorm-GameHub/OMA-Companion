"use client";
// Special Community-Ziele für OMAgeddon anlegen, ändern, beenden und löschen

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Pencil, Plus, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { GoalStatus } from "@/lib/game-goals/rules";
import { GoalBar } from "./GoalBar";

export interface AdminGoal {
  id: string; title: string; text: string; metric: string; unit: string; target: number; total: number; percent: number; contributors: number;
  unlocks: string[]; unlockLabels: string[]; status: GoalStatus; published: boolean;
  /** Für Eingabefelder, Berliner Zeit; leer = kein Ende */
  start: string; end: string; dates: string;
}
export interface UnlockOption { key: string; label: string; group: string; ready: boolean; taken: boolean }
interface Props { goals: AdminGoal[]; metrics: { key: string; label: string; unit: string }[]; unlocks: UnlockOption[]; now: string }

const GROUPS = [["app", "In der App"], ["scenario", "Kampagnen"], ["hero", "Figuren"], ["weapon", "Waffen"], ["item", "Gegenstände"]] as const;
const STATUS: Record<GoalStatus, string> = { entwurf: "bg-surface-2 text-muted", bald: "bg-primary-soft text-primary-fg", läuft: "bg-primary-soft text-primary-fg", geschafft: "bg-success/10 text-success", beendet: "bg-surface-2 text-muted" };
const STATUS_NAME: Record<GoalStatus, string> = { entwurf: "Entwurf", bald: "Startet bald", läuft: "Läuft", geschafft: "Geschafft", beendet: "Beendet" };
const URL = "/api/admin/omageddon/goals";
const fmt = (n: number) => n.toLocaleString("de-DE");

async function send(method: string, body: object): Promise<boolean> {
  try {
    const res = await fetch(URL, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return true;
    toast.error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Das hat nicht geklappt.");
  } catch { toast.error("Keine Verbindung. Bitte versuch es noch einmal."); }
  return false;
}

export default function SpecialGoalAdmin({ goals, metrics, unlocks, now }: Props) {
  const [editing, setEditing] = useState<string | "neu" | null>(null);
  const [busy, setBusy] = useState(false);
  const { confirm, ConfirmDialogElement } = useConfirm();
  const router = useRouter();
  const act = async (method: string, body: object, ok: string) => {
    setBusy(true);
    const done = await send(method, body);
    setBusy(false);
    if (done) { toast.success(ok); setEditing(null); router.refresh(); }
  };
  const form = (goal?: AdminGoal) => <GoalForm key={goal?.id ?? "neu"} goal={goal} metrics={metrics} unlocks={unlocks} now={now} busy={busy} onCancel={() => setEditing(null)} onSave={(d) => act(goal ? "PATCH" : "POST", { ...d, id: goal?.id }, d.published ? "Gespeichert und veröffentlicht." : "Als Entwurf gespeichert.")} />;
  return (
    <div className="space-y-4">
      {editing === "neu" ? form() : <Button icon={<Plus className="size-4" />} onClick={() => setEditing("neu")}>Neues Special-Ziel</Button>}
      {goals.length === 0 && editing !== "neu" && <EmptyState type="generic" title="Noch kein Special-Ziel" description="Leg das erste an, zum Beispiel: Besiegt ALLY zusammen 100 Mal." />}
      <ul className="space-y-3">
        {goals.map((g) => (
          <li key={g.id}>
            {editing === g.id ? form(g) : (
              <article className="rounded-card border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-bold text-fg">{g.title}</h2>
                    <p className="text-xs text-muted">{g.dates}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[g.status]}`}>{STATUS_NAME[g.status]}</span>
                </div>
                <GoalBar percent={g.percent} label={g.title} className="mt-3 h-2" />
                <p className="mt-2 text-sm text-muted"><b className="font-semibold tabular-nums text-fg">{fmt(g.total)} von {fmt(g.target)}</b> {g.unit}, {g.contributors === 1 ? "1 Mitglied" : `${fmt(g.contributors)} Mitglieder`}</p>
                <p className="text-sm text-muted">Schaltet frei: {g.unlockLabels.join(", ")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={<Pencil className="size-3.5" />} onClick={() => setEditing(g.id)}>Bearbeiten</Button>
                  {g.status === "läuft" && <Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
                    if (await confirm({ title: "Ziel jetzt beenden?", description: `„${g.title}“ endet, ohne dass etwas freigeschaltet wird. Der Stand bleibt sichtbar.`, variant: "danger" })) await act("PATCH", { id: g.id, end: true }, "Ziel beendet.");
                  }}>Beenden</Button>}
                  {g.status !== "geschafft" && <Button size="sm" variant="ghost" disabled={busy} icon={<Trash2 className="size-3.5" />} onClick={async () => {
                    if (await confirm({ title: "Ziel löschen?", description: `„${g.title}“ und alle Beiträge dazu werden gelöscht. Das lässt sich nicht rückgängig machen.`, variant: "danger" })) await act("DELETE", { id: g.id }, "Ziel gelöscht.");
                  }}>Löschen</Button>}
                </div>
              </article>
            )}
          </li>
        ))}
      </ul>
      {ConfirmDialogElement}
    </div>
  );
}

interface FormData { title: string; text: string; metric: string; target: number; unlocks: string[]; start: string; end: string; published: boolean }

function GoalForm({ goal, metrics, unlocks, now, busy, onCancel, onSave }: { goal?: AdminGoal; metrics: Props["metrics"]; unlocks: UnlockOption[]; now: string; busy: boolean; onCancel: () => void; onSave: (d: FormData) => void }) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [text, setText] = useState(goal?.text ?? "");
  const [metric, setMetric] = useState(goal?.metric ?? "kind:helfi");
  const [target, setTarget] = useState(String(goal?.target ?? 100));
  const [picked, setPicked] = useState<string[]>(goal?.unlocks ?? []);
  const [start, setStart] = useState(goal?.start ?? now);
  const [end, setEnd] = useState(goal?.end ?? "");
  // Geschafft: nur noch der Text. Beiträge vorhanden: Was gezählt wird und der Start stehen fest
  const reached = goal?.status === "geschafft", counted = reached || (goal?.total ?? 0) > 0;
  const live = !!goal?.published;
  const unit = metrics.find((m) => m.key === metric)?.unit;
  const save = (published: boolean) => onSave({ title, text, metric, target: Number(target), unlocks: picked, start, end, published });
  const submit = (e: FormEvent) => { e.preventDefault(); save(true); };
  return (
    <form onSubmit={submit} className="space-y-4 rounded-card border border-line-strong bg-surface p-4 sm:p-5">
      <h2 className="font-bold text-fg">{goal ? "Special-Ziel bearbeiten" : "Neues Special-Ziel"}</h2>
      <Input label="Titel" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required placeholder="ALLY braucht einen Neustart" />
      <Textarea label="Beschreibung" hint="Ein, zwei Sätze für die Mitglieder. Kann leer bleiben." value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={3} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-fg">Was zählt?
          <Select size="md" className="h-11 font-normal" value={metric} disabled={counted} onChange={(e) => setMetric(e.target.value)}>{metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select>
        </label>
        <Input label={`Wie oft gemeinsam? (${unit})`} type="number" min={1} step={1} value={target} disabled={reached} onChange={(e) => setTarget(e.target.value)} required />
        <Input label="Start" type="datetime-local" value={start} disabled={counted} onChange={(e) => setStart(e.target.value)} required />
        <Input label="Ende" hint="Leer lassen: Das Ziel läuft, bis es geschafft ist." type="datetime-local" value={end} disabled={reached} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <fieldset disabled={reached} className="space-y-3">
        <legend className="text-sm font-semibold text-fg">Was wird freigeschaltet?</legend>
        {GROUPS.map(([group, name]) => {
          const list = unlocks.filter((u) => u.group === group);
          return list.length > 0 && (
            <div key={group}>
              <p className="mb-1 text-xs font-semibold text-muted">{name}</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {list.map((u) => (
                  <label key={u.key} className="flex min-h-11 items-center gap-2.5 rounded-control border border-line bg-surface-2 px-3 py-1.5 text-sm text-fg">
                    <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={picked.includes(u.key)} onChange={(e) => setPicked(e.target.checked ? [...picked, u.key] : picked.filter((k) => k !== u.key))} />
                    <span>{u.label}{!u.ready && <span className="block text-xs text-muted">Noch nicht in der App</span>}{u.taken && <span className="block text-xs text-success">Schon gemeinsam freigeschaltet</span>}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
        <p className="text-xs text-subtle">„Noch nicht in der App“: Erreicht ihr das Ziel, merkt sich die App die Freischaltung. Die Funktion selbst muss noch gebaut werden. Figuren, Waffen und Gegenstände sind nach dem Ziel für alle frei, auch ohne die eigene Aufgabe.</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>{live ? "Speichern" : "Veröffentlichen"}</Button>
        {!live && <Button type="button" variant="secondary" disabled={busy} onClick={() => save(false)}>Als Entwurf speichern</Button>}
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Abbrechen</Button>
      </div>
      {!live && <p className="text-xs text-subtle">Beim Veröffentlichen bekommen alle Mitglieder eine Nachricht. Liegt der Start in der Zukunft, kommt sie am Morgen nach dem Start.</p>}
    </form>
  );
}
