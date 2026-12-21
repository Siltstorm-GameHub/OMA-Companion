"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ui/button-styles";
import type { ButtonSize, ButtonVariant } from "@/components/ui/Button";
import { Copy, Download, Loader2, Share } from "@/components/icons";
import {
  shareImageUrl, shareTargetPath, withShareRef, SHARE_FORMATS,
  type ShareAction, type ShareFormat, type ShareKind,
} from "@/lib/share-card/kinds";

function track(kind: ShareKind, targetId: string, action: ShareAction) {
  void fetch("/api/share/track", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ kind, targetId, action }),
  }).catch(() => {});
}

interface Props {
  kind:     ShareKind;
  id:       string;
  /** Zusätzliche Kartenparameter (z.B. { e: eventId } beim Wanderpokal, { y: "2025" } beim Jahr). */
  params?:  Record<string, string>;
  /** Knopftext; Standard "Teilen". */
  label?:   string;
  /** Text, der beim Teilen mitgeht (WhatsApp, Discord …). Der Link wird angehängt. */
  text?:    string;
  variant?: ButtonVariant;
  size?:    ButtonSize;
  className?: string;
  /** Nur Symbol (Text als Screenreader-Label). */
  iconOnly?: boolean;
  /** Meldet Öffnen/Schließen der Vorschau (z. B. damit der Story-Modus pausiert). */
  onOpenChange?: (open: boolean) => void;
  /** Weitere Bilder derselben Karte (z. B. Seite 2 "Umfrage" beim Ergebnis): je Seite Name + Zusatzparameter.
   *  Geteilt bzw. gespeichert werden dann alle Bilder zusammen (Instagram-Story mit mehreren Bildern). */
  extraPages?: { label: string; params: Record<string, string> }[];
  /** Name der ersten Seite, wenn es weitere gibt. */
  firstPageLabel?: string;
}

type Loaded = { key: string; files: (File | null)[]; previews: (string | null)[]; canShare: boolean };

/**
 * Teilen-Knopf für Bildkarten (lib/share-card): öffnet eine Vorschau mit Formatwahl (Story/Beitrag).
 * Handy: "Teilen" reicht das Bild als Datei ans Teilen-Menü (Instagram, WhatsApp, Discord …).
 * Überall: Bild speichern und Link kopieren.
 *
 * Das Bild wird schon beim Öffnen geladen: Safari erlaubt navigator.share nur direkt im Klick —
 * ein fetch dazwischen würde den Klick "verbrauchen".
 */
export default function ShareCardButton({ kind, id, params, label = "Teilen", text, variant = "secondary", size = "md", className = "", iconOnly = false, onOpenChange, extraPages, firstPageLabel = "Seite 1" }: Props) {
  const [open, setOpenState] = useState(false);
  const setOpen = (v: boolean) => { setOpenState(v); onOpenChange?.(v); };
  const [format, setFormat] = useState<ShareFormat>("story");
  const [page, setPage] = useState(0);
  /** Ergebnis je Abruf (Format + Parameter); "lädt" = es gibt noch kein Ergebnis für den aktuellen Abruf. */
  const [result, setResult] = useState<Loaded | null>(null);
  const pagesKey = JSON.stringify([params ?? {}, ...(extraPages ?? []).map(p => ({ ...(params ?? {}), ...p.params }))]);
  const pageLabels = [firstPageLabel, ...(extraPages ?? []).map(p => p.label)];
  const multi = pageLabels.length > 1;
  const urlsRef = useRef<string[]>([]);
  const reqKey = `${kind}|${id}|${format}|${pagesKey}`;
  const current = result?.key === reqKey ? result : null;
  const loading = open && !current;
  const files = (current?.files ?? []).filter((f): f is File => !!f);
  const failed = !!current && !current.files[0];
  const preview = current?.previews[page] ?? result?.previews[page] ?? null;
  const pageFailed = !!current && !current.files[page];
  const canShareFiles = current?.canShare ?? false;

  const link = typeof window === "undefined" ? "" : window.location.origin + withShareRef(shareTargetPath(kind, id), kind);
  const fileName = (i: number) => `oma-${kind}-${format}${multi ? `-${i + 1}` : ""}.png`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const all = JSON.parse(pagesKey) as Record<string, string>[];
    Promise.all(all.map((p, i) => fetch(shareImageUrl(kind, id, format, p))
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        return { file: new File([blob], `oma-${kind}-${format}${all.length > 1 ? `-${i + 1}` : ""}.png`, { type: "image/png" }), blob };
      })
      .catch(() => null)))
      .then(loaded => {
        if (cancelled) return;
        urlsRef.current.forEach(u => URL.revokeObjectURL(u));
        urlsRef.current = [];
        const previews = loaded.map(l => {
          if (!l) return null;
          const u = URL.createObjectURL(l.blob);
          urlsRef.current.push(u);
          return u;
        });
        const ok = loaded.flatMap(l => l ? [l.file] : []);
        setResult({
          key: reqKey, files: loaded.map(l => l?.file ?? null), previews,
          canShare: ok.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files: ok }),
        });
      });
    return () => { cancelled = true; };
  }, [open, kind, id, format, pagesKey, reqKey]);

  useEffect(() => () => { urlsRef.current.forEach(u => URL.revokeObjectURL(u)); }, []);

  const shareText = text ? `${text} ${link}` : link;

  const doShare = useCallback(async () => {
    if (files.length === 0) return;
    try {
      await navigator.share({ files, text: shareText });
      track(kind, id, "share");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast.error("Teilen hat nicht geklappt – speichere das Bild und lade es selbst hoch.");
    }
  }, [files, shareText, kind, id]);

  const doDownload = () => {
    const previews = current?.previews ?? [];
    previews.forEach((u, i) => {
      if (!u) return;
      // Kurz versetzt, sonst lassen manche Browser nur den ersten Download zu.
      setTimeout(() => { const a = document.createElement("a"); a.href = u; a.download = fileName(i); a.click(); }, i * 400);
    });
    if (previews.some(Boolean)) track(kind, id, "download");
  };

  const doCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Link kopiert");
      track(kind, id, "copy");
    } catch {
      toast.error("Kopieren nicht möglich");
    }
  }, [shareText, kind, id]);

  const f = SHARE_FORMATS[format];

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
        className={buttonClasses(variant, size, className)}>
        <Share className="size-4 shrink-0" />
        {!iconOnly && <span>{label}</span>}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Bild zum Teilen" size="md">
        <div className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="Format" className="flex gap-1 self-center rounded-full border border-line bg-surface-2 p-1">
            {(["story", "post"] as const).map(k => (
              <button key={k} type="button" role="radio" aria-checked={format === k} onClick={() => setFormat(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${format === k ? "bg-primary text-white" : "text-muted hover:text-fg"}`}>
                {SHARE_FORMATS[k].label}
                <span className="ml-1 text-xs opacity-70">{k === "story" ? "9:16" : "4:5"}</span>
              </button>
            ))}
          </div>

          {multi && (
            <div role="tablist" aria-label="Bild" className="flex flex-wrap justify-center gap-2">
              {pageLabels.map((l, i) => (
                <button key={i} type="button" role="tab" aria-selected={page === i} onClick={() => setPage(i)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${page === i ? "border-primary bg-primary/15 text-fg" : "border-line text-muted hover:text-fg"}`}>
                  {i + 1} · {l}
                </button>
              ))}
            </div>
          )}

          <div className="relative mx-auto w-full max-w-[17rem] overflow-hidden rounded-2xl border border-line bg-surface-2"
            style={{ aspectRatio: `${f.width} / ${f.height}` }}>
            {preview && !pageFailed && (
              // eslint-disable-next-line @next/next/no-img-element -- lokales Blob-Bild
              <img src={preview} alt="Vorschau der Bildkarte" className={`size-full object-cover transition-opacity ${loading ? "opacity-40" : ""}`} />
            )}
            {loading && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>}
            {pageFailed && !loading && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">Das Bild konnte nicht erstellt werden.</p>}
          </div>

          <div className="flex flex-col gap-2">
            {canShareFiles && (
              <button type="button" onClick={doShare} disabled={files.length === 0} className={buttonClasses("primary", "md", "w-full justify-center")}>
                <Share className="size-4" /> {files.length > 1 ? `${files.length} Bilder teilen …` : "Teilen …"}
              </button>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={doDownload} disabled={failed || loading}
                className={buttonClasses(canShareFiles ? "secondary" : "primary", "md", "flex-1 justify-center")}>
                <Download className="size-4" /> {files.length > 1 ? "Bilder speichern" : "Bild speichern"}
              </button>
              <button type="button" onClick={doCopy} className={buttonClasses("secondary", "md", "flex-1 justify-center")}>
                <Copy className="size-4" /> Link kopieren
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-subtle">
            {multi && "Alle Bilder gehen zusammen raus – in Instagram wird daraus eine Story mit mehreren Bildern. "}
            {canShareFiles ? "Wähle im Teilen-Menü z. B. Instagram, WhatsApp oder Discord." : "Bild speichern und in Instagram, WhatsApp oder Discord hochladen."}
            {" "}In Instagram-Storys kannst du den kopierten Link als Link-Sticker einfügen – der QR-Code auf dem Bild führt auch hin.
          </p>
        </div>
      </Modal>
    </>
  );
}
