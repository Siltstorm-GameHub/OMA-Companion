"use client";
// ============================================
// OMAgeddon-Werkstatt — eine Kampagne bearbeiten: oben die Strecke, darunter die Bühne für das, was man dort antippt
// ============================================

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Eye, Gauge, LoaderCircle, Play, Settings2, TriangleAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { campaignPrint, cleanCampaign, findProblems, isSpot, LIMITS, SCENE_SLOTS, scenesDone, SECTIONS, usedSlots, waveCount, type Campaign, type Problem, type Spot } from "@/lib/omageddon/campaign";
import type { Draft } from "@/lib/omageddon/campaigns";
import type { SceneAt } from "@/lib/omageddon/story";
import { StoryCard } from "../StoryCard";
import { SceneView } from "../Story";
import { testedState } from "../trial";
import { SubView } from "../ui";
import { saveDraft, send } from "./api";
import { openDraft, type DraftStore } from "./draft";
import { LengthChoice } from "./CampaignList";
import { EventSelect, useStoryFacts, type EventOption } from "./EventLink";
import { Route } from "./Route";
import { roomAt, SceneEditor, sceneReady } from "./SceneEditor";
import { Ask, BOX, GO, GOLD, HEAD, HINT, PILL, Shell, StatusTag, TextArea, TextField, Title, Window, type Question } from "./shell";
import { TestPanel, useMeasure } from "./TestPanel";
import { RoomEditor, WaveEditor } from "./WaveEditor";

/** `key`: Tippen im selben Feld zählt beim Rückgängigmachen als ein Schritt */
export type Change = (part: Partial<Campaign>, key?: string) => void;
export interface EditorProps { draft: Draft; /** Gespielte Events zur Auswahl */ events: EventOption[]; /** Mitglieder kennen ALLY noch nicht */ secret: boolean }

/** Wo man zuletzt war, damit man nach dem Probespielen dort weitermacht */
interface Place { spot: Spot; from: number; danger: number }
const placeKey = (id: string) => `omageddon-werkstatt-ort-${id}`;
function lastPlace(id: string): Partial<Place> { try { return (JSON.parse(sessionStorage.getItem(placeKey(id)) ?? "{}") ?? {}) as Partial<Place>; } catch { return {}; } }
const num = (v: unknown, max: number) => (Number.isInteger(v) && Number(v) >= 1 && Number(v) <= max ? Number(v) : 1);
const list = "/games/omageddon/workshop";

export default function CampaignEditor({ draft, secret, events }: EditorProps) {
  const [store] = useState<DraftStore>(() => openDraft(draft, saveDraft));
  const { campaign: c, stand, livePrint, saving, dirty, error, undos } = useSyncExternalStore(store.subscribe, store.get), { id } = store;
  const router = useRouter();
  const [was] = useState(() => lastPlace(id));
  const [target, setTarget] = useState<{ spot: Spot; field?: string; n: number }>(() => ({ spot: was.spot ?? (draft.campaign.story ? "s1" : "daten"), n: 0 }));
  const [from, setFrom] = useState(() => num(was.from, 10)), [danger, setDanger] = useState(() => num(was.danger, 5));
  const [menu, setMenu] = useState(false), [asking, setAsking] = useState<Question | null>(null), [publishing, setPublishing] = useState(false), [playing, setPlaying] = useState<SceneAt | null>(null), [busy, setBusy] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const measure = useMeasure(id), facts = useStoryFacts(c.eventId);
  const clean = cleanCampaign(c), problems = findProblems(clean, secret), print = campaignPrint(clean);
  // Nach dem Kürzen oder Zurücknehmen kann es die Stelle nicht mehr geben
  const spot: Spot = isSpot(target.spot, c.length) ? target.spot : "daten", changed = print !== livePrint, live = stand.status === "offen";
  const change = store.change;

  const go = (to: Spot, field?: string) => { setMenu(false); setTarget((t) => ({ spot: to, field, n: t.n + 1 })); if (to[0] === "w") setFrom(Number(to.slice(1))); };
  useEffect(() => { try { sessionStorage.setItem(placeKey(id), JSON.stringify({ spot, from, danger } satisfies Place)); } catch { /* dann beginnt man von vorn */ } }, [id, spot, from, danger]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    if (target.field) body.current?.querySelector<HTMLElement>(`[data-field="${target.field}"]`)?.focus();
  }, [target]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void store.flush(); };
    const keys = (e: KeyboardEvent) => {
      // In Textfeldern macht der Browser selbst rückgängig
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z" || (e.target as HTMLElement).closest("input, textarea, select")) return;
      e.preventDefault();
      store.undo();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", keys);
    return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("keydown", keys); void store.flush(); };
  }, [store]);
  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const leave = async () => {
    if (await store.flush()) { router.push(list); router.refresh(); return; }
    setAsking({ title: "Ohne Speichern gehen?", text: "Deine letzten Änderungen konnten nicht gespeichert werden und gehen verloren.", yes: "Trotzdem gehen", danger: true, onYes: () => { store.drop(); router.push(list); } });
  };
  const tryOut = async (wave: number) => {
    setBusy(true);
    if (await store.flush()) router.push(`${list}/${id}/probe?ab=${wave}&stufe=${danger}`);
    else { setBusy(false); toast.error("Erst speichern, dann testen: Das Speichern hat gerade nicht geklappt."); }
  };
  const publish = async () => {
    setBusy(true);
    const ok = await store.publish();
    setBusy(false);
    if (!ok) { toast.error(store.get().error?.text ?? "Das hat nicht geklappt."); return; }
    setPublishing(false);
    toast.success("Veröffentlicht.");
  };
  const withdraw = () => setAsking({
    title: "Kampagne zurückziehen?", text: "Mitglieder sehen sie dann nicht mehr. Bestwerte bleiben erhalten, und du kannst sie jederzeit wieder veröffentlichen.", yes: "Zurückziehen", danger: true,
    onYes: () => void (async () => {
      // Erst sichern: Beides ändert den Stand auf dem Server
      if (!(await store.flush())) { toast.error("Erst muss das Speichern klappen."); return; }
      const r = await send<{ stamp: string }>("PATCH", { action: "withdraw", id });
      if (r) { store.withdrawn(r.stamp); toast.success("Zurückgezogen."); }
    })(),
  });

  const at: SceneAt | null = spot === "ssieg" ? "sieg" : spot[0] === "s" ? Number(spot.slice(1)) : null, scene = at === null ? null : c.scenes[SCENE_SLOTS.indexOf(at)];
  const nr = Number(spot.slice(1)), room = at !== null ? roomAt(c, at) : spot[0] === "w" ? c.rooms[SECTIONS.findIndex(([, to]) => nr <= to)] : spot[0] === "r" ? c.rooms[nr] : c.rooms[0];
  const event = events.find((e) => e.id === c.eventId);
  const overlay = playing !== null ? (
    <SubView><div className="absolute inset-0 z-10 bg-canvas"><SceneView place={{ name: c.title || "Ohne Titel", room: roomAt(c, playing), trip: true }} scene={{ at: playing, ...clean.scenes[SCENE_SLOTS.indexOf(playing)] }} onDone={() => setPlaying(null)} last="Fertig" /></div></SubView>
  ) : asking ? <Ask q={asking} onClose={() => setAsking(null)} /> : publishing ? <PublishWindow id={id} c={clean} print={print} event={event} again={live} busy={busy} onClose={() => setPublishing(false)} onYes={() => void publish()} /> : null;

  const state = error ? <span className="inline-flex items-center gap-1 text-[#ff9c8f]"><TriangleAlert size={14} aria-hidden /> Nicht gespeichert</span>
    : dirty || saving ? <span className="inline-flex items-center gap-1 text-white/80"><LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden /> Speichert</span>
    : <span className="inline-flex items-center gap-1 text-[#8ff5cf]"><Check size={14} aria-hidden /> Gespeichert</span>;
  const headPill = (to: Spot, name: string, Icon: typeof Gauge) => <span className="hidden lg:contents short:contents"><button type="button" onClick={() => go(to)} aria-current={spot === to ? "true" : undefined} className={`${PILL} ${spot === to ? "border-primary! text-primary-fg" : ""}`}><Icon size={17} aria-hidden /> <span className="short:hidden xl:inline">{name}</span><span className="sr-only xl:hidden">{name}</span></button></span>;

  return (
    <Shell label={`Kampagne „${c.title || "Ohne Titel"}“ bearbeiten`} room={room} overlay={overlay}>
      <header className="relative z-10 flex shrink-0 items-center gap-2 lg:gap-3">
        <button type="button" onClick={() => void leave()} aria-label="Zurück zur Werkstatt" className={`${PILL} max-lg:w-11 max-lg:px-0! short:w-9`}><ArrowLeft size={18} aria-hidden /><span className="max-lg:hidden short:hidden">Werkstatt</span></button>
        <div className="flex min-w-0 grow flex-col lg:flex-row lg:items-center lg:gap-3">
          <Title className="truncate py-1 text-base leading-tight! max-lg:[-webkit-text-stroke:4px_#4a2412]! lg:pl-1 lg:text-2xl xl:text-3xl short:text-sm">{c.title || "Ohne Titel"}</Title>
          <span className="flex items-center gap-2 text-xs font-bold lg:contents lg:text-sm"><span className="max-sm:hidden"><StatusTag status={stand.status} changed={changed} /></span><span role="status" className="whitespace-nowrap lg:ml-auto">{state}</span></span>
        </div>
        <button type="button" onClick={store.undo} disabled={!undos} aria-label="Rückgängig" title="Rückgängig" className={`${PILL} w-11 px-0! short:w-9`}><Undo2 size={18} aria-hidden /></button>
        {headPill("daten", "Grunddaten", Settings2)}
        {headPill("test", "Testen", Gauge)}
        <GoldButton problems={problems} done={live && !changed} again={live} open={menu} setOpen={setMenu} go={go} busy={busy || !!error} onPublish={() => setPublishing(true)} />
      </header>
      {error && (
        <p role="alert" className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#7a1f1f] px-3 py-2 text-sm font-semibold">
          {error.text}{error.stale ? "" : " Dein Text bleibt hier stehen, wir versuchen es gleich noch einmal."}
          {error.stale ? <button type="button" className={PILL} onClick={() => { store.drop(); window.location.reload(); }}>Neu laden</button> : <button type="button" className={PILL} disabled={saving} onClick={() => void store.flush()}>Jetzt speichern</button>}
        </p>
      )}
      <div ref={body} className="flex min-h-0 grow flex-col gap-3 overflow-y-auto overflow-x-hidden -mx-3 px-3 pb-1 split:overflow-hidden short:gap-2">
        <Route c={c} spot={spot} problems={problems} go={go} />
        {at !== null && <SceneEditor key={`${spot}-${target.n}`} c={c} at={at} change={change} undo={store.undo} startLine={target.field?.startsWith("line-") ? Number(target.field.slice(5)) : 0} facts={c.eventId ? facts : "keins"} onPlay={() => setPlaying(at)} />}
        {spot[0] === "w" && <WaveEditor c={c} n={nr} change={change} onTry={() => void tryOut(nr)} />}
        {spot[0] === "r" && <RoomEditor c={c} section={nr} change={change} />}
        {spot === "test" && <TestPanel c={c} from={from} danger={danger} setFrom={setFrom} setDanger={setDanger} measure={measure} busy={busy} onTry={() => void tryOut(Math.min(from, waveCount(c.length)))} />}
        {spot === "daten" && (
          <div className="grid gap-3 split:min-h-0 split:grow split:grid-cols-2">
            <section className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
              <h2 className={HEAD}>Grunddaten</h2>
              <TextField label="Titel" field="title" value={c.title} max={LIMITS.title} onChange={(e) => change({ title: e.target.value }, "title")} />
              <TextArea label="Beschreibung" field="story" hint="Ein, zwei Sätze: Worum geht es? Steht auf der Karte und vor dem Start." value={c.story} max={LIMITS.story} onChange={(e) => change({ story: e.target.value }, "story")} />
              <LengthChoice value={c.length} onChange={(length) => change({ length })} />
              <p className={`${HINT} -mt-3!`}>Stellst du auf „Kurz“, bleiben die späteren Wellen und Szenen gespeichert.</p>
              <TextField label="Name des Gegenspielers" hint="Unter diesem Namen stehen die Ansagen vor den Wellen. Bild und Name des Endgegners bleiben." value={c.villain} max={LIMITS.villain} onChange={(e) => change({ villain: e.target.value }, "villain")} />
              <EventSelect value={c.eventId} events={events} onChange={(eventId) => change({ eventId })} />
              <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm font-semibold"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={c.founders} onChange={(e) => change({ founders: e.target.checked })} /><span>Die Gründer sind in den Räumen zu sehen<span className={`block font-medium ${HINT}`}>Erle, Kleinholz und Siltstorm sitzen und stehen in Reisebus, Raststätte, Kurpark und Verkaufssaal dabei.</span></span></label>
            </section>
            <section className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
              <div><h2 className={HEAD}>So sehen es alle</h2><p className={HINT}>Diese Karte steht nach dem Veröffentlichen bei OMAgeddon unter „Geschichten“.</p></div>
              <StoryCard campaign={clean} note="Noch nicht gewonnen" event={event && <b>{event.title}, {event.date}</b>} />
              {live && <div className="mt-auto"><button type="button" className={PILL} disabled={busy} onClick={withdraw}>Kampagne zurückziehen</button><p className={HINT}>Fassung {stand.version} ist veröffentlicht.{changed && " Deine neuen Änderungen sieht noch niemand."}</p></div>}
            </section>
          </div>
        )}
      </div>
      <footer className="flex shrink-0 gap-2 split:hidden">
        {scene && <button type="button" className={`${PILL} grow basis-0`} disabled={!sceneReady(scene)} onClick={() => setPlaying(at)}><Eye size={17} aria-hidden /> Abspielen</button>}
        <button type="button" className={`${spot === "test" ? PILL : GO} grow basis-0`} disabled={spot === "test"} onClick={() => go("test")}><Play size={15} fill="currentColor" aria-hidden /> Testen</button>
      </footer>
    </Shell>
  );
}

/** Solange etwas fehlt, führt der Knopf hin; danach veröffentlicht er */
function GoldButton({ problems, done, again, open, setOpen, go, busy, onPublish }: { problems: Problem[]; /** Alles veröffentlicht, nichts Neues */ done: boolean; again: boolean; open: boolean; setOpen: (o: boolean) => void; go: (s: Spot, field?: string) => void; busy: boolean; onPublish: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open, setOpen]);
  const n = problems.length;
  if (!n) return done ? <span className={`${PILL} text-[#8ff5cf]`}><Check size={16} aria-hidden /> <span className="max-sm:sr-only">Veröffentlicht</span></span> : <button type="button" className={GOLD} disabled={busy} onClick={onPublish}>{again ? <><span className="max-lg:hidden">Änderungen veröffentlichen</span><span className="lg:hidden">Aktualisieren</span></> : "Veröffentlichen"}</button>;
  return (
    <div ref={box} className="static shrink-0 sm:relative">
      <button type="button" className={GOLD} aria-expanded={open} onClick={() => setOpen(!open)}>Noch {n} {n === 1 ? "Ding" : "Dinge"} <ChevronDown size={16} className={`max-sm:hidden transition ${open ? "rotate-180" : ""}`} aria-hidden /></button>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-2.5 max-h-[70dvh] overflow-y-auto rounded-2xl border-3 border-coin bg-[#fff8ea] p-3 text-[#2a1a1f] shadow-[0_12px_40px_#000c] sm:left-auto sm:w-96">
          <h2 className="font-extrabold">Vor dem Veröffentlichen fehlt noch</h2>
          <ol className="mt-2 space-y-2">
            {problems.map((p, i) => <li key={p.text}><button type="button" onClick={() => go(p.spot, p.field)} className="flex w-full items-center gap-2.5 rounded-xl bg-[#eadfce] px-2.5 py-2 text-left text-sm font-semibold leading-snug hover:bg-[#dccdb6]"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-coin text-xs font-extrabold">{i + 1}</span><span className="grow">{p.text}</span><span aria-hidden className="shrink-0 font-extrabold text-[#0f766e]">Hin ›</span></button></li>)}
          </ol>
        </div>
      )}
    </div>
  );
}

function PublishWindow({ id, c, print, event, again, busy, onClose, onYes }: { id: string; c: Campaign; print: string; event?: EventOption; again: boolean; busy: boolean; onClose: () => void; onYes: () => void }) {
  const [tested] = useState(() => testedState(localStorage, id, print)), scenes = scenesDone(c)[0], waves = waveCount(c.length), missing = usedSlots(c.length).length - scenes;
  const row = (ok: boolean, text: string) => <li className="flex items-start gap-2">{ok ? <Check size={17} className="mt-0.5 shrink-0 text-[#8ff5cf]" aria-hidden /> : <TriangleAlert size={17} className="mt-0.5 shrink-0 text-coin" aria-hidden />}{text}</li>;
  return (
    <Window title="So sehen es alle" onClose={onClose} wide>
      <p className="mb-3 text-center text-sm text-white/85">{again ? "Mitglieder spielen ab dem nächsten Lauf die neue Fassung. Angefangene Läufe zählen noch." : "Diese Karte steht nach dem Veröffentlichen bei OMAgeddon unter „Geschichten“."}</p>
      <StoryCard campaign={c} note="Noch nicht gewonnen" event={event && <b>{event.title}, {event.date}</b>} />
      <ul className="mt-4 space-y-1.5 text-sm">
        {row(true, `${scenes} ${scenes === 1 ? "Szene" : "Szenen"}, ${waves} Wellen, ${waves / 5 === 1 ? "ein Endgegner" : "zwei Endgegner"}${missing ? `. ${missing === 1 ? "Eine leere Szene fällt" : `${missing} leere Szenen fallen`} weg` : ""}`)}
        {event && row(true, "Steht auch auf der Seite des Events")}
        {tested === "ja" ? row(true, "Du hast diese Fassung probegespielt") : row(false, tested === "alt" ? "Du hast sie seit der letzten Änderung nicht probegespielt" : "Du hast sie auf diesem Gerät noch nicht probegespielt")}
      </ul>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" data-pad-back="" className={PILL} onClick={onClose}>Noch nicht</button>
        <button type="button" data-pad-default="" className={GOLD} disabled={busy} onClick={onYes}>{busy ? "Wird veröffentlicht …" : "Jetzt veröffentlichen"}</button>
      </div>
    </Window>
  );
}
