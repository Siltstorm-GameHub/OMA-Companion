"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ui/button-styles";
import type { ButtonSize, ButtonVariant } from "@/components/ui/Button";
import { Check, Copy, Download, Loader2, Share } from "@/components/icons";
import {
  shareImageUrl, shareTargetPath, withShareRef, SHARE_FORMATS,
  type ShareAction, type ShareFormat, type ShareKind, type SharePagesResponse,
} from "@/lib/share-card/kinds";
import ReelPanel, { type ReelItem } from "./ReelPanel";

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
  /** Event und Reihe: Zusatzfolien (Zahlen, Bestwerte, Verlauf …) beim Öffnen abfragen und auswählen lassen. */
  choosePages?: boolean;
}

type Page = { label: string; params: Record<string, string>; on: boolean };
/** Fertiges Bild je Adresse; null = konnte nicht erstellt werden */
type Images = Record<string, { file: File; preview: string } | null>;

/**
 * Teilen-Knopf für Bildkarten (lib/share-card): öffnet eine Vorschau mit Formatwahl (Story/Beitrag).
 * Handy: "Teilen" reicht das Bild als Datei ans Teilen-Menü (Instagram, WhatsApp, Discord …).
 * Überall: Bild speichern und Link kopieren.
 *
 * Mit choosePages lassen sich weitere Bilder dazunehmen; dieselbe Auswahl geht auch als Reel (ein Video),
 * bei Reihen mit animiertem Verlauf.
 *
 * Die Bilder werden schon vor dem Klick auf "Teilen" geladen: Safari erlaubt navigator.share nur direkt im Klick —
 * ein fetch dazwischen würde den Klick "verbrauchen".
 */
export default function ShareCardButton({ kind, id, params, label = "Teilen", text, variant = "secondary", size = "md", className = "", iconOnly = false, onOpenChange, extraPages, firstPageLabel = "Seite 1", choosePages = false }: Props) {
  const [open, setOpenState] = useState(false);
  const [format, setFormat] = useState<ShareFormat>("story");
  const [view, setView] = useState(0);
  const [mode, setMode] = useState<"bilder" | "video">("bilder");
  const [recording, setRecording] = useState(false);
  const [jump, setJump] = useState<{ id: string; n: number } | null>(null);
  /** Antwort auf choosePages; null = noch nicht da */
  const [offer, setOffer] = useState<SharePagesResponse | null>(null);
  /** An- und abgewählte Bilder (Abweichungen von der Vorauswahl), je Bildparameter */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [images, setImages] = useState<Images>({});
  /** Schon angefragte Adressen und ihre Vorschau-URLs; wird beim Schließen geleert */
  const requested = useRef(new Map<string, string | null>());

  const release = () => {
    requested.current.forEach(u => { if (u) URL.revokeObjectURL(u); });
    requested.current = new Map();
  };
  const setOpen = (v: boolean) => {
    if (!v) { release(); setImages({}); setOffer(null); setPicked({}); setView(0); setMode("bilder"); setRecording(false); setJump(null); }
    setOpenState(v);
    onOpenChange?.(v);
  };

  const fixed: Page[] = [
    { label: firstPageLabel, params: params ?? {}, on: true },
    ...(extraPages ?? []).map(p => ({ label: p.label, params: { ...(params ?? {}), ...p.params }, on: true })),
  ];
  // Ohne Antwort (Fehler) bleibt die bisherige Karte
  const pages: Page[] = offer && offer.pages.length > 0 ? offer.pages.map(p => ({ ...p, params: { ...(params ?? {}), ...p.params } })) : fixed;
  const waiting = choosePages && !offer;
  const multi = !waiting && pages.length > 1;
  const page = Math.min(view, pages.length - 1);
  const urlOf = (p: Page) => shareImageUrl(kind, id, format, p.params);
  const idOf = (p: Page) => JSON.stringify(p.params);
  /** Im Reel läuft der Verlauf als Animation statt als Folie */
  const isRace = (p: Page) => mode === "video" && !!offer?.race && p.params.p === "verlauf";
  /** Der Verlauf endet mit der Tabelle, die Hauptkarte wäre im Reel also doppelt */
  const isRepeat = (p: Page) => mode === "video" && !!offer?.race && !p.params.p;
  const isOn = (p: Page) => picked[idOf(p)] ?? (isRace(p) || (p.on && !isRepeat(p)));
  const chosen = pages.filter(isOn);

  // Reel: erst der Weg, dann das Ergebnis. Vor dem Verlauf steht eine Titelfolie, wenn noch Folien folgen.
  const slides = chosen.filter(p => !isRace(p));
  const racing = slides.length < chosen.length;
  const openerUrl = racing && slides.length > 0 ? shareImageUrl(kind, id, format, { p: "auftakt" }) : null;
  const reel: ReelItem[] = [
    ...(openerUrl ? [{ id: "auftakt", part: "opener" as const, preview: images[openerUrl] === null ? null : images[openerUrl]?.preview }] : []),
    ...chosen.filter(isRace).map(p => ({ id: idOf(p), part: "race" as const })),
    ...slides.map(p => { const img = images[urlOf(p)]; return { id: idOf(p), part: "slide" as const, preview: img === null ? null : img?.preview }; }),
  ];

  const neededKey = !open || waiting ? "[]" : JSON.stringify([...new Set(mode === "video"
    ? [...(openerUrl ? [openerUrl] : []), ...slides.map(urlOf)]
    : [urlOf(pages[page]), ...chosen.map(urlOf)])]);
  const current = images[urlOf(pages[page])];
  const loading = waiting || current === undefined;
  const files = chosen.map(p => images[urlOf(p)]?.file).filter((f): f is File => !!f);
  /** Alle gewählten Bilder sind fertig (oder fehlgeschlagen) */
  const ready = !waiting && chosen.every(p => images[urlOf(p)] !== undefined);
  const canShareFiles = ready && files.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files });

  const link = typeof window === "undefined" ? "" : window.location.origin + withShareRef(shareTargetPath(kind, id), kind);

  useEffect(() => {
    if (!open || !choosePages) return;
    let cancelled = false;
    fetch(`/api/share/${kind}/${encodeURIComponent(id)}/pages`)
      .then(r => (r.ok ? r.json() as Promise<SharePagesResponse> : { pages: [], race: false }))
      .catch(() => ({ pages: [], race: false }))
      .then(r => { if (!cancelled) setOffer(r); });
    return () => { cancelled = true; };
  }, [open, choosePages, kind, id]);

  // Fehlende Bilder laden: das angezeigte und alle ausgewählten
  useEffect(() => {
    const run = requested.current;
    for (const url of JSON.parse(neededKey) as string[]) {
      if (run.has(url)) continue;
      run.set(url, null);
      fetch(url)
        .then(async res => { if (!res.ok) throw new Error(String(res.status)); return res.blob(); })
        .catch(() => null)
        .then(blob => {
          if (requested.current !== run) return; // inzwischen geschlossen
          if (!blob) { setImages(m => ({ ...m, [url]: null })); return; }
          const preview = URL.createObjectURL(blob);
          run.set(url, preview);
          setImages(m => ({ ...m, [url]: { file: new File([blob], `oma-${kind}.png`, { type: "image/png" }), preview } }));
        });
    }
  }, [neededKey, kind]);

  useEffect(() => () => { requested.current.forEach(u => { if (u) URL.revokeObjectURL(u); }); requested.current = new Map(); }, []);

  /** Bilder in der gezeigten Reihenfolge durchnummeriert */
  const named = () => files.map((f, i) => new File([f], `oma-${kind}-${format}${files.length > 1 ? `-${i + 1}` : ""}.png`, { type: "image/png" }));

  const shareText = text ? `${text} ${link}` : link;

  const doShare = async () => {
    if (files.length === 0) return;
    try {
      await navigator.share({ files: named(), text: shareText });
      track(kind, id, "share");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast.error("Teilen hat nicht geklappt – speichere das Bild und lade es selbst hoch.");
    }
  };

  const doDownload = () => {
    const list = named();
    list.forEach((file, i) => {
      // Kurz versetzt, sonst lassen manche Browser nur den ersten Download zu.
      setTimeout(() => {
        const u = URL.createObjectURL(file);
        const a = document.createElement("a"); a.href = u; a.download = file.name; a.click();
        setTimeout(() => URL.revokeObjectURL(u), 10_000);
      }, i * 400);
    });
    if (list.length > 0) track(kind, id, "download");
  };

  /** Vorschau auf dieses Bild bzw. diese Stelle im Reel */
  const show = (p: Page, i: number) => {
    setView(i);
    setJump(j => ({ id: idOf(p), n: (j?.n ?? 0) + 1 }));
  };

  const toggle = (p: Page, i: number) => {
    const on = isOn(p);
    if (on && chosen.length === 1) { toast(mode === "video" ? "Mindestens ein Teil muss ausgewählt sein." : "Mindestens ein Bild muss ausgewählt sein."); return; }
    setPicked(m => ({ ...m, [idOf(p)]: !on }));
    if (on) setJump(null); else show(p, i);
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
  const many = chosen.length > 1;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
        className={buttonClasses(variant, size, className)}>
        <Share className="size-4 shrink-0" />
        {!iconOnly && <span>{label}</span>}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={mode === "video" ? "Video zum Teilen" : choosePages ? "Bilder zum Teilen" : "Bild zum Teilen"} size="md">
        <div className="flex flex-col gap-4">
          {choosePages && (
            <div role="radiogroup" aria-label="Art" className="grid grid-cols-2 gap-2">
              {([["bilder", "Bilder"], ["video", "Als Reel"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={mode === k} disabled={recording} onClick={() => { setMode(k); setJump(null); }}
                  className={`rounded-control border px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${mode === k ? "border-primary bg-primary/15 text-fg" : "border-line text-muted hover:text-fg"}`}>
                  {l}
                </button>
              ))}
            </div>
          )}
          <div role="radiogroup" aria-label="Format" className="flex gap-1 self-center rounded-full border border-line bg-surface-2 p-1">
            {(["story", "post"] as const).map(k => (
              <button key={k} type="button" role="radio" aria-checked={format === k} disabled={recording} onClick={() => setFormat(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50 ${format === k ? "bg-primary text-white" : "text-muted hover:text-fg"}`}>
                {SHARE_FORMATS[k].label}
                <span className="ml-1 text-xs opacity-70">{k === "story" ? "9:16" : "4:5"}</span>
              </button>
            ))}
          </div>

          {multi && (
            <div className="flex flex-col gap-2">
              {choosePages && <p className="text-center text-xs text-muted">Hake an, was mit soll. {mode === "video" ? "Tippe auf einen Namen, um dorthin zu springen." : "Tippe auf einen Namen für die Vorschau."}</p>}
              <div role="group" aria-label={mode === "video" ? "Teile des Reels" : "Bilder"} className="flex flex-wrap justify-center gap-2">
                {pages.map((p, i) => {
                  const on = isOn(p);
                  return (
                    <div key={idOf(p)} className={`flex items-center overflow-hidden rounded-full border text-xs font-semibold transition-colors ${page === i && (mode === "bilder" || on) ? "border-primary bg-primary/15 text-fg" : "border-line text-muted"}`}>
                      {choosePages && (
                        <button type="button" role="checkbox" aria-checked={on} disabled={recording} aria-label={`${p.label} auswählen`} onClick={() => toggle(p, i)} className="grid min-h-9 place-items-center pl-2.5 pr-1">
                          <span className={`grid size-5 place-items-center rounded-md border ${on ? "border-primary bg-primary text-white" : "border-current"}`}>{on && <Check className="size-3.5" />}</span>
                        </button>
                      )}
                      <button type="button" aria-pressed={page === i && (mode === "bilder" || on)} disabled={recording || (mode === "video" && !on)} onClick={() => show(p, i)} className={`min-h-9 pr-3 hover:text-fg ${choosePages ? "pl-1" : "pl-3"}`}>
                        {choosePages ? p.label : `${i + 1} · ${p.label}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === "video" ? (
            <ReelPanel targetId={id} format={format} text={shareText} items={waiting ? [{ id: "", part: "slide" }] : reel} jump={jump}
              onTrack={a => track(kind, id, a)} onBusy={setRecording} />
          ) : (
            <>
              <div className="relative mx-auto w-full max-w-[17rem] overflow-hidden rounded-2xl border border-line bg-surface-2"
                style={{ aspectRatio: `${f.width} / ${f.height}` }}>
                {current && (
                  // eslint-disable-next-line @next/next/no-img-element -- lokales Blob-Bild
                  <img src={current.preview} alt={`Vorschau: ${pages[page].label}`} className="size-full object-cover" />
                )}
                {loading && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>}
                {current === null && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">Das Bild konnte nicht erstellt werden.</p>}
              </div>

              <div className="flex flex-col gap-2">
                {canShareFiles && (
                  <button type="button" onClick={doShare} className={buttonClasses("primary", "md", "w-full justify-center")}>
                    <Share className="size-4" /> {files.length > 1 ? `${files.length} Bilder teilen …` : "Teilen …"}
                  </button>
                )}
                <div className="flex gap-2">
                  <button type="button" onClick={doDownload} disabled={!ready || files.length === 0}
                    className={buttonClasses(canShareFiles ? "secondary" : "primary", "md", "flex-1 justify-center")}>
                    {ready ? <Download className="size-4" /> : <Loader2 className="size-4 animate-spin" />} {many ? `${chosen.length} Bilder speichern` : "Bild speichern"}
                  </button>
                  <button type="button" onClick={doCopy} className={buttonClasses("secondary", "md", "flex-1 justify-center")}>
                    <Copy className="size-4" /> Link kopieren
                  </button>
                </div>
              </div>

              <p className="text-center text-xs text-subtle">
                {many && "Aus mehreren Bildern wird in Instagram eine Story mit mehreren Teilen oder ein Beitrag zum Wischen. "}
                {canShareFiles ? "Wähle im Teilen-Menü z. B. Instagram, WhatsApp oder Discord." : `${many ? "Bilder" : "Bild"} speichern und in Instagram, WhatsApp oder Discord hochladen.`}
                {" "}In Instagram-Storys kannst du den kopierten Link als Link-Sticker einfügen – der QR-Code auf dem Bild führt auch hin.
              </p>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
