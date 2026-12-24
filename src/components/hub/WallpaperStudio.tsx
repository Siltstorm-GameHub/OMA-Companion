"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ChevronDown, Download, ImagePlus, RotateCcw, User, Wand2 } from "@/components/icons";
import { Select } from "@/components/ui/Select";
import StudioPreview, { previewSize } from "./StudioPreview";
import FormatPicker from "./FormatPicker";
import { DEVICE_VIEWS, type DeviceView } from "./DeviceOverlay";
import {
  DEFAULT_SUBTITLE, FONTS, FRAMES, LAYOUTS, NO_OVERRIDES, SHAPES, TEXT_STYLES, WALLPAPER_FORMATS,
  asSelf, asTeam, asWin, frameOf, overridesFor, photoFillsBackground, quickMove, resolveDim, resolveFrame, resolveLayout, resolveShape, unionBox,
  withBackground, hasDefaultColors, withDefaultColors, withLayout, withOverride, withoutOverrides,
  type ElementKey, type WallpaperDesign, type WallpaperFormatKey,
} from "@/lib/wallpaper/design";
import { COLOR_PAIRS, MOTIFS, type ColorPair, type MotifKey } from "@/lib/wallpaper/motifs";
import {
  drawBackdrop, drawElements, loadStudioFonts,
  type ElementBoxes, type FontFamilies, type WallpaperImages, type WallpaperProfile,
} from "@/lib/wallpaper/render";
import { SPECIALS, type SpecialKey } from "@/lib/wallpaper/specials";
import { buildZip } from "@/lib/wallpaper/zip";
import { wanderpokalEmblemSvg } from "@/lib/wanderpokal-emblem-svg";
import { getCosmeticOf } from "@/lib/cosmetics/catalog";
import { PAUSE_BACKGROUNDS, pauseThumbnail } from "@/components/overlay/pauseBackgrounds";

/** Ein wählbarer Hintergrund im Studio. `image`/`thumb` müssen same-origin sein (sonst blockiert das Canvas den Export). */
export type StudioScene = { key: string; label: string; hint: string; image: string; thumb: string; lowRes?: boolean; hasLettering?: boolean };

const NO_SCENES: StudioScene[] = [];

/** Die Pausen-Hintergründe des Stream-Overlays (nur die mit Bild, 1920×1080) als Szenen für das Wallpaper. */
const OVERLAY_SCENES: StudioScene[] = PAUSE_BACKGROUNDS
  .filter((b): b is typeof b & { image: string } => !!b.image)
  .map((b) => ({ key: b.key, label: b.label, hint: b.hint, image: b.image, thumb: pauseThumbnail(b) ?? b.image, lowRes: true }));

const LOGO_SRC = "/brand/logo-512.png";
const WHITE = "#F7F7F5";
const NO_TROPHIES: WallpaperImages["trophies"] = {};
/** Texte fürs Pausenbild im Stream */
const PAUSE_LINES = ["Gleich geht's los", "Kurze Pause", "Bis zum nächsten Mal"];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Bild konnte nicht geladen werden"));
    img.src = src;
  });
}

/** Schriften der App (über next/font eingebunden) für das Canvas ermitteln und laden. */
async function resolveFonts(): Promise<FontFamilies> {
  const read = (name: string, fallback: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    || getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
  const fonts = { display: read("--font-display", "system-ui, sans-serif"), sans: read("--font-jakarta", "system-ui, sans-serif") };
  try {
    await loadStudioFonts();
    await Promise.all([`700 48px ${fonts.display}`, `700 48px ${fonts.sans}`, `800 48px ${fonts.sans}`].map((f) => document.fonts.load(f)));
  } catch { /* Fallback-Schrift reicht */ }
  return fonts;
}

/** Emblem eines Wanderpokals als Bild; das Spielart-Icon wird eingebettet, weil ein SVG im Canvas nichts nachlädt. */
async function loadTrophy(t: WallpaperProfile["trophies"][number]): Promise<HTMLImageElement | null> {
  try {
    const blob = await (await fetch(t.icon)).blob();
    const icon = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
    const svg = wanderpokalEmblemSvg(t.key, icon);
    return svg ? await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`) : null;
  } catch { return null; }
}

const slug = (s: string) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "wallpaper";

const pill = (on: boolean) =>
  `min-h-10 rounded-control border px-3 text-sm font-semibold transition-colors disabled:opacity-40 ${
    on ? "border-primary bg-primary-soft text-primary-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
  }`;
const tile = (on: boolean) =>
  `relative aspect-video overflow-hidden rounded-control border-2 ${on ? "border-primary" : "border-transparent hover:border-line-strong"}`;
const TILE_LABEL = "absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-[10px] font-semibold text-white";

function Pills<K extends string>({ label, options, value, onPick, cols = "grid-cols-3" }: {
  label: string; options: { key: K; label: string }[]; value: K; onPick: (k: K) => void; cols?: string;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <span className="text-sm font-semibold text-fg">{label}</span>
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => (
          <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onPick(o.key)} className={`${pill(value === o.key)} px-2`}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

function Range({ label, value, min, max, step, format, onChange }: {
  label: string; value: number; min: number; max: number; step: number; format?: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="flex justify-between text-xs text-muted"><span>{label}</span>{format && <span>{format(value)}</span>}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-primary)]" />
    </label>
  );
}

const RAINBOW = "conic-gradient(#f87171, #fbbf24, #4ade80, #38bdf8, #a78bfa, #f87171)";

/** Farbwähler; ohne eigene Farbe (`empty`) bunt, damit er nicht wie eine der festen Farben aussieht. */
function ColorButton({ value, on, label, empty = false, onChange }: { value: string; on: boolean; label: string; empty?: boolean; onChange: (hex: string) => void }) {
  return (
    <label className={`relative block size-9 cursor-pointer overflow-hidden rounded-full border-2 ${on ? "border-fg" : "border-line"}`} style={{ background: empty ? RAINBOW : value }} title={label}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={label} />
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line first:border-t-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between py-2 text-sm font-bold text-fg [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 text-subtle transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 pb-4">{children}</div>
    </details>
  );
}

/** Kleines Vorschaubild eines Motivs in den gewählten Farben. */
function MotifThumb({ motif, colors }: { motif: MotifKey; colors: ColorPair }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const ctx = ref.current?.getContext("2d");
      if (ctx) drawBackdrop(ctx, 288, 162, { ...BASE_DESIGN, background: { kind: "motif", key: motif }, colors }, { photo: null, scene: null });
    });
    return () => cancelAnimationFrame(raf);
  }, [motif, colors]);
  return <canvas ref={ref} width={288} height={162} aria-hidden className="size-full" />;
}

const BASE_DESIGN: WallpaperDesign = {
  background: { kind: "motif", key: "ring-a" },
  colors: { a: COLOR_PAIRS[0].a, b: COLOR_PAIRS[0].b },
  layout: "motif",
  showPhoto: true, showName: true, showLogo: false,
  name: "", subtitle: DEFAULT_SUBTITLE,
  shape: null, frame: null, aura: false,
  font: "modern", textStyle: "plain", textColor: WHITE, uppercase: false,
  zoom: 1, offsetX: 0, offsetY: 0, dim: null,
  infos: { rank: false, title: false, team: false, trophies: false },
  team: null, win: null, overrides: NO_OVERRIDES,
};

const NO_SEASONS: { key: SpecialKey; until: string }[] = [];
type Target = "both" | ElementKey;

export default function WallpaperStudio({
  userName, avatarSrc, profile, seasons = NO_SEASONS, extraScenes = NO_SCENES, initialSceneKey = null, initialWinId = null,
}: {
  userName: string;
  avatarSrc: string | null;
  profile: WallpaperProfile;
  /** Saison-Motive, die gerade laufen */
  seasons?: { key: SpecialKey; until: string }[];
  /** Hintergrundbilder aus OMA Hub → Downloads */
  extraScenes?: StudioScene[];
  /** Vorausgewählter Hintergrund (z. B. "Im Studio verwenden" auf der Downloads-Seite) */
  initialSceneKey?: string | null;
  /** Sieg, mit dem das Studio aufgeht (Link von der Event-Seite bzw. nach einem Wanderpokal) */
  initialWinId?: string | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const allScenes = useMemo(() => [...extraScenes, ...OVERLAY_SCENES], [extraScenes]);
  const [design, setDesign] = useState<WallpaperDesign>(() => {
    const base = { ...BASE_DESIGN, name: userName, showPhoto: !!avatarSrc };
    const win = profile.wins.find((x) => x.id === initialWinId);
    if (win) return { ...asWin(base, win, userName), showPhoto: base.showPhoto };
    const scene = extraScenes.find((s) => s.key === initialSceneKey);
    return scene ? withBackground(base, { kind: "scene", key: scene.key, hasLettering: scene.hasLettering }) : base;
  });
  const patch = useCallback((p: Partial<WallpaperDesign>) => setDesign((d) => ({ ...d, ...p })), []);

  const [source, setSource] = useState<"avatar" | "upload">(avatarSrc ? "avatar" : "upload");
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [trophies, setTrophies] = useState(NO_TROPHIES);
  const [memberPhotos, setMemberPhotos] = useState<Record<string, HTMLImageElement>>({});
  const [device, setDevice] = useState<DeviceView | null>(null);
  const [picked, setPicked] = useState<WallpaperFormatKey[]>(["uhd", "uw", "phone"]);
  const [fonts, setFonts] = useState<FontFamilies | null>(null);
  const [loadedScene, setLoadedScene] = useState<{ key: string; img: HTMLImageElement } | null>(null);
  const [formatKey, setFormatKey] = useState<WallpaperFormatKey>("fhd");
  const [selected, setSelected] = useState<ElementKey | null>(null);
  const [boxes, setBoxes] = useState<ElementBoxes>({});
  const [exporting, setExporting] = useState<"one" | "many" | null>(null);

  const format = WALLPAPER_FORMATS.find((f) => f.key === formatKey)!;
  const sceneKey = design.background.kind === "scene" ? design.background.key : null;
  const activeScene = allScenes.find((s) => s.key === sceneKey) ?? null;
  const scene = sceneKey && loadedScene?.key === sceneKey ? loadedScene.img : null;
  const teamId = design.team?.id ?? null;
  const team = profile.teams.find((t) => t.id === teamId) ?? null;
  const images = useMemo<WallpaperImages>(() => ({
    photo, logo, scene, trophies,
    members: team ? team.members.map((m) => ({ name: m.name, photo: (m.avatar && memberPhotos[m.avatar]) || null })) : [],
  }), [photo, logo, scene, trophies, team, memberPhotos]);

  useEffect(() => {
    let alive = true;
    loadImage(LOGO_SRC).then((img) => { if (alive) setLogo(img); }).catch(() => {});
    resolveFonts().then((f) => { if (alive) setFonts(f); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!profile.trophies.length) return;
    let alive = true;
    Promise.all(profile.trophies.map(loadTrophy)).then((l) => {
      if (alive) setTrophies(Object.fromEntries(l.flatMap((img, i) => (img ? [[profile.trophies[i].key, img]] : []))));
    });
    return () => { alive = false; };
  }, [profile.trophies]);

  // Bilder der Mitglieder erst laden, wenn das Team gewählt ist
  useEffect(() => {
    if (!team) return;
    let alive = true;
    for (const src of new Set(team.members.map((m) => m.avatar))) {
      if (src) loadImage(src).then((img) => { if (alive) setMemberPhotos((p) => ({ ...p, [src]: img })); }).catch(() => { /* Anfangsbuchstabe reicht */ });
    }
    return () => { alive = false; };
  }, [team]);

  // Profilbild laden (über den Next-Bildoptimierer, damit es same-origin ist und das Canvas nicht "tainted" wird)
  useEffect(() => {
    if (source !== "avatar" || !avatarSrc) return;
    let alive = true;
    loadImage(avatarSrc)
      .then((img) => { if (alive) setPhoto(img); })
      .catch(() => { if (alive) { setPhoto(null); toast.error("Profilbild konnte nicht geladen werden — lade stattdessen ein eigenes Bild hoch."); } });
    return () => { alive = false; };
  }, [source, avatarSrc]);

  // Szene in voller Größe erst laden, wenn sie gewählt wird (die Auswahl zeigt nur Vorschaubilder)
  const sceneSrc = activeScene?.image ?? null;
  useEffect(() => {
    if (!sceneSrc || !sceneKey) return;
    let alive = true;
    loadImage(sceneSrc)
      .then((img) => { if (alive) setLoadedScene({ key: sceneKey, img }); })
      .catch(() => { if (alive) toast.error("Hintergrund konnte nicht geladen werden"); });
    return () => { alive = false; };
  }, [sceneKey, sceneSrc]);

  useEffect(() => () => { if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current); }, []);

  async function pickFile(file: File | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Bitte eine Bilddatei wählen"); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      setPhoto(img);
      setSource("upload");
      patch({ showPhoto: true, zoom: 1, offsetX: 0, offsetY: 0 });
    } catch {
      URL.revokeObjectURL(url);
      toast.error("Das Bild konnte nicht gelesen werden");
    }
  }

  // ── Platz und Größe ──
  const size = previewSize(format.w, format.h);
  const frameKey = frameOf(size.w, size.h);
  const own = overridesFor(design, frameKey);
  const target: Target = selected && boxes[selected] ? selected : boxes.photo && boxes.text ? "both" : boxes.photo ? "photo" : boxes.text ? "text" : "logo";
  const targetKeys: ElementKey[] = target === "both" ? ["photo", "text"] : [target];
  const targetBox = unionBox(targetKeys.map((k) => boxes[k]));
  const scaleValue = own[targetKeys[0]]?.scale ?? 1;

  function moveTargets(dx: number, dy: number) {
    const at = resolveLayout(design, size.w, size.h);
    setDesign(targetKeys.reduce((d, k) => withOverride(d, frameKey, k, { x: (at[k].x + dx) / size.w, y: (at[k].y + dy) / size.h }), design));
  }
  function place(col: 0 | 1 | 2, row: 0 | 1 | 2) {
    if (!targetBox) return;
    const m = quickMove(targetBox, col, row, size.w, size.h);
    moveTargets(m.dx, m.dy);
  }
  function scaleTargets(value: number) {
    if (!targetBox) return;
    const at = resolveLayout(design, size.w, size.h), ratio = value / scaleValue;
    const cx = targetBox.x + targetBox.w / 2, cy = targetBox.y + targetBox.h / 2;
    setDesign(targetKeys.reduce((d, k) => withOverride(d, frameKey, k, {
      scale: Math.max(0.2, Math.min(4, (own[k]?.scale ?? 1) * ratio)),
      // Gemeinsam skaliert behalten Bild und Name ihren Abstand zueinander
      ...(target === "both" ? { x: (cx + (at[k].x - cx) * ratio) / size.w, y: (cy + (at[k].y - cy) * ratio) / size.h } : {}),
    }), design));
  }

  function togglePhoto() {
    if (design.showPhoto && photoFillsBackground(design.layout)) setDesign({ ...withLayout(design, design.background.kind === "motif" ? "motif" : "center"), showPhoto: false });
    else patch({ showPhoto: !design.showPhoto });
  }

  async function renderPng(f: { w: number; h: number }, ready: FontFamilies): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = f.w; canvas.height = f.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas nicht verfügbar");
    drawBackdrop(ctx, f.w, f.h, design, images);
    drawElements(ctx, f.w, f.h, design, images, profile, ready);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    // Speicher sofort freigeben: Bei mehreren großen Formaten wird es am Handy sonst eng
    canvas.width = canvas.height = 0;
    if (!blob) throw new Error("Bild konnte nicht erzeugt werden");
    return blob;
  }
  function save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  async function exportFormats(mode: "one" | "many") {
    if (!fonts) return;
    if (sceneKey && !scene) { toast.error("Der Hintergrund ist noch nicht geladen — versuch es gleich noch einmal."); return; }
    setExporting(mode);
    try {
      const base = `oma-wallpaper-${slug(design.name)}`;
      const fileName = (f: typeof format) => `${base}-${slug(f.label)}-${f.w}x${f.h}.png`;
      const list = mode === "one" ? [format] : WALLPAPER_FORMATS.filter((f) => picked.includes(f.key));
      if (list.length === 1) save(await renderPng(list[0], fonts), fileName(list[0]));
      else {
        const files = [];
        for (const f of list) files.push({ name: fileName(f), data: new Uint8Array(await (await renderPng(f, fonts)).arrayBuffer()) });
        save(buildZip(files), `${base}.zip`);
      }
      toast.success(list.length === 1 ? "Wallpaper gespeichert" : `${list.length} Formate gespeichert`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export fehlgeschlagen");
    } finally {
      setExporting(null);
    }
  }

  function pickMode(mode: "self" | "team" | "win") {
    setSelected(null);
    const t = profile.teams[0], win = profile.wins[0];
    setDesign((d) => mode === "team" && t ? asTeam(d, { id: t.id, name: t.name, size: t.members.length }) : mode === "win" && win ? asWin(d, win, userName) : asSelf(d, userName));
  }

  const shopFrame = getCosmeticOf(profile.frame, "frame");
  const shopAura = getCosmeticOf(profile.aura, "aura");
  const shopName = getCosmeticOf(profile.nameColor, "nameColor");
  const title = getCosmeticOf(profile.title, "title");
  const shape = resolveShape(design), frame = resolveFrame(design);
  const infoOptions = [
    profile.rank !== null && { key: "rank" as const, label: `Rang ${profile.rank}` },
    title && { key: "title" as const, label: title.text },
    profile.teams.length > 0 && { key: "team" as const, label: profile.teams.length > 1 ? "Teams" : `Team: ${profile.teams[0]}` },
    profile.trophies.length > 0 && { key: "trophies" as const, label: profile.trophies.length > 1 ? "Wanderpokale" : "Wanderpokal" },
  ].filter((x) => !!x);
  const mode = design.team ? "team" : design.win ? "win" : "self";
  const views = DEVICE_VIEWS[frameKey];
  const shownDevice = device && (views.find((v) => v.key === device) ?? views[0])?.key || null;
  const motifTiles: { key: MotifKey; label: string; colors?: ColorPair }[] = [
    ...(design.win ? [{ key: "victory" as const, label: "Sieg", colors: SPECIALS.victory.colors }] : []), ...MOTIFS,
  ];
  const isMotif = design.background.kind === "motif";
  const usesPhoto = (design.showPhoto && !design.team) || design.background.kind === "photo";
  const customText = ![WHITE, design.colors.a, design.colors.b].includes(design.textColor);
  const customColors = !COLOR_PAIRS.some((c) => c.a === design.colors.a && c.b === design.colors.b);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* Vorschau — bleibt am Handy oben stehen, damit man beim Einstellen sieht, was passiert */}
      <div className="sticky top-14 z-20 space-y-2 self-start bg-canvas py-2 lg:top-[5.5rem] lg:z-auto lg:py-0">
        <StudioPreview
          design={design} onChange={setDesign} format={format} images={images} profile={profile} fonts={fonts}
          selected={selected} onSelect={setSelected} onBoxes={setBoxes} device={shownDevice}
        />
        {views.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="Vorschau auf dem Gerät">
            <span className="mr-1 text-xs text-muted">Auf dem Gerät</span>
            {[{ key: null, label: "Aus" }, ...views].map((v) => (
              <button key={v.label} type="button" aria-pressed={shownDevice === v.key} onClick={() => setDevice(v.key)}
                className={`min-h-8 rounded-full border px-3 text-xs font-semibold ${shownDevice === v.key ? "border-primary bg-primary-soft text-primary-fg" : "border-line text-muted hover:text-fg"}`}>{v.label}</button>
            ))}
          </div>
        )}
        <p className="hidden text-center text-xs text-subtle sm:block">
          Zieh Bild, Name und Logo direkt in der Vorschau an ihren Platz. Dein Bild bleibt auf deinem Gerät — es wird nicht hochgeladen.
        </p>
      </div>

      {/* Einstellungen */}
      <div className="min-w-0 space-y-4">
        <Card className="space-y-4">
          <h2 className="font-bold text-fg">1 · Hintergrund</h2>
          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-subtle">OMA-Motive mit dir darin</p>
              <div className="grid grid-cols-3 gap-2">
                {motifTiles.map((m) => {
                  const on = design.background.kind === "motif" && design.background.key === m.key;
                  return (
                    <button key={m.key} type="button" aria-pressed={on} onClick={() => setDesign((d) => withBackground(d, { kind: "motif", key: m.key }))} className={tile(on)}>
                      <MotifThumb motif={m.key} colors={on || !m.colors ? design.colors : m.colors} />
                      <span className={TILE_LABEL}>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {seasons.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Nur für kurze Zeit</p>
                <div className="grid grid-cols-3 gap-2">
                  {seasons.map((s) => {
                    const on = design.background.kind === "motif" && design.background.key === s.key;
                    return (
                      <button key={s.key} type="button" aria-pressed={on} title={`Bis ${s.until}`} onClick={() => setDesign((d) => withBackground(d, { kind: "motif", key: s.key }))} className={tile(on)}>
                        <MotifThumb motif={s.key} colors={on ? design.colors : SPECIALS[s.key].colors} />
                        <span className="absolute right-1 top-1 rounded bg-black/60 px-1 text-[10px] font-semibold text-white">bis {s.until}</span>
                        <span className={TILE_LABEL}>{SPECIALS[s.key].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Schlicht</p>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" aria-pressed={design.background.kind === "standard"} onClick={() => setDesign((d) => withBackground(d, { kind: "standard" }))}
                  className={tile(design.background.kind === "standard")}
                  style={{ background: `radial-gradient(circle at 25% 25%, ${design.colors.a}66, transparent 60%), linear-gradient(135deg, #0E1628, #05080F)` }}>
                  <span className={TILE_LABEL}>OMA-Standard</span>
                </button>
                <button type="button" disabled={!photo} aria-pressed={design.background.kind === "photo"} onClick={() => setDesign((d) => withBackground(d, { kind: "photo" }))}
                  className={`${tile(design.background.kind === "photo")} bg-surface-3 disabled:opacity-40`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {photo && <img src={photo.src} alt="" className="size-full scale-125 object-cover blur-sm" />}
                  <span className={TILE_LABEL}>Dein Bild, unscharf</span>
                </button>
              </div>
            </div>
            {[
              { title: "Aus den Downloads", scenes: extraScenes },
              { title: "Stream-Overlay", scenes: OVERLAY_SCENES },
            ].filter((g) => g.scenes.length > 0).map((g) => (
              <div key={g.title} className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">{g.title}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.scenes.map((s) => (
                    <button key={s.key} type="button" aria-pressed={sceneKey === s.key} title={`${s.label} · ${s.hint}`} className={tile(sceneKey === s.key)}
                      onClick={() => setDesign((d) => withBackground(d, { kind: "scene", key: s.key, hasLettering: s.hasLettering }))}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.thumb} alt="" loading="lazy" className="size-full object-cover" />
                      <span className={TILE_LABEL}>{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {activeScene?.lowRes && ["uhd", "uw", "qhd", "tablet"].includes(formatKey) && (
            <p className="text-xs text-subtle">Dieses Bild liegt in Full HD vor — in größeren Formaten wirkt der Hintergrund etwas weicher.</p>
          )}
          <div className="space-y-1.5">
            <div className="flex min-h-9 items-center justify-between gap-2">
              <span className="text-sm font-semibold text-fg">Farben</span>
              {!hasDefaultColors(design) && (
                <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setDesign(withDefaultColors)}>Standardfarben</Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PAIRS.map((c) => {
                const on = design.colors.a === c.a && design.colors.b === c.b;
                return (
                  <button key={c.key} type="button" onClick={() => patch({ colors: { a: c.a, b: c.b } })} aria-label={c.label} title={c.label} aria-pressed={on}
                    className={`size-9 rounded-full border-2 transition-transform hover:scale-110 ${on ? "border-fg" : "border-transparent"}`}
                    style={{ background: `linear-gradient(90deg, ${c.a} 50%, ${c.b} 50%)` }} />
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1 text-xs text-muted">
              Eigene Farben
              <ColorButton label="Eigene Farbe 1" on={customColors} value={design.colors.a} onChange={(a) => patch({ colors: { ...design.colors, a } })} />
              <ColorButton label="Eigene Farbe 2" on={customColors} value={design.colors.b} onChange={(b) => patch({ colors: { ...design.colors, b } })} />
            </div>
          </div>
          {!isMotif && !photoFillsBackground(design.layout) && (
            <Range label="Hintergrund abdunkeln" min={0} max={0.8} step={0.05} value={resolveDim(design)} format={(v) => `${Math.round(v * 100)} %`} onChange={(dim) => patch({ dim })} />
          )}
        </Card>

        <Card className="space-y-4">
          <h2 className="font-bold text-fg">2 · Wer ist drauf?</h2>
          {(profile.teams.length > 0 || profile.wins.length > 0) && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Art des Wallpapers">
              {([["self", "Ich", true], ["team", "Mein Team", profile.teams.length > 0], ["win", "Mein Sieg", profile.wins.length > 0]] as const)
                .filter(([, , has]) => has)
                .map(([k, label]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => pickMode(k)} className={`${pill(mode === k)} flex-1`}>{label}</button>)}
            </div>
          )}
          {design.team && (
            <>
              {profile.teams.length > 1 && (
                <Select size="md" className="w-full" aria-label="Team" value={design.team.id} onChange={(e) => {
                  const t = profile.teams.find((x) => x.id === e.target.value);
                  if (t) setDesign((d) => asTeam(d, { id: t.id, name: t.name, size: t.members.length }));
                }}>
                  {profile.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              )}
              <label className="flex min-h-10 items-center gap-2 text-sm text-fg">
                <input type="checkbox" checked={design.team.showNames} className="size-4 accent-[var(--color-primary)]"
                  onChange={(e) => { const showNames = e.target.checked; setDesign((d) => (d.team ? { ...d, team: { ...d.team, showNames } } : d)); }} />
                Namen unter den Bildern
              </label>
            </>
          )}
          {design.win && (
            <div className="space-y-1.5" role="group" aria-label="Welcher Sieg?">
              <span className="text-sm font-semibold text-fg">Welcher Sieg?</span>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {profile.wins.map((x) => (
                  <button key={x.id} type="button" aria-pressed={design.win?.id === x.id} onClick={() => setDesign((d) => asWin(d, x, userName))}
                    className={`${pill(design.win?.id === x.id)} block w-full py-2 text-left`}>
                    <span className="block truncate">{x.trophy ? `Wanderpokal ${x.title}` : x.title}</span>
                    <span className="block truncate text-xs font-normal text-subtle">{x.detail}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Was soll zu sehen sein?">
            <button type="button" aria-pressed={design.showPhoto} onClick={togglePhoto} className={`${pill(design.showPhoto)} px-2`}>{design.team ? "Bilder" : "Bild"}</button>
            <button type="button" aria-pressed={design.showName} onClick={() => patch({ showName: !design.showName })} className={`${pill(design.showName)} px-2`}>Name</button>
            <button type="button" aria-pressed={design.showLogo} onClick={() => patch({ showLogo: !design.showLogo })} className={`${pill(design.showLogo)} px-2`}>OMA-Logo</button>
          </div>
          {usesPhoto && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={!avatarSrc} aria-pressed={source === "avatar"} onClick={() => { setSource("avatar"); patch({ zoom: 1, offsetX: 0, offsetY: 0 }); }}
                className={`${pill(source === "avatar")} flex items-center justify-center gap-2`}>
                <User className="size-4" /> Profilbild
              </button>
              <button type="button" aria-pressed={source === "upload"} onClick={() => fileRef.current?.click()} className={`${pill(source === "upload")} flex items-center justify-center gap-2`}>
                <ImagePlus className="size-4" /> Eigenes Bild
              </button>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" aria-label="Eigenes Bild wählen" className="sr-only" tabIndex={-1} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
          {design.showName && (
            <>
              <Input label={design.team ? "Teamname" : "Name"} value={design.name} onChange={(e) => patch({ name: e.target.value })} maxLength={40} />
              <Input label="Unterzeile" value={design.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} maxLength={50} placeholder="Leer lassen für nur den Namen" />
              {formatKey === "pause" && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Text fürs Pausenbild">
                  {PAUSE_LINES.map((l) => <button key={l} type="button" aria-pressed={design.subtitle === l} onClick={() => patch({ subtitle: l })} className={pill(design.subtitle === l)}>{l}</button>)}
                </div>
              )}
              {infoOptions.length > 0 && mode === "self" && (
                <div className="space-y-1.5" role="group" aria-label="Aus deinem Profil">
                  <span className="text-sm font-semibold text-fg">Aus deinem Profil</span>
                  <div className="flex flex-wrap gap-2">
                    {infoOptions.map((i) => (
                      <button key={i.key} type="button" aria-pressed={design.infos[i.key]} onClick={() => setDesign((d) => ({ ...d, infos: { ...d.infos, [i.key]: !d.infos[i.key] } }))} className={pill(design.infos[i.key])}>{i.label}</button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </Card>

        {!design.team && <Card className="space-y-3">
          <h2 className="font-bold text-fg">3 · Anordnung</h2>
          <div className="grid grid-cols-2 gap-2">
            {LAYOUTS.filter((l) => l.key !== "motif" || isMotif).map((l) => (
              <button key={l.key} type="button" aria-pressed={design.layout === l.key}
                onClick={() => setDesign((d) => ({ ...withLayout(d, l.key), showPhoto: d.showPhoto || photoFillsBackground(l.key) }))}
                className={`${pill(design.layout === l.key)} flex flex-col items-start py-2 text-left`}>
                <span>{l.label}</span>
                <span className="text-xs font-normal text-subtle">{l.hint}</span>
              </button>
            ))}
          </div>
        </Card>}

        <Card className="py-1 sm:py-2">
          <h2 className="sr-only">Anpassen</h2>
          <Section title="Platz und Größe anpassen">
            {targetBox ? (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Was möchtest du verschieben?">
                  {([["both", "Beides"], ["photo", design.team ? "Bilder" : "Bild"], ["text", "Name"], ["logo", "Logo"]] as const)
                    .filter(([k]) => (k === "both" ? boxes.photo && boxes.text : boxes[k]))
                    .map(([k, label]) => (
                      <button key={k} type="button" aria-pressed={target === k} onClick={() => setSelected(k === "both" ? null : k)} className={pill(target === k)}>{label}</button>
                    ))}
                </div>
                <div className="flex items-center gap-4">
                  <div className="grid aspect-video w-32 shrink-0 grid-cols-3 gap-1 rounded-control border border-line p-1" role="group" aria-label="Fester Platz">
                    {([0, 1, 2] as const).flatMap((row) => ([0, 1, 2] as const).map((col) => (
                      <button key={`${row}${col}`} type="button" onClick={() => place(col, row)}
                        aria-label={`${["Oben", "Mitte", "Unten"][row]} ${["links", "mittig", "rechts"][col]}`}
                        className="grid place-items-center rounded bg-surface-3 hover:bg-primary-soft">
                        <span className="size-1.5 rounded-full bg-subtle" />
                      </button>
                    )))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Range label="Größe" min={0.3} max={3} step={0.05} value={scaleValue} format={(v) => `${Math.round(v * 100)} %`} onChange={scaleTargets} />
                  </div>
                </div>
                <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} disabled={!Object.keys(own).length}
                  onClick={() => setDesign((d) => withoutOverrides(d, frameKey))}>Zurück zur Anordnung</Button>
              </>
            ) : <p className="text-sm text-muted">Schalte oben Bild, Name oder Logo ein.</p>}
          </Section>

          {(usesPhoto || (design.team && design.showPhoto)) && (
            <Section title={design.team ? "Bilder anpassen" : "Bild anpassen"}>
              {design.showPhoto && !photoFillsBackground(design.layout) && (
                <>
                  <Pills label="Form" cols="grid-cols-2" options={design.team ? SHAPES.filter((x) => x.key !== "free") : SHAPES} value={shape} onPick={(k) => patch({ shape: k })} />
                  {shape === "free" && <p className="text-xs text-subtle">Zeigt das ganze Bild ohne Beschnitt — ideal für PNGs mit durchsichtigem Hintergrund.</p>}
                  <Pills label={shape === "free" ? "Leuchten" : "Rahmen"} cols="grid-cols-2" value={frame} onPick={(k) => patch({ frame: k })}
                    options={shape === "free" ? FRAMES.filter((f) => f.key !== "line")
                      : shopFrame && !design.team ? [...FRAMES, { key: "shop" as const, label: `Shop: ${shopFrame.name}` }] : FRAMES} />
                  {shopAura && shape !== "free" && !design.team && (
                    <label className="flex min-h-10 items-center gap-2 text-sm text-fg">
                      <input type="checkbox" checked={design.aura} onChange={(e) => patch({ aura: e.target.checked })} className="size-4 accent-[var(--color-primary)]" />
                      Deine Aura „{shopAura.name}“ zeigen
                    </label>
                  )}
                </>
              )}
              {usesPhoto && <div className="space-y-3">
                <Range label="Zoom" min={1} max={3} step={0.05} value={design.zoom} format={(v) => `${v.toFixed(1)}×`} onChange={(zoom) => patch({ zoom })} />
                {shape !== "free" || photoFillsBackground(design.layout) ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Range label="Ausschnitt waagerecht" min={-1} max={1} step={0.02} value={design.offsetX} onChange={(offsetX) => patch({ offsetX })} />
                    <Range label="Ausschnitt senkrecht" min={-1} max={1} step={0.02} value={design.offsetY} onChange={(offsetY) => patch({ offsetY })} />
                  </div>
                ) : null}
              </div>}
            </Section>
          )}

          {design.showName && (
            <Section title="Schrift anpassen">
              <Pills label="Schriftart" options={FONTS} value={design.font} onPick={(font) => patch({ font })} />
              <Pills label="Stil" cols="grid-cols-2" value={design.textStyle} onPick={(textStyle) => patch({ textStyle })}
                options={shopName ? [...TEXT_STYLES, { key: "shop" as const, label: `Shop: ${shopName.name}` }] : TEXT_STYLES} />
              {design.textStyle !== "gradient" && design.textStyle !== "shop" && (
                <div className="space-y-1.5">
                  <span className="text-sm font-semibold text-fg">Schriftfarbe</span>
                  <div className="flex gap-2">
                    {[[WHITE, "Weiß"], [design.colors.a, "Farbe 1"], [design.colors.b, "Farbe 2"]].map(([hex, label]) => (
                      <button key={label} type="button" aria-label={label} title={label} aria-pressed={design.textColor === hex} onClick={() => patch({ textColor: hex })}
                        className={`size-9 rounded-full border-2 ${design.textColor === hex ? "border-primary" : "border-line"}`} style={{ background: hex }} />
                    ))}
                    <ColorButton label="Eigene Schriftfarbe" value={design.textColor} on={customText} empty={!customText} onChange={(textColor) => patch({ textColor })} />
                  </div>
                </div>
              )}
              <label className="flex min-h-10 items-center gap-2 text-sm text-fg">
                <input type="checkbox" checked={design.uppercase} onChange={(e) => patch({ uppercase: e.target.checked })} className="size-4 accent-[var(--color-primary)]" />
                Alles in Großbuchstaben
              </label>
            </Section>
          )}
        </Card>

        <Card className="space-y-3">
          <div>
            <h2 className="font-bold text-fg">{design.team ? 3 : 4} · Format</h2>
            <p className="text-xs text-subtle">Tipp ein Format an, um es einzeln anzupassen. Mit Häkchen kommt es in den gemeinsamen Download.</p>
          </div>
          <FormatPicker value={formatKey} onChange={(k) => { setFormatKey(k); setSelected(null); }} picked={picked} onPicked={setPicked}
            design={design} images={images} profile={profile} fonts={fonts} />
          {formatKey === "discord" && <p className="text-xs text-subtle">Ein Banner im Discord-Profil braucht Nitro. Die Ränder können dort leicht beschnitten werden.</p>}
        </Card>

        <Button size="lg" className="w-full" loading={exporting === "one"} disabled={!fonts || !!exporting} icon={<Download className="size-5" />} onClick={() => exportFormats("one")}>
          {format.label} herunterladen
        </Button>
        <Button size="lg" variant="secondary" className="w-full" loading={exporting === "many"} disabled={!fonts || !!exporting || !picked.length} icon={<Download className="size-5" />} onClick={() => exportFormats("many")}>
          {picked.length === 1 ? "1 angehaktes Format" : `${picked.length} angehakte Formate`} herunterladen
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-subtle">
          <Wand2 className="size-3.5" /> Mehrere Formate kommen zusammen als ZIP-Datei
        </p>
      </div>
    </div>
  );
}
