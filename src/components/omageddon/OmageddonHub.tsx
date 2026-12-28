// ============================================
// OMAgeddon — Bereich im Games-Hub: Testversion-Hinweis, eigener Stand, Rangliste
// ============================================

import Link from "next/link";
import LeaderboardList from "@/components/games/LeaderboardList";
import OmaWordmark from "@/components/OmaWordmark";
import { Gamepad2, Monitor, Play, Smartphone } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { HEROES, MAX_DANGER, SCENARIOS, WEAPONS, type ScenarioId } from "@/lib/omageddon/data";
import type { getPlayer, getRanking, Stand } from "@/lib/omageddon/service";
import { isDone, openDanger, shownUnlocks } from "@/lib/omageddon/unlocks";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { BetaBadge, BetaNotice } from "./BetaNotice";
import { RankingTabs } from "./RankingTabs";
import { heroIcon } from "./sprites";

const fmt = (n: number) => n.toLocaleString("de-DE");

type Rows = Awaited<ReturnType<typeof getRanking>>;

interface Props {
  userId: string;
  player: Awaited<ReturnType<typeof getPlayer>>;
  /** Sichtbare Szenarien mit ihren Ranglisten */
  scenarios: { id: ScenarioId; ranking: Rows; endlessRanking: Rows }[];
  weekRanking: Rows;
  weekly: WeeklyRun;
}

export default function OmageddonHub({ userId, player, scenarios, weekRanking, weekly }: Props) {
  const list = (rows: Rows, detail: (wave: number) => string) => rows.map((r) => ({
    userId: r.userId, name: r.name, image: r.image, value: fmt(r.score),
    detail: [detail(r.wave), r.danger > 0 && `Stufe ${r.danger}`, r.hero && HEROES[r.hero]?.name].filter(Boolean).join(", "),
  }));
  const controls = [
    { icon: Monitor, name: "Tastatur", text: "Laufen mit WASD oder Pfeiltasten, Pause mit P" },
    { icon: Smartphone, name: "Handy", text: "Finger auflegen und ziehen" },
    { icon: Gamepad2, name: "Controller", text: "Laufen mit dem linken Stick, in Menüs A für Auswählen, Pause mit Start" },
  ];
  const several = scenarios.length > 1;
  // Belohnungen eines Szenarios nur, wenn es selbst zu sehen ist
  const unlocks = shownUnlocks(true).filter((u) => !u.from || scenarios.some((s) => s.id === u.from));
  const { waves } = SCENARIOS.haus, weekWaves = SCENARIOS[weekly.scenario].waves.length;
  // Ohne Ergebnis in einem Szenario braucht es dafür auch keine Zeile
  const played = scenarios.map(({ id }) => ({ id, s: player.stands[id] })).filter((x): x is { id: ScenarioId; s: Stand } => (x.s?.best ?? 0) > 0);
  const stand = (s: Stand) => (
    <>
      <p className="text-2xl font-extrabold tabular-nums text-fg">{fmt(s.best)} Punkte</p>
      <p className="mt-1 text-sm text-muted">Dein Bestwert{s.place && `, Platz ${s.place}`}</p>
      {s.endless.best > 0 && <p className="mt-1 text-sm text-muted">Endlos: {fmt(s.endless.best)} Punkte, Welle {s.endless.wave}{s.endless.place && `, Platz ${s.endless.place}`}</p>}
    </>
  );
  const rankings = ({ id, ranking, endlessRanking }: Props["scenarios"][number]) => {
    const { waves, villain } = SCENARIOS[id];
    return (
      <RankingTabs tabs={[
        { id: "beste", label: "Beste Läufe", content: (
          <LeaderboardList
            rows={list(ranking, (w) => `Welle ${w} von ${waves.length}`)} viewerId={userId} limit={10}
            note="Bester Lauf je Mitglied. Höhere Stufen geben mehr Punkte."
            emptyText="Noch hat niemand gespielt. Hol dir Platz 1!" absentText="Beende einen Lauf, um hier zu erscheinen."
          />
        ) },
        { id: "endlos", label: "Endlos", content: (
          <LeaderboardList
            rows={list(endlessRanking, (w) => `Bis Welle ${w}`)} viewerId={userId} limit={10}
            note={`Wer ${villain} besiegt, spielt ab Welle ${waves.length + 1} weiter, bis Schluss ist`}
            emptyText="Noch ist niemand weiter als bis zum Sieg gekommen." absentText="Gewinne einen Lauf und spiel danach weiter, um hier zu erscheinen."
          />
        ) },
        { id: "woche", label: "Woche", content: (
          <LeaderboardList
            rows={list(weekRanking, (w) => `Welle ${w} von ${weekWaves}`)} viewerId={userId} limit={10}
            note={`Bis Sonntag spielen alle ${HEROES[weekly.hero].name} mit ${WEAPONS[weekly.weapon].name}${several ? ` in „${SCENARIOS[weekly.scenario].name}“` : ""}`}
            emptyText="Diese Woche hat noch niemand den Wochenlauf gespielt." absentText="Spiel den Wochenlauf, um hier zu erscheinen."
          />
        ) },
      ]} />
    );
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title={<OmaWordmark product="omageddon" size="lg" />}
        description={several ? `${waves.length} Wellen überstehen, Waffen sammeln und den Endgegner besiegen: ALLY im verrückten Haus oder RABATTO auf der Kaffeefahrt.` : `${SCENARIOS.haus.name}: ${waves.length} Wellen in vier Räumen überstehen, Waffen sammeln und den übereifrigen Helfer ALLY neu starten.`}
        actions={<BetaBadge />}
      />
      <BetaNotice />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Dein Stand" className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal")} alt="Mini-Oma" className="h-28 w-auto shrink-0" />
            <div className="min-w-0">
              {played.length === 0 && <><p className="text-2xl font-extrabold text-fg">Dein erster Lauf</p><p className="mt-1 text-sm text-muted">Ein Lauf dauert ungefähr zehn Minuten.</p></>}
              {played.map(({ id, s }) => <div key={id} className="mb-2 last-of-type:mb-0">{several && <p className="text-sm font-bold text-fg">{SCENARIOS[id].name}</p>}{stand(s)}</div>)}
              {player.week.best > 0 && <p className="mt-1 text-sm text-muted">Wochenlauf: {fmt(player.week.best)} Punkte{player.week.place && `, Platz ${player.week.place}`}</p>}
              <p className="mt-1 text-sm text-muted">{!several && `Stufe ${openDanger(player.progress)} von ${MAX_DANGER} erreicht, `} {unlocks.filter((u) => isDone(u, player.progress)).length} von {unlocks.length} freigeschaltet</p>
            </div>
          </div>
          <Link href="/games/omageddon/spielen" className={`${buttonClasses("primary", "md")} w-full`}><Play className="size-4" /> Testversion spielen</Link>
          <ul className="space-y-1.5 text-sm text-muted">
            {controls.map(({ icon: Icon, name, text }) => (
              <li key={name} className="flex gap-2"><Icon className="mt-0.5 size-4 shrink-0 text-subtle" /><span><b className="font-semibold text-fg">{name}:</b> {text}</span></li>
            ))}
            <li>Die Waffen zielen und schießen von selbst.</li>
          </ul>
        </section>
        <section aria-labelledby="omageddon-ranking" className="min-w-0 space-y-3">
          <h2 id="omageddon-ranking" className="font-display text-lg font-bold text-fg">Ranglisten der Testversion</h2>
          {several
            ? <RankingTabs label="Szenario wählen" tabs={scenarios.map((x) => ({ id: x.id, label: SCENARIOS[x.id].name, content: rankings(x) }))} />
            : rankings(scenarios[0])}
        </section>
      </div>
    </div>
  );
}
