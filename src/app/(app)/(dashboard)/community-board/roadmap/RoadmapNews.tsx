"use client";
// ============================================
// Roadmap → Neuigkeiten: kleine Meldungen des Teams (Bugfix · Update · Info). Ein, zwei Sätze, optional
// Details (Markdown, aufklappbar) und Screenshots, optional einem Roadmap-Punkt zugeordnet.
// Verlauf nach Monaten, Filter nach Art. Das Team postet, bearbeitet und löscht direkt im Verlauf.
// ============================================

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatBerlinDate } from "@/lib/time";
import {
  newsMonthKey,
  ROADMAP_NEWS_BODY_MAX,
  ROADMAP_NEWS_KINDS,
  ROADMAP_NEWS_MAX_IMAGES,
  ROADMAP_NEWS_SUMMARY_MAX,
  roadmapNewsKindLabel,
  type RoadmapNewsDTO,
  type RoadmapNewsKind,
} from "@/lib/roadmap-news-shared";
import { buttonClasses } from "@/components/ui/button-styles";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import FileDropZone from "@/components/FileDropZone";
import { ChevronDown, Info, Loader2, Pencil, Plus, Sparkles, Trash2, Upload, Wrench, X } from "@/components/icons";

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

export default function RoadmapNews({ news, items, isTeam, isNew, onShowItem }: {
  news: RoadmapNewsDTO[];
  /** Team-Punkte der Roadmap, denen eine Meldung zugeordnet werden kann */
  items: { id: string; title: string }[];
  isTeam: boolean;
  isNew: (iso: string) => boolean;
  /** "zu: Punkt" angeklickt → aufs Board wechseln und dorthin springen */
  onShowItem: (id: string) => void;
}) {
  const [kind, setKind] = useState<RoadmapNewsKind | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const visible = kind ? news.filter((n) => n.kind === kind) : news;

  // Nach Monaten gruppieren (news ist schon absteigend sortiert)
  const months: { key: string; rows: RoadmapNewsDTO[] }[] = [];
  for (const n of visible) {
    const key = newsMonthKey(n.createdAt);
    const last = months[months.length - 1];
    if (last?.key === key) last.rows.push(n);
    else months.push({ key, rows: [n] });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {isTeam && <NewsForm items={items} />}

      {news.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nach Art filtern">
          {[{ id: null, plural: "Alle" } as { id: RoadmapNewsKind | null; plural: string }, ...ROADMAP_NEWS_KINDS].map((k) => {
            const n = k.id ? news.filter((x) => x.kind === k.id).length : news.length;
            if (k.id && n === 0) return null;
            return (
              <button key={k.id ?? "all"} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  kind === k.id ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:text-fg"
                }`}>
                {k.plural} <span className="text-xs tabular-nums text-subtle">{n}</span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-subtle">
          {isTeam ? "Noch keine Neuigkeiten — die erste oben eintragen." : "Noch keine Neuigkeiten."}
        </p>
      ) : (
        months.map((m) => (
          <section key={m.key} aria-label={m.key} className="space-y-2">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-widest text-subtle">{m.key}</h2>
            <ol className="relative space-y-2 before:absolute before:bottom-3 before:left-[1.05rem] before:top-3 before:w-px before:bg-line">
              {m.rows.map((n) => (
                <NewsEntry key={n.id} news={n} items={items} isTeam={isTeam} isNew={isNew(n.createdAt)} onImage={setViewer} onShowItem={onShowItem} />
              ))}
            </ol>
          </section>
        ))
      )}

      {viewer && (
        <div role="dialog" aria-modal="true" aria-label="Screenshot" onClick={() => setViewer(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/95 p-4">
          <button type="button" onClick={() => setViewer(null)} aria-label="Schließen" className="absolute right-3 top-3 grid size-11 place-items-center rounded-control text-muted hover:text-fg"><X className="size-5" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
          <img src={viewer} alt="" className="max-h-full max-w-full rounded-control object-contain" />
        </div>
      )}
    </div>
  );
}

// ── Eine Meldung ──────────────────────────────────────────────────────────────

function NewsEntry({ news: n, items, isTeam, isNew, onImage, onShowItem }: {
  news: RoadmapNewsDTO; items: { id: string; title: string }[]; isTeam: boolean; isNew: boolean;
  onImage: (url: string) => void; onShowItem: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const s = NEWS_KIND_STYLE[n.kind];
  const Icon = s.icon;

  async function remove() {
    if (!window.confirm("Diese Neuigkeit löschen?")) return;
    try { await api(`/api/roadmap/news/${n.id}`, { method: "DELETE" }); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  if (editing) {
    return <li className="relative pl-10"><NewsForm items={items} initial={n} onClose={() => setEditing(false)} /></li>;
  }

  return (
    <li id={`news-${n.id}`} className="relative scroll-mt-24 pl-10">
      <span className={`absolute left-1.5 top-3 grid size-7 place-items-center rounded-full ring-4 ring-canvas ${s.chip}`} aria-hidden>
        <Icon className="size-3.5" />
      </span>
      <article className="rounded-card border border-line bg-surface p-3.5 shadow-card">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <NewsKindChip kind={n.kind} />
          {isNew && <span className="rounded-full bg-primary px-2 py-0.5 font-bold text-primary-ink">Neu</span>}
          {n.item && (
            <button type="button" onClick={() => onShowItem(n.item!.id)} title="Auf der Roadmap zeigen"
              className="max-w-full truncate rounded-full bg-surface-3 px-2 py-0.5 text-muted hover:text-fg">zu: {n.item.title}</button>
          )}
          <time dateTime={n.createdAt} className="ml-auto tabular-nums text-subtle">
            {formatBerlinDate(n.createdAt, { day: "2-digit", month: "2-digit", year: "numeric" })}
          </time>
        </div>
        <MarkdownLite text={n.summary} className="mt-1.5 text-sm text-fg" />

        {n.imageUrls.length > 0 && (
          <div className={`mt-2 grid gap-1.5 ${n.imageUrls.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`}>
            {n.imageUrls.map((url) => (
              <button key={url} type="button" onClick={() => onImage(url)} aria-label="Screenshot vergrößern"
                className="block overflow-hidden rounded-control border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
                <img src={url} alt="" loading="lazy" className={`w-full object-cover ${n.imageUrls.length === 1 ? "max-h-64" : "aspect-video"}`} />
              </button>
            ))}
          </div>
        )}

        {n.bodyMarkdown && open && (
          <MarkdownLite text={n.bodyMarkdown} className="mt-2 border-t border-line pt-2 text-sm text-fg/90" />
        )}

        {(n.bodyMarkdown || isTeam) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {n.bodyMarkdown && (
              <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
                className="-ml-2 inline-flex min-h-8 items-center gap-1 rounded-control px-2 text-xs font-semibold text-primary-fg hover:bg-surface-2">
                <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} /> {open ? "Weniger" : "Details"}
              </button>
            )}
            {isTeam && (
              <span className="ml-auto flex items-center gap-0.5">
                <span className="mr-1 text-xs text-subtle">{n.author}</span>
                <button type="button" onClick={() => setEditing(true)} aria-label="Bearbeiten" className="grid size-8 place-items-center rounded-control text-subtle hover:text-fg"><Pencil className="size-3.5" /></button>
                <button type="button" onClick={remove} aria-label="Löschen" className="grid size-8 place-items-center rounded-control text-subtle hover:text-danger"><Trash2 className="size-3.5" /></button>
              </span>
            )}
          </div>
        )}
      </article>
    </li>
  );
}

// ── Team: Neuigkeit posten / bearbeiten ──────────────────────────────────────

function NewsForm({ items, initial, onClose }: { items: { id: string; title: string }[]; initial?: RoadmapNewsDTO; onClose?: () => void }) {
  const editing = !!initial;
  const [open, setOpen] = useState(editing);
  const [kind, setKind] = useState<RoadmapNewsKind>(initial?.kind ?? "fix");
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
      const payload = JSON.stringify({ kind, summary, bodyMarkdown: showBody ? body : "", imageUrls: images, itemId: itemId || null });
      if (editing) await api(`/api/roadmap/news/${initial.id}`, { method: "PATCH", body: payload });
      else await api("/api/roadmap/news", { method: "POST", body: payload });
      toast.success(editing ? "Gespeichert" : "Neuigkeit veröffentlicht");
      if (editing) onClose?.();
      else reset();
      router.refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses("secondary", "md")}>
        <Plus className="size-4" /> Team: Neuigkeit posten
      </button>
    );
  }

  return (
    <FileDropZone onFiles={add} disabled={uploading || images.length >= ROADMAP_NEWS_MAX_IMAGES} label="Screenshots hier ablegen" className="rounded-card">
      <section aria-label={editing ? "Neuigkeit bearbeiten" : "Neuigkeit posten"}
        className="space-y-2.5 rounded-card border border-primary/40 bg-surface p-3.5 shadow-card">
        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label="Art" className="flex gap-1 rounded-control border border-line bg-surface-2 p-0.5">
            {ROADMAP_NEWS_KINDS.map((k) => {
              const Icon = NEWS_KIND_STYLE[k.id].icon;
              return (
                <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-[0.45rem] px-2.5 text-xs font-semibold transition-colors ${
                    kind === k.id ? `${NEWS_KIND_STYLE[k.id].chip} shadow-card` : "text-muted hover:text-fg"
                  }`}>
                  <Icon className="size-3.5" /> {k.label}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={close} aria-label="Schließen" className="ml-auto grid size-9 place-items-center rounded-control text-muted hover:text-fg"><X className="size-4" /></button>
        </div>

        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} maxLength={ROADMAP_NEWS_SUMMARY_MAX} autoFocus={!editing}
          placeholder={kind === "fix" ? "Was wurde behoben? z. B. „Die Eventliste lädt am Handy wieder vollständig.“"
            : kind === "update" ? "Was ist neu oder anders? Ein, zwei Sätze reichen."
            : "Was sollen alle wissen?"}
          className={`${FIELD} resize-y`} aria-label="Kurztext" />

        {showBody ? (
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={ROADMAP_NEWS_BODY_MAX}
            placeholder="Details (optional, aufklappbar) — Markdown: **fett**, Listen mit -, Links …" className={`${FIELD} resize-y`} aria-label="Details" />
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
          {items.length > 0 && (
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} aria-label="Gehört zu Roadmap-Punkt"
              className={`${FIELD} min-h-9 w-auto max-w-[16rem] py-1 text-xs`}>
              <option value="">Kein Roadmap-Punkt</option>
              {items.map((i) => <option key={i.id} value={i.id}>zu: {i.title}</option>)}
            </select>
          )}
          <button type="button" disabled={busy || uploading || !summary.trim()} onClick={submit}
            className={buttonClasses("primary", "sm", "ml-auto")}>{busy ? "Speichert …" : editing ? "Speichern" : "Posten"}</button>
        </div>
        {!editing && <p className="text-xs text-subtle">Screenshots kannst du auch hineinziehen oder mit Strg+V einfügen. Neuigkeiten schicken keine Benachrichtigung.</p>}
      </section>
    </FileDropZone>
  );
}
