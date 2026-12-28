"use client";
// ============================================
// OMAgeddon — Startbildschirm: Bühne mit der Figur, Auswahl, Wochenlauf und nächste Freischaltung
// ============================================
// Zwei Spalten am PC und am Handy im Querformat (`split`). Im Hochformat steht die Bühne oben, und drei Felder
// schalten um, was man gerade auswählt: So passt alles ohne Scrollen auf den Bildschirm.

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, BookUser, Coins, Infinity as InfinityIcon, Lock, Play, Trophy, X } from "lucide-react";
import { DANGERS, dangerText, ENDLESS, HERO_IDS, HEROES, heroWith, MAX_DANGER, SCENARIOS, WEAPON_IDS, WEAPONS, type HeroId, type ScenarioDef, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import type { SavedRun } from "@/lib/omageddon/saved-run";
import type { Bests, EndlessStands, RunMode, WeekStand } from "@/lib/omageddon/service";
import { heroText } from "@/lib/omageddon/hero-texts";
import { storyKey } from "@/lib/omageddon/campaign";
import { sceneKey, STORY } from "@/lib/omageddon/story";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { dangerTask, isDone, MODES_TASK, modesOpen, nextUnlocks, openDanger, openStoryDanger, unlockCount, unlockName, shownUnlocks, UNLOCKS, visibleScenarios, type Progress } from "@/lib/omageddon/unlocks";
import { codex, loadRead } from "@/lib/omageddon/codex";
import { guestName } from "@/lib/omageddon/guests";
import { guestOn, weekDaysLeft, type WeeklyRun } from "@/lib/omageddon/weekly";
import { BetaBadge } from "./BetaNotice";
import { Codex } from "./Codex";
import { ScenarioPicker } from "./ScenarioPicker";
import { heroIcon } from "./sprites";
import { Stage } from "./Stage";
import { StoryBook } from "./Story";
import { Button, PAD, Panel, SAFE_SIDES, scoreFactor, statText, UnlockPicture, UnlockRow, useAllyStage, useHeroTexts, weaponFacts } from "./ui";

interface Props {
  userId: string;
  /** Diese Seite spielt nur eine Kampagne aus dem Workshop. trial: Probelauf mit allen Stufen, zurück geht es zum Editor */
  story?: { id: string; custom: ScenarioDef; trial: boolean };
  mode: "campaign" | "endless"; setMode: (m: "campaign" | "endless") => void;
  hero: HeroId; setHero: (h: HeroId) => void;
  weapon: WeaponId; setWeapon: (w: WeaponId) => void;
  danger: number; setDanger: (d: number) => void;
  scenario: ScenarioId; setScenario: (s: ScenarioId) => void; tester: boolean;
  weekly: WeeklyRun; week: WeekStand; endless: EndlessStands; /** Bekannte Szenen der Geschichte */ seen: string[];
  progress: Progress; bests: Bests; busy: boolean; error: string | null; onStart: (mode: RunMode) => void;
  /** Unterbrochener Lauf, der sich fortsetzen lässt */
  saved: SavedRun | null; onResume: () => void;
}

const fmt = (n: number) => n.toLocaleString("de-DE");
type Tab = "hero" | "weapon" | "danger";
const CARD = "flex w-full items-center gap-3 rounded-card border border-line-strong bg-surface p-3 text-left short:p-2";
const LEGEND = "sr-only split:not-sr-only split:mb-1.5! split:font-bold short:mb-1! short:text-sm";

export function StartScreen({ userId, story, mode, setMode, hero, setHero, weapon, setWeapon, danger, setDanger, scenario, setScenario, tester, weekly, week, endless, seen, progress, bests, busy, error, onStart, saved, onResume }: Props) {
  const [collection, setCollection] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const stage = useAllyStage(), texts = useHeroTexts(), entries = codex(progress, stage, texts), known = entries.filter((e) => e.known);
  const [read, setRead] = useState(() => loadRead(localStorage, userId));
  const unread = read ? known.filter((e) => !read.includes(e.key)).length : 0;
  const [picking, setPicking] = useState(false);
  // Die Auswahl erscheint erst, wenn es etwas auszuwählen gibt
  const scenarios = visibleScenarios(tester, progress), several = scenarios.length > 1;
  const custom = story?.custom;
  const best = bests[story ? storyKey(story.id) : scenario] ?? 0, isEndless = !story && mode === "endless";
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
  const [next] = nextUnlocks(progress, 1, tester);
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
  const tabLabel: Record<Tab, string> = { hero: "Figur", weapon: "Startwaffe", danger: "Schwierigkeit" };

  return (
    <div role="dialog" aria-modal="true" aria-label="OMAgeddon starten" className="absolute inset-0 overflow-y-auto split:grid split:grid-cols-[1.25fr_1fr] split:overflow-hidden short:grid-cols-2" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Stage scenario={isEndless ? null : scenario} custom={custom} hero={hero} weapon={weapon} title={
        <>
          <Link href={story?.trial ? `/games/omageddon/workshop/${story.id}` : "/games/omageddon"} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gray-300 hover:text-fg short:min-h-9"><ArrowLeft size={18} /> <span>Zurück<span className="hidden split:inline short:hidden"> {story?.trial ? "zum Workshop" : "zur App"}</span></span></Link>
          <h1 className="mb-1.5 text-3xl font-extrabold leading-none tracking-wide [text-shadow:0_3px_12px_#000] split:text-5xl short:text-2xl">OMAgeddon</h1>
          <BetaBadge />
          {custom && <p className="mt-1.5 max-w-40 text-sm font-bold leading-tight text-primary [text-shadow:0_1px_4px_#000] split:max-w-xs split:text-lg short:text-xs">{custom.name}</p>}
          {several && !isEndless && !story && (
            <button type="button" onClick={() => setPicking(true)} aria-label={`Kampagne wechseln, jetzt ${SCENARIOS[scenario].name}`} className="mt-1.5 flex min-h-11 max-w-28 flex-col justify-center gap-0.5 rounded-control border border-line-strong bg-surface/85 px-2.5 py-1 text-left text-xs font-bold leading-tight hover:border-primary split:max-w-xs split:flex-row split:items-center split:gap-2 split:px-3 split:text-sm short:max-w-28 short:flex-col short:items-start short:gap-0.5 short:px-2.5 short:text-xs">
              <span className="min-w-0">{SCENARIOS[scenario].name}</span><span className="shrink-0 text-primary">Wechseln</span>
            </button>
          )}
        </>
      }>
        <div className="mx-auto min-h-10 max-w-lg text-sm leading-snug text-gray-200 [text-shadow:0_1px_4px_#000] short:min-h-8 short:text-xs" aria-live="polite">
          {task(HERO_IDS) || <><p>{heroText(hero, texts).text}</p>{HEROES[hero].trait && <p className="font-bold text-coin">{HEROES[hero].trait}</p>}<p className="hidden text-xs text-muted split:block short:hidden">{statText(HEROES[hero].stats)}</p></>}
        </div>
        <fieldset className="mt-3 hidden split:block short:mt-1.5">
          <legend className="sr-only">Figur</legend>
          <div className="grid grid-cols-7 gap-2 short:gap-1.5">{heroTiles}</div>
        </fieldset>
      </Stage>

      <div className="flex min-h-[calc(58dvh-env(safe-area-inset-top))] flex-col gap-3 pt-3 split:min-h-0 split:overflow-y-auto split:border-l split:border-line short:gap-2 short:pt-2" style={SAFE_SIDES}>
        <div className="mx-auto flex w-full max-w-xl grow flex-col gap-3 split:my-auto split:grow-0 split:gap-4 split:px-4 split:pb-6 split:pt-3 short:my-0 short:grow short:gap-2 short:px-0 short:pb-0 short:pt-0">
          {custom ? (
            <section className="rounded-card border border-line-strong bg-surface p-3 short:p-2">
              <h2 className="font-extrabold">{custom.name}</h2>
              <p className="text-sm text-muted">{custom.story}</p>
              <p className="mt-1 text-xs text-muted">{story?.trial ? "Probelauf: Alle Stufen, Figuren und Waffen sind frei. Gewertet wird nichts." : `${custom.waves.length} Wellen. Hier zählt nur dein eigener Bestwert, ohne Münzen, Rangliste oder Freischaltungen.`}</p>
            </section>
          ) : <div className="grid grid-cols-2 gap-2" role="group" aria-label="Spielmodus">
            {([["campaign", "Kampagne", "Geschichte mit Ende", BookOpen], ["endless", "Endlos", modes ? "Für die Rangliste" : "Nach deinem ersten Sieg", modes ? InfinityIcon : Lock]] as const).map(([id, name, text, Icon]) => (
              <button key={id} type="button" aria-pressed={mode === id} disabled={id === "endless" && !modes} onClick={() => setMode(id)}
                className={`disabled:border-line disabled:text-muted flex min-h-14 items-center gap-2.5 rounded-card border-2 px-3 py-2 text-left transition short:min-h-11 short:py-1 ${mode === id ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                <Icon size={24} className={`shrink-0 ${mode === id ? "text-primary" : "text-muted"}`} aria-hidden />
                <span className="min-w-0"><span className="block font-extrabold leading-tight">{name}</span><span className="block text-xs text-muted">{text}</span></span>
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

          <div className={`grid gap-2 split:hidden ${isEndless ? "grid-cols-2" : "grid-cols-3"}`}>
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
          </div>
          {isEndless && (
            <section className="rounded-card border border-line-strong bg-surface p-3 text-sm short:p-2 short:text-xs">
              <h2 className="font-extrabold">{ENDLESS.name}</h2>
              <p className="text-muted">{ENDLESS.story}</p>
              <p className="mt-1.5 font-semibold">{endless.month.place ? `Diesen Monat: Platz ${endless.month.place} mit ${fmt(endless.month.best)} Punkten. ` : "Diesen Monat hast du noch keinen Lauf. "}{endless.all.best > 0 && `Dein Rekord: ${fmt(endless.all.best)} Punkte, Welle ${endless.all.wave}.`}</p>
            </section>
          )}

          <div className="sticky bottom-0 z-10 order-last mt-auto bg-canvas pt-2 split:static split:order-none split:mt-0 split:pt-0 short:sticky short:order-last short:mt-auto short:pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] split:pb-0 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {error && <p role="alert" className="mb-2 text-sm font-semibold text-danger">{error}</p>}
            <Button primary={!saved} padDefault={!saved} padKey={saved ? undefined : PAD.Start} onClick={() => onStart(story ? "workshop" : mode)} disabled={busy} className="min-h-14! w-full text-xl short:min-h-11! short:text-base">
              <Play size={20} /> {busy ? "Startet …" : <>Los geht’s <span className="text-sm font-semibold opacity-80">{isEndless ? "Endlos" : `Stufe ${danger}, Punkte ${scoreFactor(danger)}`}</span></>}
            </Button>
          </div>

          {!story && !isEndless && told > 0 && (
            <button type="button" onClick={() => setReading(true)} className={`${CARD} transition hover:border-primary`}>
              <BookOpen size={26} className="mx-2 shrink-0 text-primary" />
              <span className="min-w-0 grow"><span className="block font-extrabold leading-tight">Die Geschichte nachlesen</span><span className="block text-xs text-muted">{told} von {STORY[scenario].length} Szenen aus „{SCENARIOS[scenario].name}“ erlebt</span></span>
            </button>
          )}
          {!story && <><button type="button" onClick={() => setCodexOpen(true)} className={`${CARD} transition hover:border-primary`}>
            <BookUser size={26} className="mx-2 shrink-0 text-primary" />
            <span className="min-w-0 grow"><span className="block font-extrabold leading-tight">Kodex</span><span className="block text-xs text-muted">Gegner, Figuren und Spielwissen: {known.length} von {entries.length} entdeckt</span></span>
            {unread > 0 && <span className="shrink-0 rounded-full bg-coin px-2 py-0.5 text-xs font-extrabold text-canvas">{unread} neu</span>}
          </button>
          {modes ? <section className={CARD}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal", weekly.hero)} alt="" className="h-10 w-10 shrink-0 object-contain" />
            <div className="min-w-0 grow">
              <h2 className="font-extrabold leading-tight">Wochenlauf</h2>
              <p className="text-xs text-muted">Alle mit {heroWith(weekly.hero)} und {WEAPONS[weekly.weapon].name}{several && ` in „${SCENARIOS[weekly.scenario].name}“`}, {days <= 1 ? "endet heute" : `noch ${days} Tage`}. Zu Gast: {guestName(weekly.guest, stage)}.</p>
              <p className={`mt-0.5 flex items-center gap-1 text-xs font-bold ${week.won ? "text-success" : "text-coin"}`}><Coins size={13} aria-hidden /> {week.won ? "Gewonnen, deine Münzen hast du bekommen" : `${OMAGEDDON_WEEKLY_COINS} Münzen, wenn du ihn gewinnst`}</p>
            </div>
            <Button onClick={() => onStart("weekly")} disabled={busy} label="Wochenlauf spielen" className="shrink-0">Spielen</Button>
          </section> : <section className={CARD}>
            <Lock size={22} className="mx-2 shrink-0 text-muted" aria-hidden />
            <div className="min-w-0 grow">
              <h2 className="font-extrabold leading-tight">Endlos-Modus und Wochenlauf</h2>
              <p className="text-xs text-muted">{MODES_TASK}, dann kämpfst du um die Rangliste und jede Woche um {OMAGEDDON_WEEKLY_COINS} Münzen.</p>
            </div>
          </section>}
          <button type="button" onClick={() => setCollection(true)} aria-label={`Sammlung öffnen, ${done} von ${unlocks.length} freigeschaltet`} className={`${CARD} transition hover:border-primary`}>
            {next ? <UnlockPicture u={next} locked className="h-10 w-10 shrink-0" /> : <Trophy size={26} className="mx-2 shrink-0 text-coin" />}
            <span className="min-w-0 grow">
              <span className="block font-extrabold leading-tight">{next ? `Bald frei: ${unlockName(next)}` : "Alles freigeschaltet"}</span>
              <span className="block text-xs text-muted">{next ? `${next.task} (${unlockCount(next, progress)})` : "Sieh dir deine Sammlung an."}</span>
              {next && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-canvas"><span className="block h-full rounded-full bg-coin" style={{ width: `${Math.min(100, (next.value(progress) / next.goal) * 100)}%` }} /></span>}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-muted"><Trophy size={16} /> {done}/{unlocks.length}</span>
          </button></>}
          <p className="text-center text-xs text-muted">
            {!isEndless && <>Heute zu Gast am Küchentisch: <b className="text-fg">{guestName(today, stage)}</b>. </>}
            {!isEndless && best > 0 && <>Dein Bestwert: <b className="text-fg">{fmt(best)}</b>. </>}
            <span className="pointer-coarse:hidden">Laufen mit WASD, Pfeiltasten oder Controller, Pause mit P. </span>
            <span className="hidden pointer-coarse:inline">Finger auflegen und ziehen, um zu laufen. </span>
            Geschossen wird von selbst.
          </p>
        </div>
      </div>
      {picking && (
        <div className="fixed inset-0 z-20">
          <ScenarioPicker ids={scenarios} active={scenario} hero={hero} progress={progress} tester={tester} bests={bests}
            onPick={(id) => { setDangerHint(null); setScenario(id); setPicking(false); }} onClose={() => setPicking(false)} />
        </div>
      )}
      {reading && <div className="fixed inset-0 z-20"><StoryBook ids={scenarios} hero={hero} seen={seen} onClose={() => setReading(false)} /></div>}
      {codexOpen && <div className="fixed inset-0 z-20"><Codex userId={userId} progress={progress} hero={hero} onClose={() => { setRead(loadRead(localStorage, userId)); setCodexOpen(false); }} /></div>}
      {collection && (
        <div className="fixed inset-0 z-20">
          <Panel title={`Sammlung: ${done} von ${unlocks.length}`} mood="level" hero={hero} wide>
            <p className="mb-4 text-sm text-muted">Freischaltungen bringen Abwechslung, aber keine besseren Werte: Am Ende zählt, wie du spielst.</p>
            <ul className="grid gap-3 md:grid-cols-2">{unlocks.map((u) => <UnlockRow key={u.id} u={u} p={progress} />)}</ul>
            <Button padDefault padBack onClick={() => setCollection(false)} className="sticky bottom-3 mt-5 w-full shadow-card"><X size={18} /> Schließen</Button>
          </Panel>
        </div>
      )}
    </div>
  );
}
