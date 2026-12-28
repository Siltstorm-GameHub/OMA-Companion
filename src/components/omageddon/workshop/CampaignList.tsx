"use client";
// OMAgeddon-Workshop — alle Kampagnen und eine neue anlegen

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Pencil, Plus, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { Input } from "@/components/ui/Input";
import { LIMITS, type CampaignLength } from "@/lib/omageddon/campaign";
import type { CampaignStatus } from "@/lib/omageddon/campaigns";
import { send } from "./api";

export interface ListRow { id: string; title: string; status: CampaignStatus; version: number; note: string; /** Wie oft gespielt und geschafft, nur wenn sie schon veröffentlicht war */ stats: string | null }
const STATUS: Record<CampaignStatus, [string, string]> = {
  entwurf: ["Entwurf", "bg-surface-2 text-muted"], offen: ["Veröffentlicht", "bg-success/10 text-success"], zurueckgezogen: ["Zurückgezogen", "bg-surface-2 text-muted"],
};
export function StatusBadge({ status }: { status: CampaignStatus }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[status][1]}`}>{STATUS[status][0]}</span>;
}
export const LENGTHS: [CampaignLength, string, string][] = [["kurz", "Kurz", "5 Wellen, ein Endgegner, bis zu 4 Szenen"], ["lang", "Lang", "10 Wellen, zwei Endgegner, bis zu 7 Szenen"]];

export default function CampaignList({ rows }: { rows: ListRow[] }) {
  const [title, setTitle] = useState("");
  const [length, setLength] = useState<CampaignLength>("kurz");
  const [busy, setBusy] = useState(false);
  const { confirm, ConfirmDialogElement } = useConfirm();
  const router = useRouter();
  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const made = await send<{ id: string }>("POST", { title, length });
    if (made) router.push(`/games/omageddon/workshop/${made.id}`); else setBusy(false);
  };
  const remove = async (r: ListRow) => {
    if (!(await confirm({ title: "Entwurf löschen?", description: `„${r.title}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`, variant: "danger" }))) return;
    if (await send("DELETE", { id: r.id })) { toast.success("Entwurf gelöscht."); router.refresh(); }
  };
  return (
    <div className="space-y-5">
      <form onSubmit={create} className="space-y-4 rounded-card border border-line-strong bg-surface p-4 sm:p-5">
        <h2 className="font-bold text-fg">Neue Kampagne</h2>
        <Input label="Titel" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} minLength={3} required placeholder="Das Finale von Rocket League" />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-fg">Länge (kannst du später ändern)</legend>
          <LengthChoice value={length} onChange={setLength} />
        </fieldset>
        <Button type="submit" loading={busy} icon={<Plus className="size-4" />}>Anlegen</Button>
      </form>
      {rows.length === 0 && <EmptyState type="generic" title="Noch keine Kampagne" description="Leg oben die erste an. Gegner und Räume sind schon vorausgewählt, du kannst gleich mit der Geschichte anfangen." />}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="font-bold text-fg [overflow-wrap:anywhere]">{r.title}</h2><p className="text-xs text-muted">{r.note}</p>{r.stats && <p className="mt-1.5 text-sm text-fg">{r.stats}</p>}</div>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/games/omageddon/workshop/${r.id}`} aria-label={`„${r.title}“ bearbeiten`} className={buttonClasses("secondary", "sm")}><Pencil className="size-3.5" /> Bearbeiten</Link>
              {r.version === 0 && <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => void remove(r)}>Löschen</Button>}
            </div>
          </li>
        ))}
      </ul>
      {ConfirmDialogElement}
    </div>
  );
}

export function LengthChoice({ value, onChange }: { value: CampaignLength; onChange: (l: CampaignLength) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {LENGTHS.map(([id, name, text]) => (
        <label key={id} className={`flex min-h-11 cursor-pointer items-start gap-2.5 rounded-control border px-3 py-2 text-sm ${value === id ? "border-primary bg-primary-soft" : "border-line bg-surface-2"}`}>
          <input type="radio" name="laenge" className="mt-0.5 size-4 shrink-0 accent-primary" checked={value === id} onChange={() => onChange(id)} />
          <span><b className="block font-semibold text-fg">{name}</b><span className="text-muted">{text}</span></span>
        </label>
      ))}
    </div>
  );
}
