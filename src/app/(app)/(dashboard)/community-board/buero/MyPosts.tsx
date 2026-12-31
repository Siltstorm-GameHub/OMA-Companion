"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FileText, Pencil, ThumbsUp, Trash2 } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import ReportEditor, { type ReportEditorInitial } from "@/components/community-jobs/ReportEditor";
import { postDisplayTitle } from "@/lib/post-display";
import { reportCategoryLabel } from "@/lib/report-categories";
import { formatBerlinDate, formatBerlinDateTime } from "@/lib/time";
import { isVideoUrl } from "@/lib/upload-limits";

interface MyPost {
  id: string; title: string; bodyMarkdown: string; category: string | null; isDraft: boolean; publishedAt: string; updatedAt: string;
  gameCoverUrl?: string | null; template?: string | null; scheduledAt?: string | null;
  event?: { id: string; title: string } | null;
  media?: { id: string; url: string }[];
  _count: { votes: number; contributions: number; media: number };
}
type Tab = "draft" | "scheduled" | "online";
const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: "draft", label: "Entwürfe", empty: "Keine Entwürfe. Beim Schreiben kannst du jeden Beitrag erst einmal als Entwurf speichern." },
  { key: "scheduled", label: "Geplant", empty: "Nichts geplant. Beim Schreiben kannst du festlegen, wann ein Beitrag erscheinen soll." },
  { key: "online", label: "Online", empty: "Du hast noch nichts veröffentlicht. Teil ein Bild, einen Clip oder erzähl, was los war." },
];
const PAGE = 8;

const tabOf = (p: MyPost): Tab => (!p.isDraft ? "online" : p.scheduledAt ? "scheduled" : "draft");
const ICON_BTN = "grid size-9 place-items-center rounded-control text-subtle transition-colors hover:bg-surface-3";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Etwas ist schiefgelaufen");
  return data as T;
}

/** Eigene Beiträge, getrennt nach Entwurf, geplant und online. "?entwurf=<id>" öffnet einen davon zum Bearbeiten. */
export default function MyPosts() {
  const [items, setItems] = useState<MyPost[] | null>(null);
  const [picked, setPicked] = useState<Tab | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<(ReportEditorInitial & { id: string }) | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { confirm, ConfirmDialogElement } = useConfirm();
  const sectionRef = useRef<HTMLElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams().get("entwurf");

  const reload = useCallback(() => {
    api<{ reports: MyPost[] }>("/api/community-jobs/reports").then(d => setItems(d.reports))
      .catch(() => { setItems(prev => prev ?? []); toast.error("Deine Beiträge konnten nicht geladen werden"); });
  }, []);
  useEffect(reload, [reload]);

  // Sprung aus dem Feed ("Entwürfe"): erst, wenn die Liste steht — die Vorschläge darüber laden nach
  const loaded = items !== null;
  useEffect(() => {
    if (loaded && window.location.hash === "#beitraege") sectionRef.current?.scrollIntoView({ block: "start" });
  }, [loaded]);

  /** Zum Bearbeiten den vollständigen Beitrag (alle Bilder/Clips, Werbe-Felder) laden. */
  const edit = useCallback(async (id: string) => {
    try {
      const d = await api<{ report: ReportEditorInitial & { id: string } }>(`/api/community-jobs/reports/${id}`);
      setEditing(d.report);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Beitrag konnte nicht geladen werden"); }
  }, []);
  useEffect(() => {
    if (!openId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lädt erst und öffnet dann den Editor
    edit(openId);
    router.replace(pathname, { scroll: false });
  }, [openId, edit, router, pathname]);

  async function publish(p: MyPost) {
    setBusy(p.id);
    try {
      await api(`/api/community-jobs/reports/${p.id}/publish`, { method: "POST" });
      toast.success("Dein Beitrag ist online");
      reload();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(null); }
  }
  async function remove(p: MyPost, name: string) {
    const ok = await confirm({
      title: p.isDraft ? "Entwurf löschen?" : "Beitrag löschen?",
      description: p.isDraft ? `„${name}“ wird gelöscht.` : `„${name}“ wird samt Ergänzungen und Bewertungen gelöscht. Bilder und Clips bleiben in der Mediathek.`,
      confirmLabel: "Löschen", variant: "danger",
    });
    if (!ok) return;
    try {
      await api(`/api/community-jobs/reports/${p.id}`, { method: "DELETE" });
      toast.success("Gelöscht");
      reload();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  const count = (t: Tab) => (items ?? []).filter(p => tabOf(p) === t).length;
  const tab: Tab = picked ?? TABS.find(t => count(t.key) > 0)?.key ?? "draft";
  const list = (items ?? []).filter(p => tabOf(p) === tab).sort((a, b) =>
    tab === "scheduled" ? +new Date(a.scheduledAt!) - +new Date(b.scheduledAt!)
      : tab === "draft" ? +new Date(b.updatedAt) - +new Date(a.updatedAt)
      : +new Date(b.publishedAt) - +new Date(a.publishedAt));
  const votes = (items ?? []).reduce((sum, p) => sum + p._count.votes, 0);

  return (
    <section ref={sectionRef} id="beitraege" aria-label="Deine Beiträge" className="scroll-mt-24">
      <SectionHeader title="Deine Beiträge" extra={votes > 0 && (
        <span className="flex items-center gap-1.5 text-xs text-muted"><ThumbsUp className="size-3.5" aria-hidden /> {votes} Daumen bekommen</span>
      )} />
      <div className="mb-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Beiträge filtern">
        {TABS.map(t => (
          <button key={t.key} type="button" aria-pressed={t.key === tab} onClick={() => { setPicked(t.key); setLimit(PAGE); }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
              t.key === tab ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
            }`}>
            {t.label} {count(t.key) > 0 && <span className="tabular-nums opacity-80">{count(t.key)}</span>}
          </button>
        ))}
      </div>

      {items === null ? (
        <div className="h-32 animate-pulse rounded-card border border-line bg-surface" aria-hidden />
      ) : list.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">{TABS.find(t => t.key === tab)!.empty}</p>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-card">
          {list.slice(0, limit).map(p => {
            const name = postDisplayTitle({ title: p.title, bodyMarkdown: p.bodyMarkdown, mediaCount: p._count.media });
            const thumb = p.media?.find(m => !isVideoUrl(m.url))?.url ?? p.gameCoverUrl ?? null;
            const category = p.template ? "Werbung" : reportCategoryLabel(p.category);
            const when = tab === "scheduled" ? `Erscheint ${formatBerlinDateTime(p.scheduledAt!, { dateStyle: "short", timeStyle: "short" })}`
              : tab === "draft" ? `Zuletzt bearbeitet ${formatBerlinDate(p.updatedAt)}` : formatBerlinDate(p.publishedAt);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:flex-nowrap">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-surface-2 text-subtle">
                  {thumb
                    // eslint-disable-next-line @next/next/no-img-element -- kleine Vorschau beliebiger Blob-URLs
                    ? <img src={thumb} alt="" className="size-full object-cover" />
                    : <FileText className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex min-w-0 items-center gap-2">
                    {tab === "online"
                      ? <Link href={`/community-board/report/${p.id}`} className="truncate text-sm font-semibold text-fg hover:text-primary-fg">{name}</Link>
                      : <span className="truncate text-sm font-semibold text-fg">{name}</span>}
                    {category && <Badge className="shrink-0">{category}</Badge>}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {when}
                    {tab === "online" && ` · ${p._count.votes} Daumen`}
                    {tab === "online" && p._count.contributions > 0 && ` · ${p._count.contributions} ${p._count.contributions === 1 ? "Ergänzung" : "Ergänzungen"}`}
                    {p.event && ` · ${p.event.title}`}
                  </p>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  {tab !== "online" && <Button size="sm" variant="outline" loading={busy === p.id} onClick={() => publish(p)}>{tab === "scheduled" ? "Jetzt veröffentlichen" : "Veröffentlichen"}</Button>}
                  {tab === "draft"
                    ? <Button size="sm" variant="secondary" onClick={() => edit(p.id)}>Weiterschreiben</Button>
                    : <button type="button" onClick={() => edit(p.id)} aria-label={`„${name}“ bearbeiten`} title="Bearbeiten" className={`${ICON_BTN} hover:text-fg`}><Pencil className="size-4" /></button>}
                  <button type="button" onClick={() => remove(p, name)} aria-label={`„${name}“ löschen`} title="Löschen" className={`${ICON_BTN} hover:text-danger`}><Trash2 className="size-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > limit && (
        <button type="button" onClick={() => setLimit(l => l + 20)} className="mt-1 min-h-10 text-sm font-semibold text-primary-fg transition-colors hover:text-fg">
          {list.length - limit} weitere anzeigen
        </button>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.isDraft ? "Entwurf bearbeiten" : "Beitrag bearbeiten"} size="lg">
        {editing && <ReportEditor reportId={editing.id} initial={editing} onDone={() => { setEditing(null); reload(); }} />}
      </Modal>
      {ConfirmDialogElement}
    </section>
  );
}
