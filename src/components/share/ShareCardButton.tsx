"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ui/button-styles";
import type { ButtonSize, ButtonVariant } from "@/components/ui/Button";
import { Copy, Download, Loader2, Share } from "@/components/icons";
import {
  shareImageUrl, shareTargetPath, withShareRef, SHARE_FORMATS, SHARE_TARGETS,
  type ShareAction, type ShareFormat, type ShareKind, type SharePage, type SharePagesResponse, type ShareTarget, type ShareVariant,
} from "@/lib/share-card/kinds";
import { REEL_TEMPO, type ReelTempo } from "@/lib/share-card/reel";
import { inPreset, pageKey, SHARE_PRESETS, type SharePreset } from "@/lib/share-card/share-picks";
import { SHARE_TARGET_INFO, targetFormats, targetText, targetTitle } from "@/lib/share-card/share-targets";
import { REVEAL_PAGES } from "@/lib/share-card/slide-reveal";
import ReelPanel, { type ReelItem } from "./ReelPanel";
import { Choice, More, shareButton, ShareLayout, Toggle } from "./ShareLayout";
import SharePager, { PagerDots } from "./SharePager";
import ShareStrip from "./ShareStrip";
import ShareText from "./ShareText";

function track(kind: ShareKind, targetId: string, action: ShareAction, what: { target: ShareTarget; variant?: ShareVariant; pages?: string[] }) {
  void fetch("/api/share/track", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ kind, targetId, action, ...what }),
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

/** Ohne Antwort vom Server bleibt die bisherige Karte */
const NO_OFFER: SharePagesResponse = { pages: [], race: false, mine: null, caption: "", tags: "" };

/** Fertiges Bild je Adresse; null = konnte nicht erstellt werden */
type Images = Record<string, { file: File; preview: string } | null>;

/**
 * Teilen-Knopf für Bildkarten (lib/share-card): öffnet eine Vorschau mit Zielwahl (Instagram, TikTok …); danach richten sich Format, Ränder, Text und Hinweise (share-targets.ts).
 * Handy: "Teilen" reicht das Bild als Datei ans Teilen-Menü (Instagram, WhatsApp, Discord …).
 * Überall: Bild speichern und Link kopieren.
 *
 * Zu sehen sind erst nur Ziel, Art, Vorschau und Hauptknopf; Format, Tempo und Folien stecken hinter "Anpassen".
 *
 * Mit choosePages lassen sich weitere Bilder dazunehmen; dieselbe Auswahl geht auch als Video, wo es eine laufende
 * Rangliste gibt, mit animiertem Verlauf. Der Schalter "Mein eigener Weg" (Art "mein") erzählt den der teilenden Person.
 * Dazu gibt es einen fertigen Beitragstext.
 *
 * Die Bilder werden schon vor dem Klick auf "Teilen" geladen: Safari erlaubt navigator.share nur direkt im Klick —
 * ein fetch dazwischen würde den Klick "verbrauchen".
 */
export default function ShareCardButton({ kind, id, params, label = "Teilen", text, variant = "secondary", size = "md", className = "", iconOnly = false, onOpenChange, extraPages, firstPageLabel = "Seite 1", choosePages = false }: Props) {
  const [open, setOpenState] = useState(false);
  const [target, setTarget] = useState<ShareTarget>("instagram");
  /** Selbst gewähltes Format; null = das übliche für Ziel und Art */
  const [wish, setWish] = useState<ShareFormat | null>(null);
  /** Angezeigtes Bild (idOf); null = das erste */
  const [view, setView] = useState<string | null>(null);
  const [mode, setMode] = useState<ShareVariant>("bilder");
  const [tempo, setTempo] = useState<ReelTempo>("normal");
  /** Eigene Reihenfolge je Art (idOf) */
  const [order, setOrder] = useState<Partial<Record<ShareVariant, string[]>>>({});
  const [recording, setRecording] = useState(false);
  const [jump, setJump] = useState<{ id: string; n: number } | null>(null);
  /** Antwort auf choosePages; null = noch nicht da */
  const [offer, setOffer] = useState<SharePagesResponse | null>(null);
  const [preset, setPreset] = useState<SharePreset>("kurz");
  /** Selbst geschriebener Beitragstext je Ziel und Art, Titel unter "titel …" */
  const [written, setWritten] = useState<Record<string, string | undefined>>({});
  /** Eigene Auswahl (Abweichungen von „Kurz & knapp“), je Bild; „Mein eigener Weg“ zählt für sich */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [images, setImages] = useState<Images>({});
  /** Schon angefragte Adressen und ihre Vorschau-URLs; wird beim Schließen geleert */
  const requested = useRef(new Map<string, string | null>());

  const release = () => {
    requested.current.forEach(u => { if (u) URL.revokeObjectURL(u); });
    requested.current = new Map();
  };
  const setOpen = (v: boolean) => {
    if (!v) { release(); setImages({}); setOffer(null); setPicked({}); setOrder({}); setWritten({}); setPreset("kurz"); setView(null); setMode("bilder"); setTarget("instagram"); setWish(null); setRecording(false); setJump(null); }
    setOpenState(v);
    onOpenChange?.(v);
  };

  const fixed: SharePage[] = [
    { label: firstPageLabel, params: params ?? {}, on: true },
    ...(extraPages ?? []).map(p => ({ label: p.label, params: { ...(params ?? {}), ...p.params }, on: true })),
  ];
  const video = mode !== "bilder", mine = mode === "mein" ? offer?.mine : null;
  const waiting = choosePages && !offer;
  const info = SHARE_TARGET_INFO[target];
  const formats = targetFormats(target, mode);
  const format = (formats.find(x => x.key === wish) ?? formats[0]).key;
  const urlOf = (p: SharePage) => shareImageUrl(kind, id, format, p.params);
  const idOf = (p: SharePage) => JSON.stringify(p.params);
  const pickKey = (p: SharePage) => (mine ? `mein ${idOf(p)}` : idOf(p));
  const offered: SharePagesResponse["pages"] = mine
    ? [...(mine.race ? [{ label: "Mein Weg", params: { p: "verlauf" }, on: true }] : []), ...mine.pages] : offer?.pages ?? [];
  /** Im Reel läuft der Verlauf als Animation statt als Folie */
  const isRace = (p: SharePage) => video && !!(mine ?? offer)?.race && p.params.p === "verlauf";
  const list: SharePage[] = offered.length > 0 ? offered.map(p => ({ ...p, params: { ...(params ?? {}), ...p.params } })) : fixed;
  // Im Reel erst der Weg, dann das Ergebnis; danach zählt die eigene Reihenfolge
  const placeOf = (p: SharePage) => { const i = order[mode]?.indexOf(idOf(p)) ?? -1; return i < 0 ? (isRace(p) ? -1 : 0) : i; };
  const pages = [...list].sort((a, b) => placeOf(a) - placeOf(b));
  const multi = !waiting && pages.length > 1;
  const race = !!(mine ?? offer)?.race;
  /** Ab drei Folien gibt es Vorlagen; ohne Auswahl (choosePages) gehört immer alles dazu */
  const presets = choosePages && pages.length > 2;
  const custom = choosePages && (!presets || preset === "eigen");
  const isOn = (p: SharePage) => !choosePages || (custom ? picked[pickKey(p)] ?? inPreset("kurz", p, pages, mode, race) : inPreset(preset === "alles" ? "alles" : "kurz", p, pages, mode, race));
  const chosen = pages.filter(isOn);
  /** In den Vorlagen sind nur die enthaltenen Folien zu sehen */
  const shown = custom ? pages : chosen;
  const page = shown.find(p => idOf(p) === view) ?? chosen[0] ?? pages[0];

  // Titelfolie: vor dem Verlauf, wenn noch Folien folgen, und immer beim eigenen Weg
  const slides = chosen.filter(p => !isRace(p));
  const opener = mine ? "mein-auftakt" : "auftakt";
  const openerUrl = slides.length > 0 && (mine || (chosen[0] && isRace(chosen[0]))) ? shareImageUrl(kind, id, format, { p: opener }) : null;
  const previewOf = (url: string) => { const img = images[url]; return img === null ? null : img?.preview; };
  const reel: ReelItem[] = [
    ...(openerUrl ? [{ id: opener, part: "opener" as const, preview: previewOf(openerUrl) }] : []),
    ...chosen.map(p => (isRace(p) ? { id: idOf(p), part: mine ? "journey" as const : "race" as const } : { id: idOf(p), part: "slide" as const, preview: previewOf(urlOf(p)), reveal: REVEAL_PAGES.includes(pageKey(p)) ? p.values ?? [] : undefined })),
  ];

  const neededKey = !open || waiting ? "[]" : JSON.stringify([...new Set(video
    ? [...(openerUrl ? [openerUrl] : []), ...slides.map(urlOf), ...shown.filter(p => !isRace(p)).map(urlOf)]
    : [urlOf(page), ...chosen.map(urlOf), ...shown.map(urlOf)])]);
  const files = chosen.map(p => images[urlOf(p)]?.file).filter((f): f is File => !!f);
  /** Alle gewählten Bilder sind fertig (oder fehlgeschlagen) */
  const ready = !waiting && chosen.every(p => images[urlOf(p)] !== undefined);
  const canShareFiles = ready && files.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files });

  const link = typeof window === "undefined" ? "" : window.location.origin + withShareRef(shareTargetPath(kind, id), kind);

  useEffect(() => {
    if (!open || !choosePages) return;
    let cancelled = false;
    fetch(`/api/share/${kind}/${encodeURIComponent(id)}/pages`)
      .then(r => (r.ok ? r.json() as Promise<SharePagesResponse> : NO_OFFER))
      .catch(() => NO_OFFER)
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

  const shortText = text ? `${text} ${link}` : link;
  const caption = (mine ?? offer)?.caption;
  /** Vorschlag mit Link und Hashtags; was im Textfeld steht, geht auch beim Teilen mit */
  const suggestion = targetText(target, { caption: caption ?? "", link, tags: offer?.tags ?? "" });
  const textKey = `${target} ${mode}`, titleKey = `titel ${textKey}`;
  const postText = written[textKey] ?? suggestion;
  const titleIdea = caption ? targetTitle(target, caption) : null;
  const title = titleIdea === null ? null : written[titleKey] ?? titleIdea;
  const shareText = suggestion ? [title, postText].filter(Boolean).join("\n\n") : shortText;
  const count = (action: ShareAction) => track(kind, id, action, { target, ...(choosePages ? { variant: mode, pages: chosen.map(pageKey) } : {}) });

  const doShare = async () => {
    if (files.length === 0) return;
    try {
      await navigator.share({ files: named(), text: shareText });
      count("share");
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
    if (list.length > 0) count("download");
  };

  const chooseTarget = (next: ShareTarget) => {
    setTarget(next);
    setWish(null);
    if (choosePages && mode === "bilder" && SHARE_TARGET_INFO[next].prefersVideo) chooseMode("reel");
  };
  const chooseMode = (next: ShareVariant) => { setMode(next); setView(null); setJump(null); };

  /** Vorschau auf dieses Bild bzw. diese Stelle im Reel */
  const show = (p: SharePage) => {
    setView(idOf(p));
    setJump(j => ({ id: idOf(p), n: (j?.n ?? 0) + 1 }));
  };

  const toggle = (p: SharePage) => {
    const on = isOn(p);
    if (on && chosen.length === 1) { toast(video ? "Mindestens ein Teil muss ausgewählt sein." : "Mindestens ein Bild muss ausgewählt sein."); return; }
    setPicked(m => ({ ...m, [pickKey(p)]: !on }));
    if (on) setJump(null); else show(p);
  };

  /** Vorlage wechseln; die eigene Auswahl startet mit dem, was gerade zu sehen ist */
  const choosePreset = (next: SharePreset) => {
    if (next === "eigen") setPicked(m => ({ ...m, ...Object.fromEntries(pages.map(p => [pickKey(p), isOn(p)])) }));
    setPreset(next);
    setJump(null);
  };
  const byId = (key: string) => pages.find(p => idOf(p) === key);

  const copy = async (what: string, action: ShareAction, done: string) => {
    try {
      await navigator.clipboard.writeText(what);
      toast.success(done);
      track(kind, id, action, { target });
    } catch {
      toast.error("Kopieren nicht möglich");
    }
  };

  const f = SHARE_FORMATS[format];
  const many = chosen.length > 1;

  const ratio = `${f.width} / ${f.height}`;

  const adjust = (
    <>
      <div className="flex items-center gap-2 empty:hidden">
        {formats.length > 1 && (
          <Choice label="Format" value={format} onChange={setWish} disabled={recording}
            options={formats.map(x => ({ ...x, hint: video ? undefined : x.key === "post" ? "4:5" : "9:16" }))} />
        )}
        {video && (
          <label className="flex min-h-[44px] min-w-0 flex-1 items-center text-sm font-semibold text-muted">
            <span className="sr-only">Tempo</span>
            <select value={tempo} onChange={e => setTempo(e.target.value as ReelTempo)} disabled={recording}
              className="min-h-[44px] w-full min-w-0 rounded-control border border-line bg-surface px-2 text-sm font-semibold text-fg focus:border-primary focus:outline-none disabled:opacity-50">
              {(Object.keys(REEL_TEMPO) as ReelTempo[]).map(k => <option key={k} value={k}>Tempo: {REEL_TEMPO[k].label}</option>)}
            </select>
          </label>
        )}
      </div>

      {multi && choosePages && (
        <section aria-label="Folien auswählen" className="flex flex-col gap-3">
          {presets && <Choice wide label="Umfang" value={preset} onChange={choosePreset} disabled={recording} options={SHARE_PRESETS} />}
          {custom && <p className="text-xs text-muted">Hake an, was mit soll. Am Griff ziehst du eine Folie an eine andere Stelle.</p>}
          {custom && <ShareStrip editable disabled={recording} ratio={ratio} active={idOf(page)}
            items={shown.map(p => ({ id: idOf(p), label: isRace(p) && !mine ? "Verlauf" : p.label, image: previewOf(urlOf(p)), animated: isRace(p), nr: chosen.indexOf(p) + 1 }))}
            onShow={key => { const p = byId(key); if (p) show(p); }}
            onToggle={key => { const p = byId(key); if (p) toggle(p); }}
            onOrder={ids => { setOrder(o => ({ ...o, [mode]: ids })); setView(idOf(page)); setJump(null); }} />}
        </section>
      )}

    </>
  );
  /** Was gerade gilt, neben "Anpassen" */
  const settings = [
    formats.length > 1 && formats.find(x => x.key === format)?.label,
    video && tempo !== "normal" && REEL_TEMPO[tempo].label,
    multi && choosePages && (presets ? SHARE_PRESETS.find(p => p.key === preset)?.label : `${chosen.length} von ${pages.length}`),
  ].filter(Boolean).join(" · ");
  const write = (key: string, v: string) => setWritten(m => ({ ...m, [key]: v }));

  const controls = (
    <>
      {video && offer?.mine && <Toggle label="Mein eigener Weg" checked={mode === "mein"} disabled={recording} onChange={on => chooseMode(on ? "mein" : "reel")} />}
      {suggestion ? (
        <ShareText title={title} text={postText} changed={postText !== suggestion || title !== titleIdea} hint={video ? info.videoHint : info.imageHint}
          onTitle={v => write(titleKey, v)} onText={v => write(textKey, v)} onReset={() => setWritten(m => ({ ...m, [textKey]: undefined, [titleKey]: undefined }))}
          onCopy={(what, done) => copy(what, "text", done)} onCopyLink={() => copy(link, "copy", "Link kopiert")} />
      ) : !waiting && (
        <>
          <button type="button" onClick={() => copy(shortText, "copy", "Link kopiert")} className={shareButton("secondary", "w-full")}><Copy className="size-4" /> Link kopieren</button>
          {info.linkHint && <p className="text-xs text-subtle">{info.linkHint}</p>}
        </>
      )}
      {(settings || video) && <More label="Anpassen" summary={settings}>{adjust}</More>}
    </>
  );

  // Geblättert wird durch das, was geteilt wird; ein abgewähltes Bild steht für sich
  const pager = waiting ? [{ id: "", label: "", image: undefined }]
    : (chosen.includes(page) ? chosen : [page]).map(p => ({ id: idOf(p), label: p.label, image: previewOf(urlOf(p)) }));

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
        className={buttonClasses(variant, size, className)}>
        <Share className="size-4 shrink-0" />
        {!iconOnly && <span>{label}</span>}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={video ? "Video zum Teilen" : choosePages ? "Bilder zum Teilen" : "Bild zum Teilen"} size="lg">
        <div className="flex flex-col gap-3">
          <Choice wide label="Ziel" value={target} disabled={recording} onChange={chooseTarget}
            options={SHARE_TARGETS.filter(t => choosePages || SHARE_TARGET_INFO[t].images.length > 0).map(t => ({ key: t, label: SHARE_TARGET_INFO[t].label }))} />
          {choosePages && info.images.length > 0 && (
            <Choice wide label="Art" value={video ? "reel" : "bilder"} disabled={recording} onChange={chooseMode}
              options={[{ key: "bilder", label: "Bilder" }, { key: "reel", label: "Video" }]} />
          )}
          {video ? (
            <ReelPanel kind={kind} targetId={id} target={info} format={format} tempo={tempo} text={shareText} items={waiting ? [{ id: "", part: "slide" }] : reel} jump={jump}
              baseUrl={shareImageUrl(kind, id, format, { p: mine ? "mein-leer" : "leer" })} onTrack={count} onBusy={setRecording}>
              {controls}
            </ReelPanel>
          ) : (
            <ShareLayout ratio={ratio} preview={<SharePager items={pager} active={idOf(page)} onShow={setView} />}
              below={pager.length > 1 && <PagerDots items={pager} active={idOf(page)} onShow={setView} />} actions={(
              <div className="flex gap-2">
                {canShareFiles && (
                  <button type="button" onClick={doShare} className={shareButton("primary", "flex-1")}>
                    <Share className="size-4" /> {files.length > 1 ? `${files.length} Bilder teilen …` : "Teilen …"}
                  </button>
                )}
                <button type="button" onClick={doDownload} disabled={!ready || files.length === 0} className={shareButton(canShareFiles ? "secondary" : "primary", "flex-1")}>
                  {ready ? <Download className="size-4" /> : <Loader2 className="size-4 animate-spin" />} {canShareFiles ? "Speichern" : many ? `${chosen.length} Bilder speichern` : "Bild speichern"}
                </button>
              </div>
            )}>
              {controls}
            </ShareLayout>
          )}
        </div>
      </Modal>
    </>
  );
}
