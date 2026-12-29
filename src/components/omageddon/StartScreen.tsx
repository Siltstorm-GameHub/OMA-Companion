"use client";
// ============================================
// OMAgeddon — Startbildschirm: Titelbild mit der Figur in der Mitte, drumherum Modus, Waffe, Stufe und Startknopf
// ============================================
// Am PC und am Handy im Querformat (`split`) liegt alles in einem Raster um die Figur, im Hochformat untereinander.
// Die Startknöpfe bleiben im Hochformat unten stehen, auch wenn der Rest auf kleinen Handys scrollt.

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, BookUser, CalendarDays, Check, CircleHelp, Coffee, Coins, Infinity as InfinityIcon, Lock, Play, RotateCcw, ScrollText, Package, Trophy, Users, Volume2, VolumeX } from "lucide-react";
import { DANGERS, dangerText, ENDLESS, HERO_IDS, HEROES, heroWith, MAX_DANGER, SCENARIOS, STAT_INFO, WEAPON_IDS, WEAPONS, type HeroId, type ScenarioDef, type ScenarioId, type StatKey, type WeaponId } from "@/lib/omageddon/data";
import type { SavedRun } from "@/lib/omageddon/saved-run";
import type { Bests, EndlessStands, RunMode, WeekStand } from "@/lib/omageddon/service";
import { heroText } from "@/lib/omageddon/hero-texts";
import { storyKey } from "@/lib/omageddon/campaign";
import { sceneKey, STORY } from "@/lib/omageddon/story";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { dangerTask, isDone, MODES_TASK, loadGoal, modesOpen, nextUnlocks, openDanger, openStoryDanger, saveGoal, unlockCount, unlockName, shownUnlocks, UNLOCKS, visibleScenarios, wonDangerIn, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { codex, isUnread, loadRead } from "@/lib/omageddon/codex";
import { guestName } from "@/lib/omageddon/guests";
import { guestOn, weekDaysLeft, type WeeklyRun } from "@/lib/omageddon/weekly";
import { gameAudio } from "./audio";
import { BetaBadge } from "./BetaNotice";
import { Codex } from "./Codex";
import { Collection } from "./Collection";
import { CommunityWindow, HelpWindow, RankingWindow, windowFromHash, type HubData, type HubWindow } from "./HubWindows";
import { ScenarioPicker } from "./ScenarioPicker";
import { Backdrop, Duo } from "./Stage";
import { StoryBook } from "./Story";
import { VolumeSliders } from "./VolumeSliders";
import { Button, PAD, Panel, scoreFactor, signed, StatIcon, SubView, UnlockPicture, useAllyStage, useHeroTexts, weaponFacts } from "./ui";

/** Was oben ausgewählt ist */
export type MenuMode = "campaign" | "endless" | "weekly";

interface Props {
  userId: string;
  /** Diese Seite spielt nur eine Kampagne aus der Werkstatt. trial: Probelauf mit allen Stufen, zurück geht es zum Editor */
  story?: { id: string; custom: ScenarioDef; trial: boolean };
  mode: MenuMode; setMode: (m: MenuMode) => void;
  hero: HeroId; setHero: (h: HeroId) => void;
  weapon: WeaponId; setWeapon: (w: WeaponId) => void;
  danger: number; setDanger: (d: number) => void;
  scenario: ScenarioId; setScenario: (s: ScenarioId) => void; tester: boolean;
  weekly: WeeklyRun; week: WeekStand; endless: EndlessStands; /** Bekannte Szenen der Geschichte */ seen: string[];
  progress: Progress; bests: Bests; busy: boolean; error: string | null; onStart: (mode: RunMode) => void;
  /** Unterbrochener Lauf, der sich fortsetzen lässt */
  saved: SavedRun | null; onResume: () => void;
  sound: boolean; toggleSound: () => void;
  /** Rangliste und Community-Ziel; fehlt bei Kampagnen aus der Werkstatt */
  hub?: HubData;
}

const fmt = (n: number) => n.toLocaleString("de-DE");
/** So viele Läufe lang steht die Steuerung dabei */
const LEARNING_RUNS = 3;
const card = (light: string, dark: string, edge: string, on: boolean): CSSProperties => ({ borderColor: on ? edge : `${edge}66`, background: `radial-gradient(circle at 50% 15%,${light},${dark} 85%)` });
const MODE_LOOK = { campaign: ["#1f8f81", "#0c3b38", "#9ff0e2"], endless: ["#8449ca", "#38196a", "#ffd75e"], weekly: ["#b06a24", "#4a270c", "#ffd9a0"] } as const;
const BOX = "rounded-2xl bg-black/50 p-2.5 lg:p-3.5 low:p-3 short:p-2";
const PILL = "relative inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/30 bg-black/55 px-3 text-sm font-bold transition hover:border-primary tight:min-h-10 short:min-h-9 short:px-2.5 short:text-xs";
const HUB_PILL = `${PILL} grow split:px-2 split:text-[0.8rem] xl:text-sm short:grow-0`;
const LEGEND = "mb-1.5 flex w-full items-baseline justify-between text-sm font-extrabold short:mb-1 short:text-xs";
const NOTE = "mt-1.5 min-h-8 text-xs leading-snug text-white/85 lg:min-h-10 lg:text-sm low:text-[0.8rem] short:mt-1 short:min-h-0 short:text-[0.68rem] short:leading-tight";
/** Damit wurde schon gewonnen */
const Won = () => <span aria-hidden className="absolute -right-1 -top-1 grid size-4.5 place-items-center rounded-full bg-coin text-[#2a1a00] shadow"><Check size={12} strokeWidth={4} /></span>;

export function StartScreen({ userId, story, mode, setMode, hero, setHero, weapon, setWeapon, danger, setDanger, scenario, setScenario, tester, weekly, week, endless, seen, progress, bests, busy, error, onStart, saved, onResume, sound, toggleSound, hub }: Props) {
  const [collection, setCollection] = useState(false);
  /** Text: mit diesem Eintrag geöffnet */
  const [codexOpen, setCodexOpen] = useState<boolean | string>(false);
  const stage = useAllyStage(), texts = useHeroTexts(), entries = codex(progress, stage, texts), known = entries.filter((e) => e.known);
  const [read, setRead] = useState(() => loadRead(localStorage, userId));
  const unread = known.filter((e) => isUnread(e, read)).length;
  const closeCodex = () => { setRead(loadRead(localStorage, userId)); setCodexOpen(false); };
  const [volume, setVolume] = useState(false);
  const [help, setHelp] = useState(false);
  const router = useRouter();
  const [hubWindow, setHubWindow] = useState<HubWindow | null>(null);
  const [toStories, setToStories] = useState(false);
  // Links wie #community-ziel öffnen gleich das Fenster. Erst nach dem Aufbau, vorher steht beim Klick in der App noch die alte Adresse da
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHubWindow(windowFromHash(location.hash));
    setToStories(location.hash === "#geschichten");
  }, []);
  // Nach eigenen Läufen und längerem Spielen sind die Ranglisten von vorhin veraltet
  const openHub = (w: HubWindow) => { router.refresh(); setHubWindow(w); };
  const closeHub = () => { setHubWindow(null); setToStories(false); if (location.hash) router.replace(location.pathname, { scroll: false }); };
  const [picking, setPicking] = useState(false);
  // Die Auswahl erscheint erst, wenn es etwas auszuwählen gibt
  const scenarios = visibleScenarios(tester, progress), several = scenarios.length > 1;
  const custom = story?.custom;
  const best = bests[story ? storyKey(story.id) : scenario] ?? 0, isEndless = !story && mode === "endless", isWeekly = !story && mode === "weekly";
  /** Im Wochenlauf steht alles fest */
  const shownHero = isWeekly ? weekly.hero : hero;
  const [reading, setReading] = useState(false);
  const told = STORY[scenario].filter((x) => seen.includes(sceneKey(scenario, x.at))).length;
  /** Angetippte gesperrte Kachel: zeigt die Aufgabe statt der Beschreibung */
  const [hint, setHint] = useState<string | null>(null);
  const [dangerHint, setDangerHint] = useState<number | null>(null);
  const [days] = useState(() => weekDaysLeft(weekly.key));
  const [today] = useState(() => guestOn(new Date()));
  const lockOf = (id: string) => UNLOCKS.find((u) => u.id === id && !isDone(u, progress));
  const unlocks = shownUnlocks(tester), done = unlocks.filter((u) => isDone(u, progress)).length;
  const [goal, setGoal] = useState(() => loadGoal(localStorage, userId));
  const pinGoal = (id: string | null) => { setGoal(id); saveGoal(localStorage, userId, id); };
  const [next] = nextUnlocks(progress, 1, tester, goal);
  /** Freigeschaltetes in der Sammlung angetippt: gleich damit spielen oder nachlesen */
  const pickUnlock = (u: Unlock) => {
    if (u.kind === "item") { setCodexOpen(`ausruestung/gegenstand/${u.id}`); return; }
    if (u.kind === "hero") setHero(u.id as HeroId); else setWeapon(u.id as WeaponId);
    // Im Wochenlauf stehen Figur und Waffe fest
    if (isWeekly) setMode("campaign");
    setHint(null); setCollection(false);
  };
  const open = story ? (story.trial ? MAX_DANGER : openStoryDanger(progress, story.id)) : openDanger(progress, scenario), modes = modesOpen(progress);
  const wonDanger = story ? progress.stories[story.id] ?? 0 : wonDangerIn(progress, scenario);
  /** Rückfrage: Ein neuer Lauf ersetzt den angefangenen */
  const [asking, setAsking] = useState(false);
  const begin = () => onStart(story ? "workshop" : mode);
  const finished = saved?.phase === "lost" || saved?.phase === "won";

  const tile = (kind: "hero" | "weapon", id: string, name: string, active: boolean, pick: () => void) => {
    const lock = lockOf(id), won = kind === "weapon" && !story && progress.winWeapons.includes(id as WeaponId);
    return (
      <button
        key={id} type="button" aria-pressed={active} aria-label={lock ? `${name}, gesperrt: ${lock.task}` : won ? `${name}, schon damit gewonnen` : name} title={name}
        onClick={() => { if (lock) setHint(id); else { setHint(null); pick(); } }}
        className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl p-1 transition ${kind === "weapon" ? "lg:min-h-12" : ""} ${lock ? `bg-black/50 hover:bg-black/70 ${hint === id ? "outline-2 outline-white/60" : ""}` : active ? "bg-[#fff8ea] text-[#2a1a1f] shadow-[0_0_18px_#2dd4bf99] outline-3 outline-primary" : "bg-[#e3dacb] text-[#2a1a1f] hover:bg-[#fff8ea]"}`}
      >
        <UnlockPicture u={{ id, kind }} locked={!!lock} className={kind === "hero" ? "h-10 w-full lg:h-12 low:h-10 short:h-8" : "h-7 w-[85%]"} />
        {kind === "hero" && <span className={`hidden w-full truncate text-center text-[0.65rem] font-bold leading-tight tracking-tight sm:block xl:text-xs xl:tracking-normal short:hidden ${lock ? "text-white/70" : ""}`}>{name}</span>}
        {lock && <Lock size={11} className="absolute right-1 top-1 text-white/75" aria-hidden />}
        {won && <Won />}
      </button>
    );
  };
  /** Aufgabe der angetippten gesperrten Kachel, falls sie zu dieser Auswahl gehört */
  const task = (ids: readonly string[]) => {
    const lock = hint && ids.includes(hint) ? lockOf(hint) : undefined;
    return lock && <><Lock size={13} className="mr-1 inline" /><b className="text-fg">{unlockName(lock)}:</b> {lock.task} ({unlockCount(lock, progress)})</>;
  };
  const traits = Object.entries(HEROES[shownHero].stats) as [StatKey, number][];

  return (
    <div role="dialog" aria-modal="true" aria-label="OMAgeddon starten" className="absolute inset-0">
      <Backdrop scenario={isEndless ? null : isWeekly ? weekly.scenario : scenario} custom={custom} />
      <div inert={asking} className="absolute inset-0 overflow-y-auto" style={{ paddingTop: "env(safe-area-inset-top)", paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}>
        {/* Hochformat: untereinander. Sonst Raster: Kopfzeile, Modus | Figur | Waffe und Stufe, unten Nachschlagen und Start */}
        <div className="relative mx-auto flex min-h-full max-w-xl flex-col gap-2 px-3 pt-2 lg:h-full lg:min-h-0 lg:max-w-[100rem] split:grid split:grid-cols-[clamp(13rem,21vw,20rem)_minmax(0,1fr)_clamp(15rem,24vw,23rem)] split:grid-rows-[auto_1fr_auto_auto] lg:gap-x-6 lg:gap-y-3 lg:px-6 lg:py-4 low:gap-y-2 low:py-3 short:min-h-full short:max-w-none short:grid-cols-[10.5rem_minmax(0,1fr)_15rem] short:gap-x-3 short:gap-y-1.5 short:px-3 short:py-1.5">
          <div className="flex items-center gap-2 self-start">
            <Link href={story?.trial ? `/games/omageddon/workshop/${story.id}` : story ? "/games/omageddon#geschichten" : "/games"} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/50 px-3.5 text-sm font-bold hover:bg-black/75 tight:min-h-10 short:min-h-9 short:px-2.5 short:text-xs"><ArrowLeft size={17} /> <span className="whitespace-nowrap">Zurück<span className="hidden xl:inline short:hidden"> {story?.trial ? "zur Werkstatt" : story ? "zu den Geschichten" : "zu Games"}</span></span></Link>
            <button type="button" onClick={() => { gameAudio.unlock(); setVolume(true); }} aria-label={sound ? "Ton einstellen" : "Ton einstellen, gerade stumm"} title="Ton einstellen" className="grid size-11 place-items-center rounded-full bg-black/50 hover:bg-black/75 tight:size-10 short:size-9">{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
            <button type="button" onClick={() => setHelp(true)} aria-label="Steuerung erklären" title="Steuerung" className="grid size-11 place-items-center rounded-full bg-black/50 hover:bg-black/75 tight:size-10 short:size-9"><CircleHelp size={18} /></button>
            <BetaBadge className="lg:hidden short:hidden" />
          </div>
          <div className="text-center split:self-start short:self-center">
            <h1 className="text-[2.4rem] font-extrabold leading-none text-[#ffe3b8] [-webkit-text-stroke:7px_#4a2412] [paint-order:stroke_fill] [text-shadow:0_5px_0_#4a2412,0_10px_16px_#000] tight:text-[2.1rem] lg:text-[clamp(3rem,5.4vw,5.5rem)] low:text-[clamp(2.75rem,4.6vw,4rem)] short:text-[1.7rem]">OMAgeddon</h1>
            {custom && <p className="mt-2 text-sm font-bold leading-tight text-[#ffd98a] [text-shadow:0_1px_4px_#000] lg:mt-3 lg:text-lg short:hidden">{custom.name}</p>}
          </div>
          <div className="hidden flex-col items-end gap-2 lg:flex short:hidden">
            <BetaBadge />
            {!isEndless && !isWeekly && <span className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-bold"><Coffee size={14} className="shrink-0 text-coin" aria-hidden /> Heute zu Gast: {guestName(today, stage)}</span>}
          </div>

          <div className="flex min-w-0 flex-col items-center justify-end gap-1 text-center split:col-start-2 split:row-start-2 split:justify-center lg:gap-1.5 low:gap-1">
            <Duo scenario={isEndless ? null : isWeekly ? weekly.scenario : scenario} custom={custom} hero={shownHero} weapon={isWeekly ? weekly.weapon : weapon} />
            <h2 className="text-xl font-extrabold leading-tight [text-shadow:0_2px_6px_#000] lg:text-3xl low:text-2xl short:text-base">{HEROES[shownHero].name}</h2>
            <div className="max-w-xl text-xs leading-snug [text-shadow:0_1px_4px_#000] lg:text-sm" aria-live="polite">
              {(!isWeekly && task(HERO_IDS)) || <><p>{heroText(shownHero, texts).text}</p>{HEROES[shownHero].trait && <p className="font-bold text-coin">{HEROES[shownHero].trait}</p>}</>}
            </div>
            {traits.length > 0 && <ul className="flex flex-wrap justify-center gap-1 text-[0.7rem] font-bold lg:gap-1.5 lg:text-xs">
              {traits.map(([k, v]) => <li key={k} className="flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 lg:px-2.5 lg:py-1 low:py-0.5" title={STAT_INFO[k].label}><StatIcon stat={k} /><span className={v > 0 ? "text-[#8ff5cf]" : "text-[#ffb3bd]"}>{signed(v, STAT_INFO[k].unit)}</span><span className="sr-only lg:not-sr-only short:sr-only!">{STAT_INFO[k].label}</span></li>)}
            </ul>}
          </div>

          {!isWeekly && <fieldset className="split:col-start-2 split:row-start-3">
            <legend className="sr-only">Figur</legend>
            <div className="mx-auto grid max-w-2xl grid-cols-7 gap-1.5 lg:gap-2 short:gap-1">{HERO_IDS.map((id) => tile("hero", id, HEROES[id].name, hero === id, () => setHero(id)))}</div>
          </fieldset>}

          <div className="flex flex-col gap-2 split:col-start-1 split:row-span-2 split:row-start-2 split:justify-center lg:gap-3 low:gap-2.5 short:gap-1.5">
            {custom ? (
              <section className={BOX}>
                <h2 className="font-extrabold short:text-sm">{custom.name}</h2>
                <p className="text-sm text-white/85 short:text-xs">{custom.story}</p>
                <p className="mt-1 text-xs text-white/70 short:text-[0.68rem] short:leading-tight">{story?.trial ? "Probelauf: Alle Stufen, Figuren und Waffen sind frei. Gewertet wird nichts." : `${custom.waves.length} Wellen. Hier zählt nur dein eigener Bestwert, ohne Münzen, Rangliste oder Freischaltungen.`}</p>
              </section>
            ) : <div className="grid grid-cols-3 gap-2 split:grid-cols-1 lg:gap-3 low:gap-2.5 short:gap-1.5" role="group" aria-label="Spielmodus">
              {([["campaign", "Kampagne", "Mit Geschichte", BookOpen], ["endless", "Endlos", !modes ? "Nach deinem ersten Sieg" : endless.month.place ? `Platz ${endless.month.place} im Monat` : "Für die Rangliste", modes ? InfinityIcon : Lock],
                ["weekly", "Wochenlauf", !modes ? "Nach deinem ersten Sieg" : week.won ? "Gewonnen" : days <= 1 ? "Endet heute" : `Noch ${days} Tage`, modes ? CalendarDays : Lock]] as const).map(([id, name, text, Icon]) => {
                const on = mode === id, [light, dark, edge] = MODE_LOOK[id];
                return (
                  <button key={id} type="button" aria-pressed={on} disabled={id !== "campaign" && !modes} onClick={() => setMode(id)} style={{ ...card(light, dark, edge, on), boxShadow: `0 5px 0 #0007${on ? `, 0 0 24px ${light}cc` : ""}` }}
                    className={`flex min-w-0 flex-col items-center gap-0.5 rounded-2xl border-3 px-1 py-1.5 text-center transition split:flex-row split:gap-3 split:px-3.5 split:text-left lg:py-2.5 low:py-2 short:min-h-11 short:gap-2 short:px-2.5 short:py-0.5 ${on ? "" : "brightness-75 saturate-75 enabled:hover:brightness-100"} disabled:grayscale`}>
                    <Icon className="size-6 shrink-0 lg:size-7 short:size-5" style={{ color: edge }} aria-hidden />
                    <span className="min-w-0"><span className="block text-[0.95rem] font-extrabold leading-tight lg:text-lg low:text-base short:text-sm">{name}</span><span className="block text-xs leading-tight text-white/90 short:text-[0.65rem]">{text}</span>
                      {id === "weekly" && modes && !week.won && <span className="mt-0.5 flex items-center justify-center gap-1 text-xs font-bold leading-tight text-coin split:justify-start short:hidden"><Coins size={12} aria-hidden /> {OMAGEDDON_WEEKLY_COINS} Münzen</span>}</span>
                  </button>
                );
              })}
            </div>}
            {!story && !isEndless && !isWeekly && (several || told > 0) && <div className="flex flex-wrap gap-2 short:gap-1.5">
              {several && <button type="button" onClick={() => setPicking(true)} aria-label={`Kampagne wechseln, jetzt ${SCENARIOS[scenario].name}`} className={`${PILL} min-w-0 max-w-full grow`}>
                <span className="min-w-0 truncate">{SCENARIOS[scenario].name}</span><span className="shrink-0 text-primary">Wechseln</span>
              </button>}
              {told > 0 && <button type="button" onClick={() => setReading(true)} aria-label={`Die Geschichte nachlesen, ${told} von ${STORY[scenario].length} Szenen aus „${SCENARIOS[scenario].name}“ erlebt`} className={`${PILL} grow`}>
                <ScrollText size={16} className="shrink-0 text-coin" aria-hidden /> Geschichte <span className="font-semibold text-white/70">{told}/{STORY[scenario].length}</span>
              </button>}
            </div>}
          </div>

          <div className={`split:col-start-3 split:row-span-2 split:row-start-2 split:self-center ${BOX} flex flex-col gap-2 lg:gap-3 low:gap-2 short:gap-1.5`}>
            {isWeekly ? (
              <section className="text-sm short:text-xs">
                <h2 className="text-base font-extrabold short:text-sm">Diese Woche für alle gleich</h2>
                <p className="text-white/85">Du spielst mit {heroWith(weekly.hero)}, {WEAPONS[weekly.weapon].name} und Stufe {weekly.danger} („{DANGERS[weekly.danger - 1].name}“){several && ` in „${SCENARIOS[weekly.scenario].name}“`}. Zu Gast am Küchentisch: {guestName(weekly.guest, stage)}. Du hast beliebig viele Versuche.</p>
                <p className={`mt-1.5 flex items-center gap-1.5 font-bold ${week.won ? "text-success" : "text-coin"}`}><Coins size={16} className="shrink-0" aria-hidden /> {week.won ? "Gewonnen, deine Münzen hast du bekommen. Ab Montag gibt es einen neuen." : `${OMAGEDDON_WEEKLY_COINS} Münzen, wenn du alle Wellen überstehst`}</p>
                {week.best > 0 && <p className="mt-1 font-semibold">Dein Bestwert diese Woche: {fmt(week.best)}</p>}
              </section>
            ) : <>
              <fieldset>
                <legend className={LEGEND}>Startwaffe{!story && progress.winWeapons.length > 0 && <span className="text-xs font-semibold text-white/70 short:hidden">{progress.winWeapons.length} von {WEAPON_IDS.length} gewonnen</span>}</legend>
                <div className="grid grid-cols-6 gap-1.5 short:gap-1">{WEAPON_IDS.map((id) => tile("weapon", id, WEAPONS[id].name, weapon === id, () => setWeapon(id)))}</div>
                <p className={NOTE} aria-live="polite">{task(WEAPON_IDS) || <><b>{WEAPONS[weapon].name}:</b> {WEAPONS[weapon].text} <span className="short:hidden">{weaponFacts(weapon, 1)}.</span></>}</p>
              </fieldset>
              {!isEndless && <fieldset>
                <legend className={LEGEND}>Schwierigkeit{best > 0 && <span className="flex items-center gap-1 text-xs font-semibold text-white/70"><Trophy size={12} className="text-coin" aria-hidden /> Bestwert {fmt(best)}</span>}</legend>
                <div className="grid grid-cols-5 gap-1.5 short:gap-1">
                  {DANGERS.map((d, i) => {
                    const n = i + 1, locked = n > open, active = danger === n, won = n <= wonDanger;
                    return (
                      <button key={n} type="button" aria-pressed={active} aria-label={`Stufe ${n}: ${d.name}${locked ? `, gesperrt: ${dangerTask(n)}` : won ? ", schon gewonnen" : ""}`} title={d.name}
                        onClick={() => { if (locked) setDangerHint(n); else { setDangerHint(null); setDanger(n); } }}
                        className={`relative min-h-11 rounded-xl text-xl font-extrabold transition short:min-h-10 short:text-base ${active ? "bg-coin text-[#2a1a00] shadow-[0_0_18px_#ffc02e88]" : locked ? `bg-black/50 text-white/45 hover:bg-black/70 ${dangerHint === n ? "outline-2 outline-white/60" : ""}` : "bg-white/18 hover:bg-white/30"}`}>
                        {n}
                        {locked && <Lock size={11} className="absolute right-1 top-1 text-white/75" aria-hidden />}
                        {won && <Won />}
                      </button>
                    );
                  })}
                </div>
                <p className={NOTE} aria-live="polite">
                  {dangerHint ? <><Lock size={13} className="mr-1 inline" />{dangerTask(dangerHint)}</> : <><b>{DANGERS[danger - 1].name}:</b> {dangerText(danger, custom ?? SCENARIOS[scenario])}<span className="tight:hidden short:hidden">{danger === open && danger > wonDanger && open < MAX_DANGER && " Ein Sieg schaltet die nächste Stufe frei."}</span></>}
                </p>
              </fieldset>}
              {isEndless && (
                <section className="text-sm short:text-xs">
                  <h2 className="font-extrabold">{ENDLESS.name}</h2>
                  <p className="text-white/85 tight:hidden short:hidden">{ENDLESS.story}</p>
                  <p className="mt-1 font-semibold">{endless.month.place ? `Diesen Monat: Platz ${endless.month.place} mit ${fmt(endless.month.best)} Punkten. ` : "Diesen Monat hast du noch keinen Lauf. "}{endless.all.best > 0 && `Dein Rekord: ${fmt(endless.all.best)} Punkte, Welle ${endless.all.wave}.`}</p>
                </section>
              )}
            </>}
          </div>

          <div className="flex flex-col justify-end gap-2 split:col-start-1 split:row-start-4 short:contents">
            {!story && (next || !modes) && <div className={`${modes ? "" : "short:hidden"} flex items-center gap-2.5 rounded-2xl bg-black/50 px-3 py-1.5 short:col-start-1 short:row-start-2 short:self-start short:px-2.5 short:py-1`}>
              {modes && next ? <>
                <UnlockPicture u={next} locked className="size-8 shrink-0 short:hidden" />
                <div className="min-w-0 grow text-xs font-bold short:text-[0.65rem] short:leading-tight">
                  <p className="flex flex-wrap justify-between gap-x-2 short:flex-nowrap"><span className="min-w-0 short:truncate"><span className="short:sr-only">{next.id === goal ? "Dein Ziel" : "Bald frei"}: </span>{unlockName(next)}</span><span className="whitespace-nowrap text-coin">{unlockCount(next, progress)}</span></p>
                  <div aria-hidden className="mt-1 h-2 overflow-hidden short:mt-0.5 short:h-1.5 rounded-full bg-white/20"><div className="h-full rounded-full bg-coin" style={{ width: `${(Math.min(next.goal, next.value(progress)) / next.goal) * 100}%` }} /></div>
                </div>
              </> : <p className="text-xs font-semibold leading-snug"><Trophy size={14} className="mr-1 inline text-coin" aria-hidden />{MODES_TASK}, dann öffnen sich Endlos und Wochenlauf.</p>}
            </div>}
            {!story && (
              <nav aria-label="Nachschlagen" className="flex flex-wrap gap-2 lg:gap-1.5 short:col-start-3 short:row-start-1 short:flex-nowrap short:justify-end short:gap-1.5">
                <button type="button" onClick={() => setCodexOpen(true)} aria-label={`Kodex öffnen: Gegner, Figuren, Ausrüstung und Spielwissen, ${known.length} von ${entries.length} entdeckt${unread > 0 ? `, ${unread} neu` : ""}`} className={`${PILL} grow split:px-2 split:text-[0.8rem] xl:text-sm short:grow-0 short:text-xs`}>
                  <BookUser size={16} className="shrink-0 text-coin" aria-hidden /> Kodex <span className="font-semibold text-white/70">{known.length}/{entries.length}</span>
                  {unread > 0 && <span className="absolute -top-2 right-1 rounded-full bg-coin px-1.5 text-xs font-extrabold leading-[1.5] text-canvas">{unread} neu</span>}
                </button>
                <button type="button" onClick={() => setCollection(true)} aria-label={`Sammlung öffnen, ${done} von ${unlocks.length} freigeschaltet`} className={`${PILL} grow split:px-2 split:text-[0.8rem] xl:text-sm short:grow-0 short:text-xs`}>
                  <Package size={16} className="shrink-0 text-coin" aria-hidden /> Sammlung <span className="font-semibold text-white/70">{done}/{unlocks.length}</span>
                </button>
                {hub && <>
                  <button type="button" onClick={() => openHub("rangliste")} aria-label={`Rangliste im Endlos-Modus öffnen${endless.month.place ? `, du bist auf Platz ${endless.month.place}` : ""}`} className={HUB_PILL}>
                    <Trophy size={16} className="shrink-0 text-coin" aria-hidden /> <span className="short:hidden">Rangliste</span>{endless.month.place && <span className="font-semibold text-white/70 split:hidden">Platz {endless.month.place}</span>}
                  </button>
                  <button type="button" onClick={() => openHub("ziel")} aria-label={`Community-Ziel und Geschichten öffnen${hub.goalPercent !== null ? `, ${hub.goalPercent} % geschafft` : ""}`} className={HUB_PILL}>
                    <Users size={16} className="shrink-0 text-coin" aria-hidden /> <span className="short:hidden">Community-Ziel</span>{hub.goalPercent !== null && <span className="font-semibold text-white/70 split:hidden">{hub.goalPercent} %</span>}
                  </button>
                </>}
              </nav>
            )}
            {!isEndless && !isWeekly && <p className="text-center text-xs font-semibold text-white/85 split:hidden"><Coffee size={13} className="mr-1 inline text-coin" aria-hidden />Heute zu Gast: {guestName(today, stage)}</p>}
          </div>

          <div className="sticky bottom-0 z-10 -mx-3 mt-auto flex flex-col justify-end gap-2 bg-[linear-gradient(#0000,#1c0f18_0.75rem)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 split:static split:col-span-2 split:col-start-2 split:row-start-4 split:mx-0 split:mt-0 split:bg-none split:p-0 short:col-span-3 short:col-start-1 short:pb-[env(safe-area-inset-bottom)]">
            {error && <p role="alert" className="rounded-xl bg-black/70 px-3 py-1.5 text-center text-sm font-semibold text-danger">{error}</p>}
            {progress.runs < LEARNING_RUNS && <p className="text-center text-xs text-white/80 short:hidden">
              <span className="pointer-coarse:hidden">Laufen mit WASD, Pfeiltasten oder Controller, Pause mit P. </span>
              <span className="hidden pointer-coarse:inline">Finger auflegen und ziehen, um zu laufen. </span>
              Geschossen wird von selbst.
            </p>}
            <div className="flex flex-col gap-2 split:flex-row split:items-center lg:gap-3">
              {saved && (
                <section className="flex min-w-0 grow items-center gap-2.5 rounded-2xl border-3 border-[#ffd75e] bg-[radial-gradient(circle_at_15%_20%,#2a9c8c,#0c3b38_85%)] p-2 shadow-[0_5px_0_#0007,0_0_26px_#2dd4bf66] lg:gap-4 lg:border-4 lg:p-2.5 short:p-1">
                  <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[#fff8ea] lg:size-15 low:size-13 short:size-10"><UnlockPicture u={{ id: saved.run.hero, kind: "hero" }} className="h-[80%] w-[80%]" /></span>
                  <div className="min-w-0 grow leading-tight">
                    <h2 className="font-extrabold lg:text-xl short:text-sm">{finished ? "Noch nicht gewertet" : `Welle ${saved.wave} wartet`}</h2>
                    <p className="text-xs text-white/85 lg:text-sm short:text-[0.68rem]">{saved.run.mode === "weekly" ? "Wochenlauf, " : saved.run.mode === "endless" ? "Endlos, " : ""}{HEROES[saved.run.hero].name}{finished && `, Welle ${saved.wave}`}{saved.run.mode !== "endless" && `, Stufe ${saved.run.danger}`}{saved.run.mode !== "endless" && <span className="max-lg:hidden short:hidden">, {saved.run.story?.campaign.title ?? SCENARIOS[saved.run.scenario].name}</span>}</p>
                  </div>
                  <Button primary padDefault padKey={PAD.Start} onClick={onResume} disabled={busy} className="min-h-12! shrink-0 rounded-full! font-extrabold! shadow-[0_4px_0_#0b6b5f] lg:min-h-14! lg:px-7! lg:text-xl low:min-h-12! short:min-h-10! short:text-sm"><Play size={18} fill="currentColor" className="shrink-0" /> {finished ? "Jetzt werten" : "Weiterspielen"}</Button>
                </section>
              )}
              <Button primary={!saved} padDefault={!saved} padKey={saved ? undefined : PAD.Start} onClick={() => { if (saved) setAsking(true); else begin(); }} disabled={busy}
                className={`rounded-full! font-extrabold! ${saved ? "min-h-11! shrink-0 border-2! border-primary! bg-black/60! lg:min-h-14! lg:px-6! lg:text-lg low:min-h-12! short:text-sm" : "min-h-14! grow text-xl shadow-[0_5px_0_#0b6b5f] lg:min-h-16! lg:text-2xl low:min-h-14! short:min-h-12! short:text-lg"}`}>
                {saved ? <RotateCcw size={17} className="shrink-0" /> : <Play size={22} fill="currentColor" className="shrink-0" />} {busy ? "Startet …" : <>{saved ? "Neuer Lauf" : "Los geht’s"} <span className="text-sm font-semibold opacity-80 short:text-xs">{isEndless ? "Endlos" : isWeekly ? "Wochenlauf" : saved ? `Stufe ${danger}` : `Stufe ${danger}, Punkte ${scoreFactor(danger)}`}</span></>}
              </Button>
            </div>
          </div>
        </div>
      </div>
      {asking && saved && (
        <div className="fixed inset-0 z-20">
          <SubView>
            <div role="dialog" aria-modal="true" aria-label="Neu anfangen?" className="absolute inset-0 grid place-items-center overflow-y-auto bg-black/75 p-4 short:p-2">
              <div className="w-full max-w-md rounded-3xl border-4 border-[#ffd9a0] bg-[radial-gradient(circle_at_50%_15%,#8a5426,#3a2010_85%)] p-5 text-center shadow-[0_8px_0_#0008] short:p-3">
                <UnlockPicture u={{ id: saved.run.hero, kind: "hero" }} className="mx-auto h-20 short:h-12" />
                <h2 className="mt-2 text-2xl font-extrabold short:mt-1 short:text-xl">Neu anfangen?</h2>
                <p className="mt-1">{finished ? "Dein letzter Lauf ist noch nicht gewertet." : `Du hast noch einen angefangenen Lauf (${HEROES[saved.run.hero].name}, Welle ${saved.wave}).`} Startest du neu, ist er weg.</p>
                <div className="mt-4 grid gap-2.5 short:mt-3 short:grid-cols-2">
                  <Button primary padDefault onClick={() => { setAsking(false); onResume(); }} className="min-h-12! rounded-full! text-lg shadow-[0_4px_0_#0b6b5f] short:text-sm">{finished ? "Lieber werten" : "Lieber weiterspielen"}</Button>
                  <Button onClick={() => { setAsking(false); begin(); }} className="rounded-full! border-2! border-white/40! bg-black/35! short:text-sm">Neuen Lauf starten</Button>
                  <Button padBack onClick={() => setAsking(false)} className="rounded-full! border-transparent! bg-transparent! hover:underline short:col-span-2 short:min-h-9!">Abbrechen</Button>
                </div>
              </div>
            </div>
          </SubView>
        </div>
      )}
      {volume && (
        <div className="fixed inset-0 z-20">
          <Panel title="Ton" mood="normal" hero={hero}>
            <VolumeSliders sound={sound} toggleSound={toggleSound} preview />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Button onClick={toggleSound}>{sound ? <><VolumeX size={18} /> Stumm schalten</> : <><Volume2 size={18} /> Ton einschalten</>}</Button>
              <Button primary padDefault padBack onClick={() => setVolume(false)}>Fertig</Button>
            </div>
          </Panel>
        </div>
      )}
      {help && <div className="fixed inset-0 z-20"><HelpWindow hero={hero} onClose={() => setHelp(false)} /></div>}
      {hub && hubWindow === "rangliste" && <div className="fixed inset-0 z-20"><RankingWindow userId={userId} hero={hero} data={hub.ranking} endless={endless} onClose={closeHub} /></div>}
      {hub && hubWindow === "ziel" && <div className="fixed inset-0 z-20"><CommunityWindow toStories={toStories} onClose={closeHub}>{hub.community}</CommunityWindow></div>}
      {picking && (
        <div className="fixed inset-0 z-20">
          <ScenarioPicker ids={scenarios} active={scenario} hero={hero} progress={progress} tester={tester} bests={bests}
            onPick={(id) => { setDangerHint(null); setScenario(id); setPicking(false); }} onClose={() => setPicking(false)} />
        </div>
      )}
      {reading && <div className="fixed inset-0 z-20"><StoryBook ids={scenarios} hero={hero} seen={seen} onClose={() => setReading(false)} /></div>}
      {collection && <div className="fixed inset-0 z-20"><Collection userId={userId} progress={progress} tester={tester} chosen={isWeekly ? [] : [hero, weapon]} goal={goal} setGoal={pinGoal} onPick={pickUnlock} codex={{ count: `${known.length}/${entries.length}`, open: () => { setCollection(false); setCodexOpen(true); } }} onClose={() => setCollection(false)} /></div>}
      {codexOpen && <div className="fixed inset-0 z-20"><Codex userId={userId} progress={progress} start={codexOpen === true ? undefined : codexOpen} collection={{ count: `${done}/${unlocks.length}`, open: () => { closeCodex(); setCollection(true); } }} onClose={closeCodex} /></div>}
    </div>
  );
}
