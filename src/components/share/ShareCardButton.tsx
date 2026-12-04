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
}

/**
 * Teilen-Knopf für Bildkarten (lib/share-card): öffnet eine Vorschau mit Formatwahl (Story/Beitrag).
 * Handy: "Teilen" reicht das Bild als Datei ans Teilen-Menü (Instagram, WhatsApp, Discord …).
 * Überall: Bild speichern und Link kopieren.
 *
 * Das Bild wird schon beim Öffnen geladen: Safari erlaubt navigator.share nur direkt im Klick —
 * ein fetch dazwischen würde den Klick "verbrauchen".
 */
export default function ShareCardButton({ kind, id, params, label = "Teilen", text, variant = "secondary", size = "md", className = "", iconOnly = false, onOpenChange }: Props) {
  const [open, setOpenState] = useState(false);
  const setOpen = (v: boolean) => { setOpenState(v); onOpenChange?.(v); };
  const [format, setFormat] = useState<ShareFormat>("story");
  /** Ergebnis je Abruf (Format + Parameter); "lädt" = es gibt noch kein Ergebnis für den aktuellen Abruf. */
  const [result, setResult] = useState<{ key: string; file: File | null; preview: string | null; canShare: boolean } | null>(null);
  const paramsKey = JSON.stringify(params ?? {});
  const urlRef = useRef<string | null>(null);
  const reqKey = `${kind}|${id}|${format}|${paramsKey}`;
  const current = result?.key === reqKey ? result : null;
  const loading = open && !current;
  const failed = !!current && !current.file;
  const file = current?.file ?? null;
  const preview = current?.preview ?? result?.preview ?? null;
  const canShareFiles = current?.canShare ?? false;

  const link = typeof window === "undefined" ? "" : window.location.origin + withShareRef(shareTargetPath(kind, id), kind);
  const fileName = `oma-${kind}-${format}.png`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch(shareImageUrl(kind, id, format, JSON.parse(paramsKey)))
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        if (cancelled) return;
        const f = new File([blob], fileName, { type: "image/png" });
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        setResult({ key: reqKey, file: f, preview: urlRef.current, canShare: typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }) });
      })
      .catch(() => { if (!cancelled) setResult({ key: reqKey, file: null, preview: null, canShare: false }); });
    return () => { cancelled = true; };
  }, [open, kind, id, format, paramsKey, fileName, reqKey]);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const shareText = text ? `${text} ${link}` : link;

  const doShare = useCallback(async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: shareText });
      track(kind, id, "share");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast.error("Teilen hat nicht geklappt – speichere das Bild und lade es selbst hoch.");
    }
  }, [file, shareText, kind, id]);

  const doDownload = useCallback(() => {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview; a.download = fileName; a.click();
    track(kind, id, "download");
  }, [preview, fileName, kind, id]);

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

          <div className="relative mx-auto w-full max-w-[17rem] overflow-hidden rounded-2xl border border-line bg-surface-2"
            style={{ aspectRatio: `${f.width} / ${f.height}` }}>
            {preview && !failed && (
              // eslint-disable-next-line @next/next/no-img-element -- lokales Blob-Bild
              <img src={preview} alt="Vorschau der Bildkarte" className={`size-full object-cover transition-opacity ${loading ? "opacity-40" : ""}`} />
            )}
            {loading && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>}
            {failed && !loading && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">Das Bild konnte nicht erstellt werden.</p>}
          </div>

          <div className="flex flex-col gap-2">
            {canShareFiles && (
              <button type="button" onClick={doShare} disabled={!file} className={buttonClasses("primary", "md", "w-full justify-center")}>
                <Share className="size-4" /> Teilen …
              </button>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={doDownload} disabled={!preview || loading}
                className={buttonClasses(canShareFiles ? "secondary" : "primary", "md", "flex-1 justify-center")}>
                <Download className="size-4" /> Bild speichern
              </button>
              <button type="button" onClick={doCopy} className={buttonClasses("secondary", "md", "flex-1 justify-center")}>
                <Copy className="size-4" /> Link kopieren
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-subtle">
            {canShareFiles ? "Wähle im Teilen-Menü z. B. Instagram, WhatsApp oder Discord." : "Bild speichern und in Instagram, WhatsApp oder Discord hochladen."}
            {" "}In Instagram-Storys kannst du den kopierten Link als Link-Sticker einfügen – der QR-Code auf dem Bild führt auch hin.
          </p>
        </div>
      </Modal>
    </>
  );
}
