"use client";
import { useEffect, useRef, useState } from "react";
import { uploadPresigned } from "@vercel/blob/client";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, ImagePlus, Pencil, Trash2, Upload, X, Check } from "@/components/icons";
import FileIcon from "@/components/hub/FileIcon";
import { extractExeIcon, isPeFileName, readImageSize } from "@/lib/exe-icon";
import {
  HUB_DOWNLOAD_CATEGORIES,
  HUB_DOWNLOAD_MAX_BYTES,
  HUB_DOWNLOAD_PREFIX,
  formatBytes,
  imageFormatLabel,
  isImageMime,
  optimizedImageUrl,
  sanitizeFileName,
  type HubDownloadCategory,
  type HubDownloadDTO,
} from "@/lib/hub-downloads";

type Item = HubDownloadDTO;

function toItem(raw: Item & { createdAt: string | Date }): Item {
  return { ...raw, createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date(raw.createdAt).toISOString() };
}

/** Datei oder Icon in den Hub-Ordner hochladen (vorab signierte URL, siehe /api/admin/hub-downloads/upload). */
async function uploadToHub(body: Blob, fileName: string, contentType: string, onProgress?: (p: number) => void) {
  return uploadPresigned(`${HUB_DOWNLOAD_PREFIX}${crypto.randomUUID()}/${sanitizeFileName(fileName)}`, body, {
    access: "public",
    handleUploadUrl: "/api/admin/hub-downloads/upload",
    contentType,
    multipart: body.size > 20 * 1024 * 1024,
    onUploadProgress: onProgress ? (p) => onProgress(p.percentage) : undefined,
  });
}

function titleFromFileName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
}

export default function AdminDownloadsClient({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState<Item[]>(initial);

  // Upload-Formular
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<HubDownloadCategory>("wallpaper");
  const [version, setVersion] = useState("");
  const [published, setPublished] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  /** Icon für den neuen Eintrag: automatisch aus der .exe gelesen oder selbst gewählt */
  const [icon, setIcon] = useState<{ blob: Blob; url: string; auto: boolean } | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const editIconInputRef = useRef<HTMLInputElement>(null);
  const [iconBusyId, setIconBusyId] = useState<string | null>(null);

  // Vorschau-URL des Icons wieder freigeben
  useEffect(() => () => { if (icon) URL.revokeObjectURL(icon.url); }, [icon]);

  // Ältere Hintergrundbilder ohne Maße: einmalig im Browser auslesen und nachtragen
  // (fürs Abzeichen "3840 × 2160 · Desktop" auf der Downloads-Seite)
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const item of initial) {
        if (!alive) return;
        if (!isImageMime(item.mimeType) || item.imageWidth) continue;
        const size = await readImageSize(item.fileUrl);
        if (!size || !alive) continue;
        const res = await fetch(`/api/admin/hub-downloads/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageWidth: size.width, imageHeight: size.height }),
        });
        if (res.ok && alive) {
          const updated = toItem(await res.json());
          setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
        }
      }
    })();
    return () => { alive = false; };
  }, [initial]);

  // Bearbeiten / Löschen
  const [editId, setEditId] = useState<string | null>(null);
  const [edit, setEdit] = useState({ title: "", description: "", category: "other" as HubDownloadCategory, version: "" });
  const [deleteItem, setDeleteItem] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState(false);

  function setIconBlob(blob: Blob | null, auto: boolean) {
    setIcon(blob ? { blob, url: URL.createObjectURL(blob), auto } : null);
  }

  async function pickFile(f: File | null) {
    setFile(f);
    setIconBlob(null, true);
    setImageSize(null);
    if (!f) return;
    if (f.size > HUB_DOWNLOAD_MAX_BYTES) {
      toast.error(`Datei ist zu groß (max. ${formatBytes(HUB_DOWNLOAD_MAX_BYTES)})`);
      setFile(null);
      return;
    }
    if (!title) setTitle(titleFromFileName(f.name));
    setCategory(f.type.startsWith("image/") ? "wallpaper" : /\.(exe|msi|dmg|apk|zip|7z|rar)$/i.test(f.name) ? "setup" : "other");
    if (f.type.startsWith("image/")) {
      setImageSize(await readImageSize(f));
    } else if (isPeFileName(f.name)) {
      const extracted = await extractExeIcon(f);
      if (extracted) setIconBlob(extracted, true);
    }
  }

  function pickIconImage(f: File | null | undefined): File | null {
    if (!f) return null;
    if (!f.type.startsWith("image/")) { toast.error("Bitte ein Bild als Icon wählen"); return null; }
    if (f.size > 2 * 1024 * 1024) { toast.error("Icon ist zu groß (max. 2 MB)"); return null; }
    return f;
  }

  /** Icon eines bestehenden Eintrags ersetzen (null = entfernen). */
  async function changeIcon(item: Item, f: File | null) {
    setIconBusyId(item.id);
    try {
      const iconUrl = f ? (await uploadToHub(f, `icon-${f.name}`, f.type)).url : null;
      await patch(item.id, { iconUrl });
    } catch {
      toast.error("Icon konnte nicht gespeichert werden");
    } finally {
      setIconBusyId(null);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !title.trim()) return;
    const contentType = file.type || "application/octet-stream";
    setProgress(0);
    try {
      const iconUrl = icon && !isImageMime(contentType) ? (await uploadToHub(icon.blob, "icon.png", "image/png")).url : null;
      const blob = await uploadToHub(file, file.name, contentType, setProgress);
      const res = await fetch("/api/admin/hub-downloads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          category,
          version: version.trim() || null,
          fileUrl: blob.url,
          fileName: file.name,
          fileSize: file.size,
          mimeType: contentType,
          imageWidth: imageSize?.width ?? null,
          imageHeight: imageSize?.height ?? null,
          iconUrl,
          published,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Speichern fehlgeschlagen");
      const created = toItem(await res.json());
      setItems((prev) => [created, ...prev]);
      toast.success("Download hinzugefügt");
      setFile(null); setTitle(""); setDescription(""); setVersion("");
      setIconBlob(null, true); setImageSize(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      // Der SDK verschluckt die Antwort unserer Route — die genaue Ursache steht im Server-Log
      toast.error(
        /presigned URL/i.test(msg)
          ? "Upload-Freigabe fehlgeschlagen. Details stehen im Server-Log ([hub-downloads upload])."
          : /too large|size/i.test(msg)
            ? `Datei ist zu groß (max. ${formatBytes(HUB_DOWNLOAD_MAX_BYTES)})`
            : /content type/i.test(msg)
              ? "Dieser Dateityp ist nicht erlaubt"
              : msg || "Upload fehlgeschlagen",
      );
    } finally {
      setProgress(null);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    const res = await fetch(`/api/admin/hub-downloads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) { toast.error("Speichern fehlgeschlagen"); return null; }
    const updated = toItem(await res.json());
    setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  }

  async function move(item: Item, dir: -1 | 1) {
    const siblings = items.filter((i) => i.category === item.category).sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
    const idx = siblings.findIndex((i) => i.id === item.id);
    const other = siblings[idx + dir];
    if (!other) return;
    // Reihenfolge normalisieren, dann die beiden tauschen
    const order = siblings.map((s) => s.id);
    [order[idx], order[idx + dir]] = [order[idx + dir], order[idx]];
    await Promise.all(order.map((id, i) => {
      const cur = siblings.find((s) => s.id === id)!;
      return cur.sortOrder === i ? null : patch(id, { sortOrder: i });
    }));
  }

  async function confirmDelete() {
    if (!deleteItem) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/hub-downloads/${deleteItem.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) { toast.error("Löschen fehlgeschlagen"); return; }
    setItems((prev) => prev.filter((i) => i.id !== deleteItem.id));
    toast.success("Download gelöscht");
    setDeleteItem(null);
  }

  const uploading = progress !== null;

  return (
    <div className="space-y-8">
      <Card>
        <form onSubmit={handleUpload} className="space-y-4">
          <h2 className="font-bold text-fg">Neue Datei hochladen</h2>

          <label
            className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line-strong bg-surface-2 p-4 text-center hover:border-primary"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0] ?? null); }}
          >
            <Upload className="size-6 text-primary" />
            {file ? (
              <span className="text-sm text-fg">
                <strong>{file.name}</strong> · {formatBytes(file.size)}
              </span>
            ) : (
              <span className="text-sm text-muted">Datei auswählen oder hierher ziehen (max. {formatBytes(HUB_DOWNLOAD_MAX_BYTES)})</span>
            )}
            <input ref={fileRef} type="file" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Titel" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-fg">Kategorie</span>
              <Select size="md" className="h-11" value={category} onChange={(e) => setCategory(e.target.value as HubDownloadCategory)}>
                {HUB_DOWNLOAD_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </Select>
            </div>
          </div>
          <Textarea label="Beschreibung (optional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Version (optional)" placeholder="z. B. 1.2.0" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={40} />
            <label className="flex items-center gap-2 self-end pb-3 text-sm text-fg">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
              Sofort sichtbar
            </label>
          </div>

          {file && !file.type.startsWith("image/") && (
            <div className="flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface-2 p-3">
              <FileIcon iconUrl={icon?.url ?? null} fileName={file.name} size={48} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-fg">Icon</p>
                <p className="text-xs text-subtle">
                  {icon ? (icon.auto ? "Automatisch aus der Datei gelesen" : "Eigenes Icon") : "Kein Icon gefunden, es wird die Dateiendung angezeigt"}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" icon={<ImagePlus className="size-4" />} onClick={() => iconInputRef.current?.click()}>
                Eigenes Icon
              </Button>
              {icon && (
                <Button type="button" size="sm" variant="ghost" aria-label="Icon entfernen" onClick={() => setIconBlob(null, false)}>
                  <X className="size-4" />
                </Button>
              )}
              <input ref={iconInputRef} type="file" accept="image/*" className="sr-only"
                onChange={(e) => { const f = pickIconImage(e.target.files?.[0]); if (f) setIconBlob(f, false); e.target.value = ""; }} />
            </div>
          )}
          {file && imageSize && (
            <p className="text-xs text-subtle">
              Bild: {imageFormatLabel(imageSize.width, imageSize.height)?.size} · {imageFormatLabel(imageSize.width, imageSize.height)?.device}
            </p>
          )}

          {uploading && (
            <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          )}

          <Button type="submit" loading={uploading} disabled={!file || !title.trim()} icon={<Upload className="size-4" />}>
            {uploading ? `Lädt hoch … ${Math.round(progress ?? 0)} %` : "Hochladen"}
          </Button>
        </form>
      </Card>

      {HUB_DOWNLOAD_CATEGORIES.map((cat) => {
        const list = items
          .filter((i) => i.category === cat.key)
          .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
        return (
          <section key={cat.key} className="space-y-3">
            <h2 className="font-bold text-fg">{cat.label} <span className="text-sm font-normal text-subtle">({list.length})</span></h2>
            {list.length === 0 ? (
              <p className="text-sm text-subtle">Noch nichts hochgeladen.</p>
            ) : (
              <ul className="space-y-2">
                {list.map((item, idx) => (
                  <li key={item.id}>
                    <Card padded={false} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
                      {isImageMime(item.mimeType) ? (
                        <div className="size-16 shrink-0 overflow-hidden rounded-control bg-surface-2">
                          {/* eslint-disable-next-line @next/next/no-img-element -- verkleinerte Vorschau über den Bildoptimierer */}
                          <img src={optimizedImageUrl(item.fileUrl, 640)} alt="" className="size-full object-cover" loading="lazy" />
                        </div>
                      ) : (
                        <div className="relative shrink-0">
                          <FileIcon iconUrl={item.iconUrl} fileName={item.fileName} size={64} />
                          {editId === item.id && (
                            <div className="mt-1 flex gap-1">
                              <button type="button" disabled={iconBusyId === item.id} onClick={() => editIconInputRef.current?.click()}
                                className="text-[11px] font-semibold text-primary hover:underline disabled:opacity-50">
                                {iconBusyId === item.id ? "Lädt …" : "Ändern"}
                              </button>
                              {item.iconUrl && (
                                <button type="button" disabled={iconBusyId === item.id} onClick={() => changeIcon(item, null)}
                                  className="text-[11px] font-semibold text-danger hover:underline disabled:opacity-50">
                                  Entfernen
                                </button>
                              )}
                              <input ref={editIconInputRef} type="file" accept="image/*" className="sr-only"
                                onChange={(e) => { const f = pickIconImage(e.target.files?.[0]); if (f) changeIcon(item, f); e.target.value = ""; }} />
                            </div>
                          )}
                        </div>
                      )}

                      {editId === item.id ? (
                        <div className="grid flex-1 gap-2 sm:grid-cols-2">
                          <Input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} aria-label="Titel" />
                          <Select size="md" className="h-11" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as HubDownloadCategory })}>
                            {HUB_DOWNLOAD_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                          </Select>
                          <Input value={edit.version} placeholder="Version" onChange={(e) => setEdit({ ...edit, version: e.target.value })} aria-label="Version" />
                          <Input value={edit.description} placeholder="Beschreibung" onChange={(e) => setEdit({ ...edit, description: e.target.value })} aria-label="Beschreibung" />
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-fg">{item.title}</span>
                            {item.version && <Badge>v{item.version}</Badge>}
                            {!item.published && <Badge tone="warning">Versteckt</Badge>}
                          </div>
                          <p className="truncate text-xs text-subtle">
                            {item.fileName} · {formatBytes(item.fileSize)}
                            {item.imageWidth && item.imageHeight ? ` · ${item.imageWidth} × ${item.imageHeight}` : ""}
                            {` · ${item.downloadCount}× heruntergeladen`}
                          </p>
                          {item.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{item.description}</p>}
                        </div>
                      )}

                      <div className="flex shrink-0 flex-wrap items-center gap-1">
                        {editId === item.id ? (
                          <>
                            <Button size="sm" icon={<Check className="size-4" />} onClick={async () => {
                              if (!edit.title.trim()) return;
                              if (await patch(item.id, { title: edit.title, description: edit.description || null, category: edit.category, version: edit.version || null })) setEditId(null);
                            }}>Speichern</Button>
                            <Button size="sm" variant="ghost" aria-label="Abbrechen" onClick={() => setEditId(null)}><X className="size-4" /></Button>
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="ghost" aria-label="Nach oben" disabled={idx === 0} onClick={() => move(item, -1)}><ArrowUp className="size-4" /></Button>
                            <Button size="sm" variant="ghost" aria-label="Nach unten" disabled={idx === list.length - 1} onClick={() => move(item, 1)}><ArrowDown className="size-4" /></Button>
                            <Button size="sm" variant="ghost" aria-label={item.published ? "Verstecken" : "Veröffentlichen"} title={item.published ? "Verstecken" : "Veröffentlichen"}
                              onClick={() => patch(item.id, { published: !item.published })}>
                              {item.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                            </Button>
                            <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" aria-label="Datei öffnen" title="Datei öffnen"
                              className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg">
                              <Download className="size-4" />
                            </a>
                            <Button size="sm" variant="ghost" aria-label="Bearbeiten" onClick={() => {
                              setEditId(item.id);
                              setEdit({ title: item.title, description: item.description ?? "", category: item.category as HubDownloadCategory, version: item.version ?? "" });
                            }}><Pencil className="size-4" /></Button>
                            <Button size="sm" variant="ghost" aria-label="Löschen" onClick={() => setDeleteItem(item)}><Trash2 className="size-4 text-danger" /></Button>
                          </>
                        )}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <ConfirmDialog
        open={!!deleteItem}
        onOpenChange={(o) => { if (!o) setDeleteItem(null); }}
        title="Download löschen?"
        description={deleteItem ? `„${deleteItem.title}“ und die Datei im Speicher werden endgültig entfernt.` : undefined}
        confirmLabel="Löschen"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
