"use client";
// Werkzeuge fürs Team (Serverwarte und Admins) auf der Gameserver-Seite: Server anlegen und je Server-Karte
// Bewerbungen, Bearbeiten, Online-Status und Löschen. Mitglieder sehen davon nichts, die API prüft die Rolle.
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Users } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import ServerForm, { EMPTY_FORM, formFromServer, formToPayload, type ServerFormState } from "./ServerForm";

export type ManagedServer = {
  id: string; name: string; game: string; description: string | null; joinInstructions: string | null;
  host: string; port: string | null; password: string | null; maxSlots: number;
  isOnline: boolean; openAccess: boolean; pendingCount: number;
};

/** Ruft die Server-API auf; bei Fehler Toast mit der Meldung des Servers. */
async function request<T>(url: string, method: string, body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method,
      ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) { toast.error(data?.error ?? "Das hat nicht geklappt"); return null; }
    return data as T;
  } catch {
    toast.error("Keine Verbindung, bitte erneut versuchen");
    return null;
  }
}

export function NewServer() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ServerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function create() {
    setSaving(true);
    const created = await request<{ name: string }>("/api/admin/servers", "POST", formToPayload(form));
    setSaving(false);
    if (!created) return;
    toast.success(`${created.name} angelegt`);
    setForm(EMPTY_FORM);
    setOpen(false);
    router.refresh();
  }

  if (!open) return <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setOpen(true)}>Server anlegen</Button>;
  return (
    <section aria-labelledby="neuer-server" className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="neuer-server" className="text-base font-extrabold text-fg">Server anlegen</h2>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Abbrechen</Button>
      </div>
      <ServerForm value={form} onChange={setForm} variant="create" submitLabel="Server anlegen"
        submitIcon={<Plus className="size-3.5" />} saving={saving} onSubmit={create} />
    </section>
  );
}

export function ServerTeamBar({ server }: { server: ManagedServer }) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [form, setForm] = useState<ServerFormState | null>(null);
  const [busy, setBusy] = useState<"save" | "online" | "delete" | null>(null);

  async function save() {
    if (!form) return;
    setBusy("save");
    const ok = await request(`/api/admin/servers/${server.id}`, "PUT", formToPayload(form));
    setBusy(null);
    if (ok) { toast.success("Gespeichert"); setForm(null); router.refresh(); }
  }

  // Der Schalter bestimmt nur, ob der Server für alle als online oder offline angezeigt wird
  async function toggleOnline() {
    setBusy("online");
    const ok = await request(`/api/admin/servers/${server.id}`, "PUT", { isOnline: !server.isOnline });
    setBusy(null);
    if (ok) { toast.success(`${server.name} wird jetzt als ${server.isOnline ? "offline" : "online"} angezeigt`); router.refresh(); }
  }

  async function remove() {
    if (!(await confirm({ title: "Server löschen", description: `${server.name} wirklich löschen? Alle Bewerbungen werden mitgelöscht.`, variant: "danger" }))) return;
    setBusy("delete");
    const ok = await request(`/api/admin/servers/${server.id}`, "DELETE");
    setBusy(null);
    if (ok) { toast.success("Server gelöscht"); router.refresh(); }
  }

  return (
    <div className="space-y-3 border-t border-line pt-3">
      {ConfirmDialogElement}
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/servers/${server.id}/bewerbungen`} className={buttonClasses(server.pendingCount > 0 ? "primary" : "secondary", "sm")}>
          <Users className="size-3.5" /> {server.pendingCount > 0 ? `${server.pendingCount} offene ${server.pendingCount === 1 ? "Bewerbung" : "Bewerbungen"}` : "Bewerbungen"}
        </Link>
        <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} aria-expanded={!!form}
          onClick={() => setForm(form ? null : formFromServer(server))}>{form ? "Schließen" : "Bearbeiten"}</Button>
        <Button size="sm" variant="ghost" loading={busy === "online"} disabled={!!busy} onClick={toggleOnline}>
          {server.isOnline ? "Offline schalten" : "Online schalten"}
        </Button>
        <Button size="sm" variant="ghost" disabled={!!busy} onClick={remove} aria-label={`${server.name} löschen`} title="Löschen" icon={<Trash2 className="size-3.5" />} />
      </div>
      {!server.joinInstructions?.trim() && !form && <p className="text-xs text-warning">Es fehlt noch eine Anleitung zum Beitreten.</p>}
      {form && (
        <ServerForm value={form} onChange={next => setForm(f => (f ? (typeof next === "function" ? next(f) : next) : f))}
          variant="edit" submitLabel="Speichern" saving={busy === "save"} onSubmit={save} />
      )}
    </div>
  );
}
