"use client";

// "Jetzt in Arbeit" auf /funktionen — vom Team gepflegt (RoadmapItem mit Status PLANNED).
// "Fertig" nimmt den Punkt aus der Liste und benachrichtigt alle, die ihm folgen; was sich geändert hat,
// steht danach im Änderungsprotokoll (lib/funktionen/changelog.ts).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, BellOff, Check, Clock, Pencil, Plus, Trash2 } from "@/components/icons";
import { Button, Card, FIELD_CLASSES, Modal } from "@/components/ui";
import { FEATURES, featureBySlug } from "@/lib/funktionen/catalog";
import { FeatureIcon } from "./ui";

export interface WorkItem {
  id: string;
  title: string;
  description: string | null;
  feature: string | null;
  since: string;
  following: boolean;
  followers: number;
}

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data;
}

export default function WorkInProgress({ items, isTeam, feature }: { items: WorkItem[]; isTeam: boolean; feature?: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<WorkItem | "new" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (items.length === 0 && !isTeam) return null;

  async function run(id: string, fn: () => Promise<unknown>, ok?: string) {
    setBusy(id);
    try { await fn(); if (ok) toast.success(ok); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(null); }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-bold text-fg">Jetzt in Arbeit</h2>
        {isTeam && (
          <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Eintragen
          </Button>
        )}
      </div>
      {items.length === 0 && <p className="text-sm text-muted">Gerade ist nichts eingetragen.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((it) => {
          const f = it.feature ? featureBySlug(it.feature) : undefined;
          return (
            <Card key={it.id} className="flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 size-4 shrink-0 text-warning" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-fg">{it.title}</p>
                  {f && !feature && (
                    <Link href={`/funktionen/${f.slug}`} className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-fg hover:underline">
                      <FeatureIcon name={f.icon} className="size-3" /> {f.title}
                    </Link>
                  )}
                </div>
              </div>
              {it.description && <p className="whitespace-pre-line text-sm text-muted">{it.description}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-subtle">seit {new Date(it.since).toLocaleDateString("de-DE", { day: "numeric", month: "long" })}</span>
                <button
                  disabled={busy === it.id}
                  onClick={() => run(it.id, () => api(`/api/roadmap/items/${it.id}/follow`, "POST", { on: !it.following }),
                    it.following ? undefined : "Du bekommst Bescheid, sobald es fertig ist.")}
                  className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${it.following ? "bg-primary-soft text-primary-fg" : "bg-surface-2 text-muted hover:text-fg"}`}
                >
                  {it.following ? <BellOff className="size-3" /> : <Bell className="size-3" />}
                  {it.following ? "Folgst du" : "Bescheid geben"}
                  {it.followers > 0 && <span className="text-subtle">· {it.followers}</span>}
                </button>
                {isTeam && (
                  <>
                    <button onClick={() => setEditing(it)} className="rounded p-1 text-subtle hover:text-fg" aria-label="Bearbeiten"><Pencil className="size-3.5" /></button>
                    <button disabled={busy === it.id}
                      onClick={() => run(it.id, () => api(`/api/roadmap/items/${it.id}`, "PATCH", { status: "DONE" }), "Erledigt — Folgende werden benachrichtigt.")}
                      className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success hover:bg-success/20">
                      <Check className="size-3" /> Fertig
                    </button>
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {isTeam && editing && (
        <WorkForm item={editing === "new" ? null : editing} defaultFeature={feature} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }} />
      )}
    </section>
  );
}

function WorkForm({ item, defaultFeature, onClose, onSaved }: { item: WorkItem | null; defaultFeature?: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [feature, setFeature] = useState(item?.feature ?? defaultFeature ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const body = { title, description, feature: feature || null };
      if (item) await api(`/api/roadmap/items/${item.id}`, "PATCH", body);
      else await api("/api/roadmap/items", "POST", { ...body, status: "PLANNED" });
      onSaved();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (!item || !window.confirm(`„${item.title}“ löschen?`)) return;
    setSaving(true);
    try { await api(`/api/roadmap/items/${item.id}`, "DELETE"); onSaved(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setSaving(false); }
  }

  return (
    <Modal open onClose={onClose} title={item ? "Eintrag bearbeiten" : "Daran arbeiten wir gerade"}>
      <div className="space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Was entsteht gerade?" className={`${FIELD_CLASSES} py-2`} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={2000}
          placeholder="Ein paar Sätze dazu (optional)" className={`${FIELD_CLASSES} py-2`} />
        <label className="block text-xs font-semibold text-muted">
          Gehört zu
          <select value={feature} onChange={(e) => setFeature(e.target.value)} className={`${FIELD_CLASSES} mt-1 py-2`}>
            <option value="">Neue Funktion / allgemein</option>
            {FEATURES.filter((f) => f.kind === "feature").map((f) => <option key={f.slug} value={f.slug}>{f.title}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-2 pt-1">
          {item && <Button variant="ghost" size="sm" onClick={remove} disabled={saving}><Trash2 className="size-4" /> Löschen</Button>}
          <Button className="ml-auto" variant="secondary" onClick={onClose}>Abbrechen</Button>
          <Button onClick={save} disabled={saving || !title.trim()}>Speichern</Button>
        </div>
      </div>
    </Modal>
  );
}
