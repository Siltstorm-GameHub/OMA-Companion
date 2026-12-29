"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { Eye, EyeOff } from "@/components/icons";
import ScaledSlide from "@/components/news/ScaledSlide";
import { NEWS_FORMATS, type NewsFormat, type NewsPerson, type NewsSlide } from "@/lib/news/types";
import { applyEdits, canHaveImage, LOCKED_SLIDES, PICK_PEOPLE_SLIDES } from "@/lib/stories/story-slides";
import { STORY_LOOKS, type StoryLook } from "@/lib/stories/looks";
import { STORY_PEOPLE_MAX, STORY_TEXT_MAX, STORY_TITLE_MAX, STORY_WIDE, type SlideEdit, type StoryEdits } from "@/lib/stories/types";
import StoryExport from "./StoryExport";

const FORMATS: { key: NewsFormat; label: string }[] = [
  { key: "portrait", label: "9:16" }, { key: "post", label: "4:5" }, { key: "landscape", label: "16:9" },
];

/** Ab dieser Größe wird schon im Browser verkleinert (Upload-Grenze 4 MB, Handyfotos liegen oft darüber) */
const SHRINK_ABOVE = 3_500_000;

async function shrink(file: File): Promise<Blob> {
  if (file.size <= SHRINK_ABOVE) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Bild konnte nicht verkleinert werden"))), "image/jpeg", 0.9));
}

/**
 * Editor einer OMA Story: Folie wählen, Look, Bild, Text und Zahlen anpassen, ausblenden, veröffentlichen, exportieren.
 * Leere Felder bedeuten: Text aus der Vorlage, der sich mit den Daten mitändert.
 */
export default function StoryEditor({ slug, template, initialEdits, initialPublished, members, notes }: {
  slug: string;
  /** Folien ohne Anpassungen */
  template: NewsSlide[];
  initialEdits: StoryEdits;
  initialPublished: boolean;
  /** Mitglieder, die zugestimmt haben */
  members: NewsPerson[];
  notes: string[];
}) {
  const router = useRouter();
  const [edits, setEdits] = useState(initialEdits);
  const [saved, setSaved] = useState(initialEdits);
  const [published, setPublished] = useState(initialPublished);
  const [saving, setSaving] = useState<"save" | "publish" | null>(null);
  const [key, setKey] = useState(template[0].key);
  const [uploading, setUploading] = useState(false);
  const [format, setFormat] = useState<NewsFormat>("portrait");

  const people = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);
  const all = useMemo(() => applyEdits(template, edits, people, { withHidden: true }), [template, edits, people]);
  const savedSlides = useMemo(() => applyEdits(template, saved, people), [template, saved, people]);
  const dirty = JSON.stringify(edits) !== JSON.stringify(saved);

  const base = template.find(s => s.key === key) ?? template[0];
  const current = all.find(s => s.key === base.key)!;
  const edit = edits[base.key] ?? {};
  const isHidden = (k: string) => !!edits[k]?.hidden;
  const size = NEWS_FORMATS[format];
  const storyLook: StoryLook = edits[STORY_WIDE]?.look ?? "klassisch";
  const storyLookInfo = STORY_LOOKS.find(l => l.id === storyLook)!;

  function change(patch: Partial<SlideEdit>, k = base.key) {
    setEdits(prev => {
      const next: SlideEdit = { ...prev[k], ...patch };
      if (!next.title) delete next.title;
      if (!next.text) delete next.text;
      if (!next.hidden) delete next.hidden;
      if (!next.look) delete next.look;
      if (!next.image) delete next.image;
      if (!next.people?.length) delete next.people;
      if (next.stats && Object.keys(next.stats).length === 0) delete next.stats;
      const { [k]: _old, ...rest } = prev;
      void _old;
      return Object.keys(next).length > 0 ? { ...rest, [k]: next } : rest;
    });
  }

  function changeStat(label: string, raw: string) {
    const stats = { ...edit.stats };
    const n = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(n) || n < 0) delete stats[label]; else stats[label] = Math.round(n);
    change({ stats });
  }

  async function uploadImage(file: File) {
    const target = base.key;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", await shrink(file), file.name);
      form.append("kind", "story-image");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) throw new Error(data?.error ?? "Hochladen fehlgeschlagen");
      change({ image: data.url }, target);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Hochladen fehlgeschlagen");
    } finally {
      setUploading(false);
    }
  }

  async function patch(body: { edits?: StoryEdits; published?: boolean }, what: "save" | "publish"): Promise<boolean> {
    setSaving(what);
    try {
      const res = await fetch(`/api/admin/stories/${slug}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Speichern fehlgeschlagen");
      router.refresh();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
      return false;
    } finally {
      setSaving(null);
    }
  }

  async function save() {
    if (await patch({ edits }, "save")) { setSaved(edits); toast.success("Gespeichert"); }
  }

  async function togglePublished() {
    // Beim Veröffentlichen offene Änderungen mitspeichern — sonst geht eine ältere Fassung online
    const next = !published;
    if (await patch(next ? { edits, published: true } : { published: false }, "publish")) {
      if (next) setSaved(edits);
      setPublished(next);
      toast.success(next ? "Die Story steht jetzt auf „Wer wir sind“" : "Die Story ist wieder nur für Admins sichtbar");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={saving === "save"} disabled={!dirty || !!saving || uploading}>Speichern</Button>
        <Button variant="secondary" onClick={togglePublished} loading={saving === "publish"} disabled={!!saving || uploading}>
          {published ? "Zurückziehen" : "In der App veröffentlichen"}
        </Button>
        <p className="text-sm text-muted">
          {dirty ? "Änderungen noch nicht gespeichert" : published
            ? <>Öffentlich unter <Link href={`/wir/${slug}`} className="underline underline-offset-2 hover:text-fg">/wir/{slug}</Link></>
            : "Entwurf, nur für Admins sichtbar"}
        </p>
      </div>

      <ul className="space-y-1.5 rounded-card border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-fg">
        {notes.map(n => <li key={n}>{n}</li>)}
      </ul>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg">Look der Story</legend>
        <div className="flex flex-wrap gap-2">
          {STORY_LOOKS.map(l => (
            <button key={l.id} type="button" aria-pressed={storyLook === l.id} onClick={() => change({ look: l.id === "klassisch" ? undefined : l.id }, STORY_WIDE)}
              className={`min-h-11 rounded-control border px-4 text-sm font-semibold ${storyLook === l.id ? "border-primary bg-primary-soft text-primary-fg" : "border-line bg-surface-2 text-fg hover:border-primary/50"}`}>
              {l.name}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">{storyLookInfo.fits}</p>
      </fieldset>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,20rem)]">
        <ol aria-label="Folien" className="h-fit divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {all.map((s, i) => (
            <li key={s.key} className={`flex items-center ${s.key === base.key ? "bg-primary-soft" : ""}`}>
              <button type="button" onClick={() => setKey(s.key)} aria-current={s.key === base.key ? "true" : undefined}
                className={`min-h-12 min-w-0 flex-1 px-3 py-2 text-left ${isHidden(s.key) ? "opacity-50" : ""}`}>
                <span className="block text-xs text-muted">Folie {i + 1}</span>
                <span className="block truncate text-sm font-semibold text-fg">{s.title}</span>
              </button>
              {!LOCKED_SLIDES.has(s.key) && (
                <button type="button" onClick={() => change({ hidden: !isHidden(s.key) }, s.key)} aria-pressed={!isHidden(s.key)}
                  aria-label={isHidden(s.key) ? `Folie „${s.title}“ einblenden` : `Folie „${s.title}“ ausblenden`}
                  className="grid size-11 shrink-0 place-items-center text-muted hover:text-fg">
                  {isHidden(s.key) ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              )}
            </li>
          ))}
        </ol>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-fg">Überschrift</span>
            <input className={`${FIELD_CLASSES} min-h-11`} value={edit.title ?? ""} placeholder={base.title} maxLength={STORY_TITLE_MAX}
              onChange={e => change({ title: e.target.value })} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-fg">Text</span>
            <textarea className={`${FIELD_CLASSES} py-2.5`} rows={4} value={edit.text ?? ""} placeholder={base.text ?? "Kein Text"} maxLength={STORY_TEXT_MAX}
              onChange={e => change({ text: e.target.value })} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-fg">Look dieser Folie</span>
            <select className={`${FIELD_CLASSES} min-h-11`} value={edit.look ?? ""} onChange={e => change({ look: (e.target.value || undefined) as StoryLook | undefined })}>
              <option value="">Wie die Story ({storyLookInfo.name})</option>
              {STORY_LOOKS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          {canHaveImage(current) && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-fg">Eigenes Bild</legend>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-surface-2 px-4 text-sm font-semibold text-fg focus-within:border-primary hover:border-primary/50 ${uploading ? "pointer-events-none opacity-50" : ""}`}>
                  {uploading ? "Lädt hoch …" : edit.image ? "Bild ersetzen" : "Bild hochladen"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading}
                    onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadImage(f); }} />
                </label>
                {edit.image && <Button variant="secondary" onClick={() => change({ image: undefined })} disabled={uploading}>Bild entfernen</Button>}
              </div>
              <p className="text-xs text-muted">Sind auf dem Bild Personen oder Namen zu erkennen, brauchst du vorher ihr Okay. Das gilt auch für Namen in Screenshots.</p>
            </fieldset>
          )}
          {base.stats && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-fg">Zahlen</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {base.stats.map(s => (
                  <label key={s.label} className="block space-y-1">
                    <span className="text-xs text-muted">{s.label}</span>
                    <input type="number" min={0} inputMode="numeric" className={`${FIELD_CLASSES} min-h-11`} value={edit.stats?.[s.label] ?? ""} placeholder={String(s.value)}
                      onChange={e => changeStat(s.label, e.target.value)} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {PICK_PEOPLE_SLIDES.has(base.key) && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-fg">Gründer zeigen</legend>
              {members.length === 0 ? (
                <p className="text-sm text-muted">Hier erscheinen Mitglieder, sobald sie im Profil unter Einstellungen → Teilen zugestimmt haben.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {members.map(m => {
                    const chosen = edit.people ?? [];
                    const on = chosen.includes(m.id);
                    return (
                      <button key={m.id} type="button" aria-pressed={on} disabled={!on && chosen.length >= STORY_PEOPLE_MAX}
                        onClick={() => change({ people: on ? chosen.filter(x => x !== m.id) : [...chosen, m.id] })}
                        className={`min-h-10 rounded-control border px-3 text-sm font-semibold disabled:opacity-40 ${on ? "border-primary bg-primary-soft text-primary-fg" : "border-line bg-surface-2 text-fg hover:border-primary/50"}`}>
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          )}
          <p className="text-xs text-muted">Leere Felder übernehmen den grauen Vorschlag. Er ändert sich mit den Daten der App.</p>
        </div>

        <div className="space-y-3">
          <div role="radiogroup" aria-label="Format der Vorschau" className="flex w-fit gap-1 rounded-control border border-line bg-surface-2 p-1">
            {FORMATS.map(f => (
              <button key={f.key} type="button" role="radio" aria-checked={format === f.key} onClick={() => setFormat(f.key)}
                className={`min-h-9 rounded-control px-3 text-sm font-semibold ${format === f.key ? "bg-primary text-primary-ink" : "text-muted hover:text-fg"}`}>{f.label}</button>
            ))}
          </div>
          <div className={`overflow-hidden rounded-card border border-line ${isHidden(base.key) ? "opacity-50" : ""}`} style={{ aspectRatio: `${size.width} / ${size.height}` }}>
            <ScaledSlide slide={current} format={format} animate={false} showCta className="relative size-full" />
          </div>
        </div>
      </div>

      <StoryExport slug={slug} slides={savedSlides} blocked={dirty} />
    </div>
  );
}
