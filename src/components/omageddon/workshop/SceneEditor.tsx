"use client";
// OMAgeddon-Werkstatt — eine Szene auf der Bühne: Du schreibst direkt in die Sprechblase

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Eye, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LIMITS, MOODS, PICTURES, SCENE_SLOTS, SECTIONS, SPEAKERS, type Campaign, type CampaignScene } from "@/lib/omageddon/campaign";
import { HERO_IDS, ROOMS } from "@/lib/omageddon/data";
import { SPEAKER_NAMES, type SceneAt, type Speaker, type StoryLine } from "@/lib/omageddon/story";
import type { StoryFacts } from "@/lib/omageddon/story-events";
import { portrait, SceneFigure } from "../Story";
import type { Change } from "./CampaignEditor";
import { FactsPanel } from "./EventLink";
import { BOX, FIELD, GO, Group, HINT, PILL, Stage, Switch, TextArea, TextField, tile } from "./shell";

const MOOD_NAMES = MOODS.map((m) => [m, { normal: "Normal", level: "Fröhlich", low: "Bedrückt" }[m]] as const);
const PICTURE_NAMES = [["", "Keins"], ...PICTURES.map((p) => [p, { freunde: "Gründer", alle: "Alle", hirsch: "Hirsch" }[p]] as const)] as const;
const isHero = (who: Speaker) => HERO_IDS.some((h) => h === who);
const nameOf = (who: Speaker) => SPEAKER_NAMES[who] || "Erzähler";
export const roomAt = (c: Campaign, at: SceneAt) => c.rooms[at === "sieg" ? 0 : SECTIONS.findIndex(([, to]) => at <= to)];
export const sceneReady = (s: CampaignScene): boolean => s.lines.length > 0 && s.lines.every((l) => l.text.trim());

function Face({ line, className }: { line: StoryLine; className: string }) {
  const src = portrait(line);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" draggable={false} className={`object-contain ${className}`} /> : <BookOpen className={`text-coin ${className} p-[12%]`} aria-hidden />;
}
/** Erzähler hat kein Gesicht, seine Kachel ist dunkel */
const faceTile = (who: Speaker, on: boolean) => `${tile(on)} ${who === "erzaehler" ? "bg-[#3a2a2c]! hover:brightness-125" : ""}`;

interface Props { c: Campaign; at: SceneAt; change: Change; undo: () => void; /** Bei dieser Zeile beginnen */ startLine: number; /** Fakten zum verknüpften Event; „keins“: nicht verknüpft */ facts: StoryFacts | null | undefined | "keins"; onPlay: () => void }
export function SceneEditor({ c, at, change, undo, startLine, facts, onPlay }: Props) {
  const i = SCENE_SLOTS.indexOf(at), s = c.scenes[i], count = s.lines.length, room = roomAt(c, at);
  const [picked, setN] = useState(startLine);
  // Nach „Rückgängig“ können Zeilen fehlen
  const n = Math.max(0, Math.min(picked, count - 1)), line = s.lines[n] as StoryLine | undefined;
  const box = useRef<HTMLTextAreaElement>(null), strip = useRef<HTMLOListElement>(null), write = useRef(false);
  useEffect(() => {
    strip.current?.children[n]?.scrollIntoView({ block: "nearest", inline: "center" });
    if (!write.current) return;
    write.current = false;
    box.current?.focus();
  }, [n, count]);

  const set = (part: Partial<CampaignScene>, key?: string) => change({ scenes: c.scenes.map((x, k) => (k === i ? { ...x, ...part } : x)) }, key);
  const edit = (part: Partial<StoryLine>, key?: string) => set({ lines: s.lines.map((x, k) => (k === n ? { ...x, ...part } : x)) }, key);
  const add = () => {
    // Im Gespräch wechseln sich zwei meistens ab
    const last = s.lines.at(-1), before = s.lines.at(-2), who: Speaker = !last ? "erzaehler" : before && before.who !== last.who && before.who !== "erzaehler" ? before.who : last.who === "oma" ? "erzaehler" : "oma";
    write.current = true;
    set({ lines: [...s.lines, { who, text: "" }] });
    setN(count);
  };
  const next = () => {
    if (n < count - 1) { write.current = true; setN(n + 1); }
    else if (line?.text.trim() && count < LIMITS.lines) add();
  };
  const move = (by: -1 | 1) => { const l = [...s.lines]; [l[n], l[n + by]] = [l[n + by], l[n]]; set({ lines: l }); setN(n + by); };
  const remove = () => { set({ lines: s.lines.filter((_, k) => k !== n) }); setN(Math.max(0, n - 1)); toast("Zeile gelöscht", { id: "werkstatt-weg", action: { label: "Rückgängig", onClick: undo } }); };

  const where = at === "sieg" ? "Nach dem Sieg" : at === 1 ? "Zum Start" : `Vor Welle ${at}`, small = `${PILL} grow min-h-10! px-3!`;
  return (
    <div className="grid gap-3 split:min-h-0 split:grow split:grid-cols-[minmax(0,1fr)_330px] short:grid-cols-[minmax(0,1fr)_280px]!">
      <Stage room={room} label="Bühne" className="flex min-h-[29rem] flex-col justify-end p-2.5 split:min-h-0 lg:p-4 short:p-2">
        <div className="absolute inset-x-3 top-2.5 text-center [text-shadow:0_2px_8px_#000] lg:top-4 short:right-[62%] short:top-2 short:text-left">
          <p className="text-xs font-semibold text-white/85">{where}, {ROOMS[room].name}</p>
          <h2 className="text-lg font-extrabold leading-tight [overflow-wrap:anywhere] lg:text-2xl short:text-sm">{s.title || (count ? "Noch ohne Titel" : "Noch keine Szene")}</h2>
        </div>
        {!line ? (
          <div className="m-auto max-w-sm pt-14 text-center">
            <p className="mb-4 text-sm font-semibold [text-shadow:0_1px_4px_#000]">Hier kann eine Szene laufen. Ohne Text fällt sie einfach weg.</p>
            <button type="button" className={GO} onClick={add}><Plus size={17} aria-hidden /> Szene schreiben</button>
          </div>
        ) : <>
          <div aria-hidden className="mx-auto flex h-[min(24dvh,13rem)] w-full max-w-xl items-end justify-center lg:h-[30dvh] short:h-[24dvh]"><SceneFigure line={line} withAlly={false} /></div>
          <div className="mx-auto w-full max-w-2xl">
            <p className="mb-1 text-center text-sm font-extrabold text-coin [text-shadow:0_1px_4px_#000] short:text-xs">{nameOf(line.who)}</p>
            <textarea ref={box} data-field={`line-${n}`} aria-label={`Zeile ${n + 1}, ${nameOf(line.who)}`} value={line.text} maxLength={LIMITS.text} rows={2} enterKeyHint="next" placeholder={`Was sagt ${line.who === "erzaehler" ? "der Erzähler" : nameOf(line.who)}?`}
              onChange={(e) => edit({ text: e.target.value }, `t${i}.${n}`)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); next(); } }}
              className={`${FIELD} resize-none lg:text-lg short:py-1 ${line.who === "erzaehler" ? "italic" : ""}`} />
            <p className="mt-1 flex justify-between text-xs text-white/85"><span className="short:hidden">Enter: nächste Zeile</span><span className="tabular-nums">{line.text.length} von {LIMITS.text}</span></p>
          </div>
          <ol ref={strip} aria-label="Zeilen der Szene" className="mx-auto mt-1 flex max-w-full gap-2.5 overflow-x-auto px-2 pb-1 pt-2 [scrollbar-width:none]">
            {s.lines.map((l, k) => (
              <li key={k} className="shrink-0">
                <button type="button" onClick={() => setN(k)} aria-pressed={k === n} aria-label={`Zeile ${k + 1}, ${nameOf(l.who)}: ${l.text || "noch leer"}`} title={l.text || "Noch leer"} className={`${faceTile(l.who, k === n)} size-12 lg:size-14 short:size-10`}>
                  <Face line={l} className="size-[82%]" />
                  <span aria-hidden className={`absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full text-xs font-extrabold shadow ${l.text.trim() ? "bg-coin text-[#2a1a00]" : "bg-danger text-white"}`}>{l.text.trim() ? k + 1 : "!"}</span>
                </button>
              </li>
            ))}
            {count < LIMITS.lines && <li className="shrink-0"><button type="button" onClick={add} aria-label="Zeile anfügen" title="Zeile anfügen" className="grid size-12 place-items-center rounded-xl border-2 border-dashed border-white/50 bg-black/50 hover:border-primary lg:size-14 short:size-10"><Plus size={22} aria-hidden /></button></li>}
          </ol>
        </>}
      </Stage>
      <div className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
        {line && <>
          <Group label="Wer spricht?" note={nameOf(line.who)}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(3.1rem,1fr))] gap-2">
              {SPEAKERS.map((who) => <button key={who} type="button" aria-pressed={who === line.who} aria-label={nameOf(who)} title={nameOf(who)} onClick={() => edit({ who, mood: undefined, picture: undefined })} className={`${faceTile(who, who === line.who)} aspect-square`}><Face line={{ who, text: "" }} className="size-[82%]" /></button>)}
            </div>
          </Group>
          {isHero(line.who) && <Group label="Gesicht"><Switch label="Gesichtsausdruck" value={line.mood ?? "normal"} options={MOOD_NAMES} onChange={(mood) => edit({ mood })} /></Group>}
          {line.who === "erzaehler" && <Group label="Bild dazu"><Switch label="Bild" value={(line.picture ?? "") as (typeof PICTURE_NAMES)[number][0]} options={PICTURE_NAMES} onChange={(p) => edit({ picture: p || undefined })} /></Group>}
          <TextField label="Titel der Szene" field="scene-title" value={s.title} max={LIMITS.sceneTitle} onChange={(e) => set({ title: e.target.value }, `st${i}`)} />
          <Group label={`Zeile ${n + 1} von ${count}`}>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={small} disabled={n === 0} onClick={() => move(-1)}><ArrowLeft size={15} aria-hidden /> Früher</button>
              <button type="button" className={small} disabled={n === count - 1} onClick={() => move(1)}>Später <ArrowRight size={15} aria-hidden /></button>
              <button type="button" className={small} onClick={remove}><Trash2 size={15} aria-hidden /> Löschen</button>
            </div>
          </Group>
        </>}
        {at === "sieg" && <TextArea label="Text auf dem Endbildschirm" field="won" hint="Steht dort nach dem Sieg und schließt die Geschichte ab." value={c.won} max={LIMITS.won} onChange={(e) => change({ won: e.target.value }, "won")} />}
        {facts !== "keins" && <FactsPanel facts={facts} />}
        {!line && at !== "sieg" && <p className={HINT}>Szenen laufen vor den Wellen und nach dem Sieg. Kurze Sätze wirken am besten, zwei bis sechs Zeilen reichen.</p>}
        {line && <div className="mt-auto hidden split:block"><button type="button" className={`${PILL} w-full`} disabled={!sceneReady(s)} title={sceneReady(s) ? undefined : "Erst alle Zeilen ausfüllen"} onClick={onPlay}><Eye size={17} aria-hidden /> Szene abspielen</button></div>}
      </div>
    </div>
  );
}
