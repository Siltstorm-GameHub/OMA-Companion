"use client";
// ============================================
// Roadmap → Neuigkeiten: kleine Meldungen des Teams (Bugfix · Update · Info). Ein, zwei Sätze, optional
// Details (Markdown, aufklappbar) und Screenshots, optional einem Roadmap-Punkt zugeordnet.
// Stehen im Verlauf der Roadmap (RoadmapClient) zwischen den umgesetzten Punkten.
// ============================================

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatBerlinDate } from "@/lib/time";
import {
  ROADMAP_NEWS_BODY_MAX,
  ROADMAP_NEWS_MAX_IMAGES,
  ROADMAP_NEWS_SUMMARY_MAX,
  roadmapNewsKindLabel,
  type RoadmapNewsDTO,
  type RoadmapNewsKind,
} from "@/lib/roadmap-news-shared";
import { buttonClasses } from "@/components/ui/button-styles";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import FileDropZone from "@/components/FileDropZone";
import { IDEA_CATEGORIES } from "@/lib/idea-lifecycle";
import { ChevronDown, Clock, Info, Loader2, Pencil, Plus, Sparkles, Trash2, Upload, Wrench, X } from "@/components/icons";

const FIELD = "w-full rounded-control border border-line bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none";

export const NEWS_KIND_STYLE: Record<RoadmapNewsKind, { icon: typeof Wrench; chip: string; dot: string }> = {
  fix: { icon: Wrench, chip: "bg-danger-soft text-danger", dot: "bg-danger" },
  update: { icon: Sparkles, chip: "bg-primary-soft text-primary-fg", dot: "bg-primary" },
  info: { icon: Info, chip: "bg-surface-3 text-muted", dot: "bg-subtle" },
};

export async function uploadRoadmapImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  body.append("kind", "community-job-asset");
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Upload fehlgeschlagen");
  return data.url;
}

async function api(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data;
}

export function NewsKindChip({ kind }: { kind: RoadmapNewsKind }) {
  const s = NEWS_KIND_STYLE[kind];
  const Icon = s.icon;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.chip}`}>
      <Icon className="size-3" /> {roadmapNewsKindLabel(kind)}
    </span>
  );
}

// ── Eine Meldung im Verlauf ─────────────────────────────────────────────────────
// Nur Kurztext → eine Zeile. Mit Screenshots oder Details → Karte.

export function NewsEntry({ news: n, items, isTeam, isNew, onImage, onShowItem }: {
  news: RoadmapNewsDTO; items: { id: string; title: string }[]; isTeam: boolean; isNew: boolean;
  onImage: (url: string) => void; onShowItem: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const s = NEWS_KIND_STYLE[n.kind];
  const rich = n.imageUrls.length > 0 || !!n.bodyMarkdown;

  async function remove() {
    if (!window.confirm("Diese Neuigkeit löschen?")) return;
    try { await api(`/api/roadmap/news/${n.id}`, { method: "DELETE" }); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  if (editing) {
    return <TimelineItem dot={s.dot} small><NewsForm items={items} initial={n} onClose={() => setEditing(false)} /></TimelineItem>;
  }

  const meta = (
    <>
      {isNew && <span className="shrink-0 rounded-full bg-primary px-1.5 text-xs font-bold text-primary-ink">Neu</span>}
      {n.item && (
        <button type="button" onClick={() => onShowItem(n.item!.id)} title="Auf der Roadmap zeigen"
          className="max-w-[12rem] shrink truncate rounded-full bg-surface-3 px-2 py-0.5 text-xs text-muted hover:text-fg">zu: {n.item.title}</button>
      )}
    </>
  );
  const teamActions = isTeam && (
    <span className="flex shrink-0 items-center">
      <button type="button" onClick={() => setEditing(true)} aria-label="Bearbeiten" title={`Von ${n.author} · bearbeiten`} className="grid size-8 place-items-center rounded-control text-subtle hover:text-fg"><Pencil className="size-3.5" /></button>
      <button type="button" onClick={remove} aria-label="Löschen" className="grid size-8 place-items-center rounded-control text-subtle hover:text-danger"><Trash2 className="size-3.5" /></button>
    </span>
  );
  const date = (
    <time dateTime={n.createdAt} className="shrink-0 tabular-nums text-xs text-subtle">
      {formatBerlinDate(n.createdAt, { day: "2-digit", month: "2-digit" })}
    </time>
  );

  if (!rich) {
    return (
      <TimelineItem id={`news-${n.id}`} dot={s.dot} small>
        <div className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 py-0.5">
          <NewsKindChip kind={n.kind} />
          <MarkdownLite text={n.summary} className="min-w-0 flex-1 basis-56 text-sm text-fg [&_p]:m-0" />
          {meta}
          {date}
          {teamActions}
        </div>
      </TimelineItem>
    );
  }

  return (
    <TimelineItem id={`news-${n.id}`} dot={s.dot} small>
      <article className="rounded-card border border-line bg-surface p-3.5 shadow-card">
        <div className="flex flex-wrap items-center gap-1.5">
          <NewsKindChip kind={n.kind} />
          {meta}
          <span className="ml-auto flex items-center gap-1">{date}{teamActions}</span>
        </div>
        <MarkdownLite text={n.summary} className="mt-1.5 text-sm text-fg" />
        {n.imageUrls.length > 0 && (
          <div className={`mt-2 grid gap-1.5 ${n.imageUrls.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`}>
            {n.imageUrls.map((url) => (
              <button key={url} type="button" onClick={() => onImage(url)} aria-label="Screenshot vergrößern"
                className="block overflow-hidden rounded-control border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
                <img src={url} alt="" loading="lazy" className={`w-full object-cover ${n.imageUrls.length === 1 ? "max-h-52" : "aspect-video"}`} />
              </button>
            ))}
          </div>
        )}
        {n.bodyMarkdown && open && <MarkdownLite text={n.bodyMarkdown} className="mt-2 border-t border-line pt-2 text-sm text-fg/90" />}
        {n.bodyMarkdown && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
            className="-ml-2 mt-1 inline-flex min-h-8 items-center gap-1 rounded-control px-2 text-xs font-semibold text-primary-fg hover:bg-surface-2">
            <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} /> {open ? "Weniger" : "Details"}
          </button>
        )}
      </article>
    </TimelineItem>
  );
}

/** Ein Eintrag auf der Zeitleiste: Punkt auf der Linie links, Inhalt rechts. small = kleiner Punkt (Meldungen) */
export function TimelineItem({ id, dot, small, children }: { id?: string; dot: string; small?: boolean; children: ReactNode }) {
  return (
    <li id={id} className="relative scroll-mt-24 pl-7">
      <span aria-hidden className={`absolute rounded-full ring-4 ring-canvas ${dot} ${small ? "left-[0.3rem] top-3 size-2.5" : "left-0.5 top-3.5 size-3.5"}`} />
      {children}
    </li>
  );
}

// ── Team: "Neuer Eintrag" (ein Formular für alles) / Neuigkeit bearbeiten ─────────
// "In Arbeit" legt einen Roadmap-Punkt an (Folgen, Ideen verknüpfen, Zwischenstände, später "Fertig"),
// Update/Bugfix/Info eine Neuigkeit direkt im Verlauf. Das Team muss den Unterschied nicht kennen.

type FormKind = RoadmapNewsKind | "work";
const FORM_KINDS: { id: FormKind; label: string; hint: string; icon: typeof Wrench; chip: string }[] = [
  { id: "work", label: "In Arbeit", hint: "Daran arbeiten wir gerade", icon: Clock, chip: "bg-warning-soft text-warning" },
  { id: "update", label: "Update", hint: "Neu oder verbessert", icon: Sparkles, chip: NEWS_KIND_STYLE.update.chip },
  { id: "fix", label: "Bugfix", hint: "Fehler behoben", icon: Wrench, chip: NEWS_KIND_STYLE.fix.chip },
  { id: "info", label: "Info", hint: "Hinweis, Wartung, Ankündigung", icon: Info, chip: NEWS_KIND_STYLE.info.chip },
];

export function NewsForm({ items, initial, onClose }: { items: { id: string; title: string }[]; initial?: RoadmapNewsDTO; onClose?: () => void }) {
  const editing = !!initial;
  const [open, setOpen] = useState(editing);
  const [kind, setKind] = useState<FormKind>(initial?.kind ?? "update");
  const [category, setCategory] = useState("app");
  const isWork = kind === "work";
  const kinds = editing ? FORM_KINDS.filter((k) => k.id !== "work") : FORM_KINDS;
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [showBody, setShowBody] = useState(!!initial?.bodyMarkdown);
  const [body, setBody] = useState(initial?.bodyMarkdown ?? "");
  const [images, setImages] = useState<string[]>(initial?.imageUrls ?? []);
  const [itemId, setItemId] = useState(initial?.item?.id ?? "");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  function reset() {
    setSummary(""); setBody(""); setShowBody(false); setImages([]); setItemId("");
  }
  function close() {
    if (editing) onClose?.();
    else { reset(); setOpen(false); }
  }

  async function add(files: FileList | File[] | null) {
    if (!files) return;
    setUploading(true);
    try {
      for (const f of Array.from(files).slice(0, ROADMAP_NEWS_MAX_IMAGES - images.length)) {
        const url = await uploadRoadmapImage(f);
        setImages((cur) => [...cur, url].slice(0, ROADMAP_NEWS_MAX_IMAGES));
      }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Upload fehlgeschlagen"); }
    finally { setUploading(false); }
  }

  async function submit() {
    setBusy(true);
    try {
      if (isWork) {
        // Roadmap-Punkt "in Arbeit"; Screenshots werden seine erste Info (und damit das Vorschaubild)
        const created = (await api("/api/roadmap/items", {
          method: "POST", body: JSON.stringify({ title: summary, description: showBody ? body : "", category, status: "PLANNED" }),
        })) as { id: string };
        if (images.length > 0) {
          await api("/api/roadmap/updates", { method: "POST", body: JSON.stringify({ type: "item", id: created.id, body: "", imageUrls: images }) });
        }
        toast.success("Steht jetzt unter „Jetzt in Arbeit“");
      } else {
        const payload = JSON.stringify({ kind, summary, bodyMarkdown: showBody ? body : "", imageUrls: images, itemId: itemId || null });
        if (editing) await api(`/api/roadmap/news/${initial.id}`, { method: "PATCH", body: payload });
        else await api("/api/roadmap/news", { method: "POST", body: payload });
        toast.success(editing ? "Gespeichert" : "Steht jetzt im Verlauf");
      }
      if (editing) onClose?.();
      else { reset(); setOpen(false); }
      router.refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses("secondary", "md")}>
        <Plus className="size-4" /> Neuer Eintrag
      </button>
    );
  }

  return (
    <FileDropZone onFiles={add} disabled={uploading || images.length >= ROADMAP_NEWS_MAX_IMAGES} label="Screenshots hier ablegen" className="rounded-card">
      <section aria-label={editing ? "Eintrag bearbeiten" : "Neuer Eintrag"}
        className="space-y-2.5 rounded-card border border-primary/40 bg-surface p-3.5 shadow-card">
        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label="Art des Eintrags" className="flex flex-wrap gap-1 rounded-control border border-line bg-surface-2 p-0.5">
            {kinds.map((k) => {
              const Icon = k.icon;
              return (
                <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)} title={k.hint}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-[0.45rem] px-2.5 text-xs font-semibold transition-colors ${
                    kind === k.id ? `${k.chip} shadow-card` : "text-muted hover:text-fg"
                  }`}>
                  <Icon className="size-3.5" /> {k.label}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={close} aria-label="Schließen" className="ml-auto grid size-9 place-items-center rounded-control text-muted hover:text-fg"><X className="size-4" /></button>
        </div>

        <p className="text-xs text-muted">{FORM_KINDS.find((k) => k.id === kind)?.hint}</p>
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={isWork ? 1 : 2}
          maxLength={isWork ? 120 : ROADMAP_NEWS_SUMMARY_MAX} autoFocus={!editing}
          placeholder={isWork ? "Woran arbeitet ihr? z. B. „Neue Eventliste“"
            : kind === "fix" ? "Was wurde behoben? z. B. „Die Eventliste lädt am Handy wieder vollständig.“"
            : kind === "update" ? "Was ist neu oder anders? Ein, zwei Sätze reichen."
            : "Was sollen alle wissen?"}
          className={`${FIELD} resize-y`} aria-label="Kurztext" />

        {showBody ? (
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={ROADMAP_NEWS_BODY_MAX}
            placeholder={isWork ? "Kurz beschreiben (optional) — Zwischenstände postet ihr später über „Infos“ am Eintrag"
              : "Details (optional, aufklappbar) — Markdown: **fett**, Listen mit -, Links …"} className={`${FIELD} resize-y`} aria-label="Details" />
        ) : null}

        {images.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {images.map((url) => (
              <span key={url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
                <img src={url} alt="" className="h-16 w-24 rounded-[0.5rem] object-cover" />
                <button type="button" onClick={() => setImages((cur) => cur.filter((u) => u !== url))} aria-label="Screenshot entfernen"
                  className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-canvas text-muted hover:text-fg"><X className="size-3" /></button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {!showBody && (
            <button type="button" onClick={() => setShowBody(true)} className={buttonClasses("ghost", "sm")}><Plus className="size-3.5" /> Details</button>
          )}
          {images.length < ROADMAP_NEWS_MAX_IMAGES && (
            <label className={`${buttonClasses("ghost", "sm")} cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} Screenshots
              <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(ev) => { add(ev.target.files); ev.target.value = ""; }} />
            </label>
          )}
          {isWork ? (
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategorie"
              className={`${FIELD.replace("w-full ", "")} min-h-9 w-auto py-1 text-xs`}>
              {IDEA_CATEGORIES.filter((c) => c.id !== "event").map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          ) : items.length > 0 && (
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} aria-label="Gehört zu Roadmap-Punkt"
              className={`${FIELD.replace("w-full ", "")} min-h-9 w-auto max-w-[16rem] py-1 text-xs`}>
              <option value="">Kein Roadmap-Punkt</option>
              {items.map((i) => <option key={i.id} value={i.id}>zu: {i.title}</option>)}
            </select>
          )}
          <button type="button" disabled={busy || uploading || !summary.trim()} onClick={submit}
            className={buttonClasses("primary", "sm", "ml-auto")}>{busy ? "Speichert …" : editing ? "Speichern" : "Posten"}</button>
        </div>
        {!editing && (
          <p className="text-xs text-subtle">
            {isWork
              ? "Erscheint unter „Jetzt in Arbeit“. Andere können folgen; seid ihr fertig, klickt am Eintrag auf „Fertig“ — dann wandert er in den Verlauf und alle Folgenden bekommen Bescheid."
              : "Erscheint direkt im Verlauf, ohne Benachrichtigung."}
            {" "}Screenshots kannst du auch hineinziehen oder mit Strg+V einfügen.
          </p>
        )}
      </section>
    </FileDropZone>
  );
}
