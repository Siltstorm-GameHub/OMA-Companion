"use client";
// ============================================
// OMAgeddon — Startbildschirm: Bühne mit der Figur, Auswahl, Wochenlauf und nächste Freischaltung
// ============================================
// Zwei Spalten am PC und am Handy im Querformat (`split`). Im Hochformat steht die Bühne oben, und drei Felder
// schalten um, was man gerade auswählt: So passt alles ohne Scrollen auf den Bildschirm.

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, BookUser, CalendarDays, Coins, Infinity as InfinityIcon, Lock, Play, ScrollText, Trophy, Volume2, VolumeX } from "lucide-react";
import { DANGERS, dangerText, ENDLESS, HERO_IDS, HEROES, heroWith, MAX_DANGER, SCENARIOS, WEAPON_IDS, WEAPONS, type HeroId, type ScenarioDef, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import type { SavedRun } from "@/lib/omageddon/saved-run";
import type { Bests, EndlessStands, RunMode, WeekStand } from "@/lib/omageddon/service";
import { heroText } from "@/lib/omageddon/hero-texts";
import { storyKey } from "@/lib/omageddon/campaign";
import { sceneKey, STORY } from "@/lib/omageddon/story";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { dangerTask, isDone, MODES_TASK, loadGoal, modesOpen, nextUnlocks, openDanger, openStoryDanger, saveGoal, unlockCount, unlockName, shownUnlocks, UNLOCKS, visibleScenarios, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { codex, isUnread, loadRead } from "@/lib/omageddon/codex";
import { guestName } from "@/lib/omageddon/guests";
import { guestOn, weekDaysLeft, type WeeklyRun } from "@/lib/omageddon/weekly";
import { gameAudio } from "./audio";
import { BetaBadge } from "./BetaNotice";
import { Codex } from "./Codex";
import { Collection } from "./Collection";
import { ScenarioPicker } from "./ScenarioPicker";
import { Stage } from "./Stage";
import { StoryBook } from "./Story";
import { VolumeSliders } from "./VolumeSliders";
import { Button, PAD, Panel, SAFE_SIDES, scoreFactor, statText, UnlockPicture, useAllyStage, useHeroTexts, weaponFacts } from "./ui";

/** Was oben ausgewählt ist */
export type MenuMode = "campaign" | "endless" | "weekly";

interface Props {
  userId: string;
  /** Diese Seite spielt nur eine Kampagne aus dem Workshop. trial: Probelauf mit allen Stufen, zurück geht es zum Editor */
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
}

const fmt = (n: number) => n.toLocaleString("de-DE");
type Tab = "hero" | "weapon" | "danger";
const CARD = "rounded-card border border-line-strong bg-surface p-3 text-sm short:p-2 short:text-xs";
const LINK = "relative flex min-h-13 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-card border border-line-strong bg-surface px-1.5 py-1.5 text-center transition hover:border-primary split:flex-row split:gap-2.5 split:text-left short:min-h-11 short:gap-1.5 short:py-1";
const LEGEND = "sr-only split:not-sr-only split:mb-1.5! split:font-bold short:mb-1! short:text-sm";

export function StartScreen({ userId, story, mode, setMode, hero, setHero, weapon, setWeapon, danger, setDanger, scenario, setScenario, tester, weekly, week, endless, seen, progress, bests, busy, error, onStart, saved, onResume, sound, toggleSound }: Props) {
  const [collection, setCollection] = useState(false);
  /** Text: mit diesem Eintrag geöffnet */
  const [codexOpen, setCodexOpen] = useState<boolean | string>(false);
  const stage = useAllyStage(), texts = useHeroTexts(), entries = codex(progress, stage, texts), known = entries.filter((e) => e.known);
  const [read, setRead] = useState(() => loadRead(localStorage, userId));
  const unread = known.filter((e) => isUnread(e, read)).length;
  const [volume, setVolume] = useState(false);
  const [picking, setPicking] = useState(false);
  // Die Auswahl erscheint erst, wenn es etwas auszuwählen gibt
  const scenarios = visibleScenarios(tester, progress), several = scenarios.length > 1;
  const custom = story?.custom;
  const best = bests[story ? storyKey(story.id) : scenario] ?? 0, isEndless = !story && mode === "endless", isWeekly = !story && mode === "weekly";
  /** Im Wochenlauf steht alles fest */
  const shownHero = isWeekly ? weekly.hero : hero;
  const [reading, setReading] = useState(false);
  const told = STORY[scenario].filter((x) => seen.includes(sceneKey(scenario, x.at))).length;
  /** Hochformat: Was gerade zur Auswahl steht */
  const [picked, setTab] = useState<Tab>("hero");
  // Im Endlos-Modus gibt es keine Stufen
  const tab = isEndless && picked === "danger" ? "hero" : picked;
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
    setTab(u.kind); setHint(null); setCollection(false);
  };
  const open = story ? (story.trial ? MAX_DANGER : openStoryDanger(progress, story.id)) : openDanger(progress, scenario), modes = modesOpen(progress);

  const tile = (kind: "hero" | "weapon", id: string, name: string, active: boolean, pick: () => void) => {
    const lock = lockOf(id);
    return (
      <button
        key={id} type="button" aria-pressed={active} aria-label={lock ? `${name}, gesperrt: ${lock.task}` : name} title={name}
        onClick={() => { if (lock) setHint(id); else { setHint(null); pick(); } }}
        className={`relative flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-card border-2 p-1.5 transition short:min-h-11 short:p-1 ${active ? "border-primary bg-primary-soft" : hint === id ? "border-line-strong bg-surface-2" : "border-line bg-surface/90 hover:border-line-strong"}`}
      >
        <UnlockPicture u={{ id, kind }} locked={!!lock} className={kind === "hero" ? "h-11 w-full split:h-12 short:h-7" : "h-9 w-full short:h-7"} />
        {kind === "hero" && <span className={`whitespace-nowrap text-[0.7rem] font-bold leading-tight split:text-xs short:hidden ${lock ? "text-muted" : ""}`}>{name}</span>}
        {lock && <Lock size={12} className="absolute right-1 top-1 text-muted" aria-hidden />}
      </button>
    );
  };
  /** Aufgabe der angetippten gesperrten Kachel, falls sie zu dieser Auswahl gehört */
  const task = (ids: readonly string[]) => {
    const lock = hint && ids.includes(hint) ? lockOf(hint) : undefined;
    return lock && <><Lock size={13} className="mr-1 inline" /><b className="text-fg">{unlockName(lock)}:</b> {lock.task} ({unlockCount(lock, progress)})</>;
  };
  const heroTiles = HERO_IDS.map((id) => tile("hero", id, HEROES[id].name, hero === id, () => setHero(id)));
  const note = "mt-1.5 min-h-10 text-sm text-muted short:mt-1 short:min-h-8 short:text-xs";
  const field = (id: Tab) => (tab === id ? "" : "hidden split:block");
  const tabs: { id: Tab; name: string; picture: ReactNode }[] = [
    { id: "hero", name: HEROES[hero].name, picture: <UnlockPicture u={{ id: hero, kind: "hero" }} className="h-8 w-full" /> },
    { id: "weapon", name: WEAPONS[weapon].name, picture: <UnlockPicture u={{ id: weapon, kind: "weapon" }} className="h-8 w-full" /> },
    ...(isEndless ? [] : [{ id: "danger" as const, name: DANGERS[danger - 1].name, picture: <span className="text-2xl font-extrabold leading-8 text-coin">{danger}</span> }]),
  ];
  const linkText = (name: string, count: string) => <span className="min-w-0 leading-tight"><span className="block text-sm font-extrabold">{name}</span><span className="block text-xs text-muted">{count}</span></span>;
  const tabLabel: Record<Tab, string> = { hero: "Figur", weapon: "Startwaffe", danger: "Schwierigkeit" };

  return (
    <div role="dialog" aria-modal="true" aria-label="OMAgeddon starten" className="absolute inset-0 overflow-y-auto split:grid split:grid-cols-[1.25fr_1fr] split:overflow-hidden short:grid-cols-2" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Stage scenario={isEndless ? null : isWeekly ? weekly.scenario : scenario} custom={custom} hero={shownHero} weapon={isWeekly ? weekly.weapon : weapon} title={
        <>
          <div className="flex items-center gap-3"><Link href={story?.trial ? `/games/omageddon/workshop/${story.id}` : "/games/omageddon"} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gray-300 hover:text-fg short:min-h-9"><ArrowLeft size={18} /> <span>Zurück<span className="hidden split:inline short:hidden"> {story?.trial ? "zum Workshop" : "zur App"}</span></span></Link>
            <button type="button" onClick={() => { gameAudio.unlock(); setVolume(true); }} aria-label={sound ? "Ton einstellen" : "Ton einstellen, gerade stumm"} title="Ton einstellen" className="grid size-11 place-items-center rounded-control text-gray-300 hover:text-fg short:size-9">{sound ? <Volume2 size={20} /> : <VolumeX size={20} />}</button></div>
          <h1 className="mb-1.5 text-3xl font-extrabold leading-none tracking-wide [text-shadow:0_3px_12px_#000] split:text-5xl short:text-2xl">OMAgeddon</h1>
          <BetaBadge />
          {custom && <p className="mt-1.5 max-w-40 text-sm font-bold leading-tight text-primary [text-shadow:0_1px_4px_#000] split:max-w-xs split:text-lg short:text-xs">{custom.name}</p>}
          {several && !isEndless && !isWeekly && !story && (
            <button type="button" onClick={() => setPicking(true)} aria-label={`Kampagne wechseln, jetzt ${SCENARIOS[scenario].name}`} className="mt-1.5 flex min-h-11 max-w-28 flex-col justify-center gap-0.5 rounded-control border border-line-strong bg-surface/85 px-2.5 py-1 text-left text-xs font-bold leading-tight hover:border-primary split:max-w-xs split:flex-row split:items-center split:gap-2 split:px-3 split:text-sm short:max-w-28 short:flex-col short:items-start short:gap-0.5 short:px-2.5 short:text-xs">
              <span className="min-w-0">{SCENARIOS[scenario].name}</span><span className="shrink-0 text-primary">Wechseln</span>
            </button>
          )}
        </>
      }>
        <div className="mx-auto min-h-5 max-w-lg text-sm split:min-h-10 leading-snug text-gray-200 [text-shadow:0_1px_4px_#000] short:min-h-8 short:text-xs" aria-live="polite">
          {(!isWeekly && task(HERO_IDS)) || <><p>{heroText(shownHero, texts).text}</p>{HEROES[shownHero].trait && <p className="font-bold text-coin">{HEROES[shownHero].trait}</p>}<p className="hidden text-xs text-muted split:block short:hidden">{statText(HEROES[shownHero].stats)}</p></>}
        </div>
        {!isWeekly && <fieldset className="mt-3 hidden split:block short:mt-1.5">
          <legend className="sr-only">Figur</legend>
          <div className="grid grid-cols-7 gap-2 short:gap-1.5">{heroTiles}</div>
        </fieldset>}
      </Stage>

      <div className="flex min-h-[calc(66dvh-env(safe-area-inset-top))] flex-col gap-3 pt-3 split:min-h-0 split:overflow-y-auto split:border-l split:border-line short:gap-2 short:pt-2" style={SAFE_SIDES}>
        <div className="mx-auto flex w-full max-w-xl grow flex-col gap-3 split:my-auto split:grow-0 split:gap-4 split:px-4 split:pb-6 split:pt-3 short:my-0 short:grow short:gap-2 short:px-0 short:pb-0 short:pt-0">
          {custom ? (
            <section className="rounded-card border border-line-strong bg-surface p-3 short:p-2">
              <h2 className="font-extrabold">{custom.name}</h2>
              <p className="text-sm text-muted">{custom.story}</p>
              <p className="mt-1 text-xs text-muted">{story?.trial ? "Probelauf: Alle Stufen, Figuren und Waffen sind frei. Gewertet wird nichts." : `${custom.waves.length} Wellen. Hier zählt nur dein eigener Bestwert, ohne Münzen, Rangliste oder Freischaltungen.`}</p>
            </section>
          ) : <div className="grid grid-cols-3 gap-2 short:gap-1.5" role="group" aria-label="Spielmodus">
            {([["campaign", "Kampagne", "Mit Geschichte", BookOpen], ["endless", "Endlos", modes ? "Für die Rangliste" : "Nach deinem ersten Sieg", modes ? InfinityIcon : Lock],
              ["weekly", "Wochenlauf", !modes ? "Nach deinem ersten Sieg" : week.won ? "Gewonnen" : days <= 1 ? "Endet heute" : `Noch ${days} Tage`, modes ? CalendarDays : Lock]] as const).map(([id, name, text, Icon]) => (
              <button key={id} type="button" aria-pressed={mode === id} disabled={id !== "campaign" && !modes} onClick={() => setMode(id)}
                className={`disabled:border-line disabled:text-muted flex min-h-14 min-w-0 flex-col items-center gap-1 rounded-card border-2 px-1.5 py-2 text-center transition split:flex-row split:gap-2.5 split:px-3 split:text-left short:min-h-11 short:gap-1.5 short:px-2 short:py-1 ${mode === id ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                <Icon size={24} className={`shrink-0 short:size-5 ${mode === id ? "text-primary" : "text-muted"}`} aria-hidden />
                <span className="min-w-0"><span className="block font-extrabold leading-tight short:text-sm">{name}</span><span className="block text-xs leading-tight text-muted short:text-[0.68rem]">{text}</span>
                  {id === "weekly" && modes && !week.won && <span className="mt-0.5 flex items-center justify-center gap-1 text-xs font-bold leading-tight text-coin split:justify-start short:hidden"><Coins size={12} aria-hidden /> {OMAGEDDON_WEEKLY_COINS} Münzen</span>}</span>
              </button>
            ))}
          </div>}
          {saved && (
            <section className="flex items-center gap-3 rounded-card border-2 border-primary bg-primary-soft p-3 short:p-2">
              <div className="min-w-0 grow">
                <h2 className="font-extrabold">{saved.phase === "lost" || saved.phase === "won" ? "Lauf noch nicht gewertet" : saved.run.mode === "endless" ? "Angefangener Endlos-Lauf" : "Angefangener Lauf"}</h2>
                <p className="text-xs text-muted">{saved.run.mode === "weekly" && "Wochenlauf, "}{saved.run.mode !== "endless" && `${saved.run.story?.campaign.title ?? SCENARIOS[saved.run.scenario].name}, Stufe ${saved.run.danger}, `}{HEROES[saved.run.hero].name}, Welle {saved.wave}. Ein neuer Lauf ersetzt ihn.</p>
              </div>
              <Button primary padDefault padKey={PAD.Start} onClick={onResume} disabled={busy} className="shrink-0">{saved.phase === "lost" || saved.phase === "won" ? "Jetzt werten" : "Weiterspielen"}</Button>
            </section>
          )}

          {!isWeekly && <><div className={`grid gap-2 split:hidden ${isEndless ? "grid-cols-2" : "grid-cols-3"}`}>
            {tabs.map(({ id, name, picture }) => (
              <button key={id} type="button" aria-pressed={tab === id} aria-label={`${tabLabel[id]} wählen, jetzt ${name}`} onClick={() => setTab(id)}
                className={`flex min-w-0 flex-col items-center gap-0.5 rounded-card border-2 p-1.5 transition ${tab === id ? "border-primary bg-primary-soft" : "border-line bg-surface"}`}>
                <span className="text-[0.7rem] font-semibold text-muted">{tabLabel[id]}</span>
                {picture}
                <span className="w-full truncate text-center text-xs font-bold">{name}</span>
              </button>
            ))}
          </div>

          {/* Im Hochformat immer gleich hoch, damit beim Umschalten nichts springt */}
          <div className="min-h-32 split:contents">
            <fieldset className={`${tab === "hero" ? "" : "hidden"} split:hidden`}>
              <legend className="sr-only">Figur</legend>
              <div className="grid grid-cols-4 gap-1.5">{heroTiles}</div>
              <p className="mt-1.5 text-sm text-muted">{statText(HEROES[hero].stats)}</p>
            </fieldset>
            <fieldset className={field("weapon")}>
              <legend className={LEGEND}>Startwaffe</legend>
              <div className="grid grid-cols-6 gap-1.5 split:gap-2 short:gap-1.5">{WEAPON_IDS.map((id) => tile("weapon", id, WEAPONS[id].name, weapon === id, () => setWeapon(id)))}</div>
              <p className={note} aria-live="polite">{task(WEAPON_IDS) || <><b className="text-fg">{WEAPONS[weapon].name}:</b> {WEAPONS[weapon].text} <span className="short:hidden">{weaponFacts(weapon, 1)}.</span></>}</p>
            </fieldset>
            {!isEndless && <fieldset className={field("danger")}>
              <legend className={LEGEND}>Schwierigkeit</legend>
              <div className="grid grid-cols-5 gap-1.5 split:gap-2 short:gap-1.5">
                {DANGERS.map((d, i) => {
                  const n = i + 1, locked = n > open, active = danger === n;
                  return (
                    <button key={n} type="button" aria-pressed={active} aria-label={`Stufe ${n}: ${d.name}${locked ? `, gesperrt: ${dangerTask(n)}` : ""}`} title={d.name}
                      onClick={() => { if (locked) setDangerHint(n); else { setDangerHint(null); setDanger(n); } }}
                      className={`relative min-h-12 rounded-card border-2 p-1 text-xl font-extrabold transition short:min-h-11 ${active ? "border-coin bg-coin-soft text-coin" : "border-line bg-surface hover:border-line-strong"} ${locked ? "text-subtle" : ""}`}>
                      {n}
                      {locked && <Lock size={12} className="absolute right-1 top-1 text-muted" aria-hidden />}
                    </button>
                  );
                })}
              </div>
              <p className={note} aria-live="polite">
                {dangerHint ? <><Lock size={13} className="mr-1 inline" />{dangerTask(dangerHint)}</> : <><b className="text-fg">{DANGERS[danger - 1].name}:</b> {dangerText(danger, custom ?? SCENARIOS[scenario])}{danger === open && open < MAX_DANGER && " Ein Sieg schaltet die nächste Stufe frei."}</>}
              </p>
            </fieldset>}
          </div></>}
          {isEndless && (
            <section className={CARD}>
              <h2 className="font-extrabold">{ENDLESS.name}</h2>
              <p className="text-muted [@media(max-height:760px)_and_(orientation:portrait)]:hidden">{ENDLESS.story}</p>
              <div className="mt-1.5 flex items-center justify-between gap-3"><p className="font-semibold">{endless.month.place ? `Diesen Monat: Platz ${endless.month.place} mit ${fmt(endless.month.best)} Punkten. ` : "Diesen Monat hast du noch keinen Lauf. "}{endless.all.best > 0 && `Dein Rekord: ${fmt(endless.all.best)} Punkte, Welle ${endless.all.wave}.`}</p>
              <Link href="/games/omageddon#omageddon-ranking" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control border border-line-strong px-3 font-bold hover:border-primary short:min-h-9"><Trophy size={16} className="text-coin" /> Rangliste</Link></div>
            </section>
          )}
          {isWeekly && (
            <section className={CARD}>
              <h2 className="text-base font-extrabold short:text-sm">Diese Woche für alle gleich</h2>
              <p className="text-muted">Du spielst mit {heroWith(weekly.hero)}, {WEAPONS[weekly.weapon].name} und Stufe {weekly.danger} („{DANGERS[weekly.danger - 1].name}“){several && ` in „${SCENARIOS[weekly.scenario].name}“`}. Zu Gast am Küchentisch: {guestName(weekly.guest, stage)}. Du hast beliebig viele Versuche.</p>
              <p className={`mt-1.5 flex items-center gap-1.5 font-bold ${week.won ? "text-success" : "text-coin"}`}><Coins size={16} aria-hidden /> {week.won ? "Gewonnen, deine Münzen hast du bekommen. Ab Montag gibt es einen neuen." : `${OMAGEDDON_WEEKLY_COINS} Münzen, wenn du alle Wellen überstehst`}</p>
              {week.best > 0 && <p className="mt-1 font-semibold">Dein Bestwert diese Woche: {fmt(week.best)}</p>}
            </section>
          )}

          <div className="sticky bottom-0 z-10 order-last mt-auto bg-canvas pt-2 split:static split:order-none split:mt-0 split:pt-0 short:sticky short:order-last short:mt-auto short:pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] split:pb-0 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {error && <p role="alert" className="mb-2 text-sm font-semibold text-danger">{error}</p>}
            <Button primary={!saved} padDefault={!saved} padKey={saved ? undefined : PAD.Start} onClick={() => onStart(story ? "workshop" : mode)} disabled={busy} className="min-h-14! w-full text-xl short:min-h-11! short:text-base">
              <Play size={20} /> {busy ? "Startet …" : <>Los geht’s <span className="text-sm font-semibold opacity-80">{isEndless ? "Endlos" : isWeekly ? "Wochenlauf" : `Stufe ${danger}, Punkte ${scoreFactor(danger)}`}</span></>}
            </Button>
          </div>

          {!story && (
            <nav aria-label="Nachschlagen" className="flex gap-2 short:gap-1.5">
              {told > 0 && (
                <button type="button" onClick={() => setReading(true)} aria-label={`Die Geschichte nachlesen, ${told} von ${STORY[scenario].length} Szenen aus „${SCENARIOS[scenario].name}“ erlebt`} className={LINK}>
                  <ScrollText size={20} className="shrink-0 text-primary" aria-hidden />{linkText("Geschichte", `${told} von ${STORY[scenario].length}`)}
                </button>
              )}
              <button type="button" onClick={() => setCodexOpen(true)} aria-label={`Kodex öffnen: Gegner, Figuren, Ausrüstung und Spielwissen, ${known.length} von ${entries.length} entdeckt${unread > 0 ? `, ${unread} neu` : ""}`} className={LINK}>
                <BookUser size={20} className="shrink-0 text-primary" aria-hidden />{linkText("Kodex", `${known.length} von ${entries.length}`)}
                {unread > 0 && <span className="absolute -right-1 -top-1.5 rounded-full bg-coin px-1.5 text-xs font-extrabold leading-[1.5] text-canvas">{unread} neu</span>}
              </button>
              <button type="button" onClick={() => setCollection(true)} aria-label={`Sammlung öffnen, ${done} von ${unlocks.length} freigeschaltet`} className={LINK}>
                <Trophy size={20} className="shrink-0 text-coin" aria-hidden />{linkText("Sammlung", `${done} von ${unlocks.length}`)}
              </button>
            </nav>
          )}
          <p className="text-center text-xs text-muted short:text-[0.68rem] short:leading-tight">
            {!story && !modes && <>{MODES_TASK}, dann öffnen sich Endlos und Wochenlauf. </>}
            {!story && next && <>{next.id === goal ? "Dein Ziel" : "Bald frei"}: <b className="text-fg">{unlockName(next)}</b> ({unlockCount(next, progress)}). </>}
            {!isEndless && !isWeekly && <>Heute zu Gast am Küchentisch: <b className="text-fg">{guestName(today, stage)}</b>. </>}
            {!isEndless && !isWeekly && best > 0 && <>Dein Bestwert: <b className="text-fg">{fmt(best)}</b>. </>}
            <span className="pointer-coarse:hidden">Laufen mit WASD, Pfeiltasten oder Controller, Pause mit P. </span>
            <span className="hidden pointer-coarse:inline">Finger auflegen und ziehen, um zu laufen. </span>
            Geschossen wird von selbst.
          </p>
        </div>
      </div>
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
      {picking && (
        <div className="fixed inset-0 z-20">
          <ScenarioPicker ids={scenarios} active={scenario} hero={hero} progress={progress} tester={tester} bests={bests}
            onPick={(id) => { setDangerHint(null); setScenario(id); setPicking(false); }} onClose={() => setPicking(false)} />
        </div>
      )}
      {reading && <div className="fixed inset-0 z-20"><StoryBook ids={scenarios} hero={hero} seen={seen} onClose={() => setReading(false)} /></div>}
      {collection && <div className="fixed inset-0 z-20"><Collection progress={progress} tester={tester} hero={hero} chosen={isWeekly ? [] : [hero, weapon]} goal={goal} setGoal={pinGoal} onPick={pickUnlock} onClose={() => setCollection(false)} /></div>}
      {codexOpen && <div className="fixed inset-0 z-20"><Codex userId={userId} progress={progress} hero={hero} start={codexOpen === true ? undefined : codexOpen} onClose={() => { setRead(loadRead(localStorage, userId)); setCodexOpen(false); }} /></div>}
    </div>
  );
}
