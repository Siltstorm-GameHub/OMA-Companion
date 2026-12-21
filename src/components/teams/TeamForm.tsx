"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save, Trash2 } from "@/components/icons";
import IconPicker from "@/components/IconPicker";
import ImageUploadField from "@/components/ImageUploadField";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { TEAM_DESCRIPTION_MAX, TEAM_JOIN_MODES, TEAM_NAME_MAX, type TeamJoinMode } from "@/lib/teams-shared";
import { teamRequest } from "./team-api";

export type TeamFormValues = { name: string; game: string; description: string; icon: string; joinMode: TeamJoinMode; coverImageUrl?: string };

/** Team gründen (ohne teamId) bzw. Teamdaten bearbeiten (Captain, mit teamId). */
export default function TeamForm({ teamId, initial }: { teamId?: string; initial?: TeamFormValues }) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [v, setV] = useState<TeamFormValues>(initial ?? { name: "", game: "", description: "", icon: "", joinMode: "request" });
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof TeamFormValues>(k: K, value: TeamFormValues[K]) => setV(prev => ({ ...prev, [k]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.name.trim()) return;
    setSaving(true);
    const res = await teamRequest<{ id?: string }>(teamId ? `/api/teams/${teamId}` : "/api/teams", teamId ? "PATCH" : "POST", v);
    setSaving(false);
    if (!res) return;
    if (teamId) { toast.success("Gespeichert"); router.refresh(); }
    else { toast.success("Team gegründet"); router.push(`/teams/${res.id}`); }
  }

  async function dissolve() {
    if (!teamId) return;
    if (!(await confirm({
      title: "Team auflösen",
      description: `„${initial?.name}“ wirklich auflösen? Alle Mitglieder werden entfernt. Events des Teams bleiben bestehen, sind danach aber für alle offen.`,
      variant: "danger",
    }))) return;
    setSaving(true);
    const res = await teamRequest(`/api/teams/${teamId}`, "DELETE");
    setSaving(false);
    if (res) { toast.success("Team aufgelöst"); router.push("/teams"); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {ConfirmDialogElement}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Name" value={v.name} maxLength={TEAM_NAME_MAX} required onChange={e => set("name", e.target.value)} />
        <Input label="Spiel (optional)" value={v.game} maxLength={80} placeholder="z. B. Rocket League" onChange={e => set("game", e.target.value)} />
      </div>
      <Textarea label="Beschreibung (optional)" value={v.description} maxLength={TEAM_DESCRIPTION_MAX} rows={3}
        hint="Wer ihr seid und wen ihr sucht." onChange={e => set("description", e.target.value)} />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-fg">Symbol</span>
        <IconPicker value={v.icon} onChange={icon => set("icon", icon)} />
      </div>
      {teamId && (
        <ImageUploadField kind="team-cover" label="Cover (optional)" value={v.coverImageUrl ?? ""} previewAspect="4/1"
          hint="Breites Bild, wird oben auf der Teamseite und auf der Teamkarte gezeigt."
          onChange={url => set("coverImageUrl", url)} />
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg mb-1.5">Beitritt</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TEAM_JOIN_MODES.map(m => (
            <label key={m.value}
              className={`flex cursor-pointer flex-col gap-1 rounded-control border px-3 py-2.5 transition-colors ${
                v.joinMode === m.value ? "border-primary bg-primary/10" : "border-line bg-surface-2 hover:border-line-strong"}`}>
              <span className="flex items-center gap-2 text-sm font-semibold text-fg">
                <input type="radio" name="joinMode" value={m.value} checked={v.joinMode === m.value}
                  onChange={() => set("joinMode", m.value)} className="accent-[var(--color-primary)]" />
                {m.label}
              </span>
              <span className="text-xs text-subtle">{m.desc}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Button type="submit" loading={saving} disabled={!v.name.trim()} icon={<Save className="size-4" />}>
          {teamId ? "Speichern" : "Team gründen"}
        </Button>
        {teamId && (
          <Button type="button" variant="danger" size="sm" disabled={saving} onClick={dissolve} icon={<Trash2 className="size-3.5" />}>
            Team auflösen
          </Button>
        )}
      </div>
    </form>
  );
}
