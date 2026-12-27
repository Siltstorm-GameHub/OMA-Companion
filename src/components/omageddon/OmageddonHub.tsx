// ============================================
// OMAgeddon — Bereich im Games-Hub: Testversion-Hinweis, eigener Stand, Rangliste
// ============================================

import Link from "next/link";
import LeaderboardList from "@/components/games/LeaderboardList";
import OmaWordmark from "@/components/OmaWordmark";
import { Gamepad2, Monitor, Play, Smartphone } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { HEROES, MAX_DANGER, SCENARIO, WAVES, WEAPONS } from "@/lib/omageddon/data";
import type { getPlayer, getRanking } from "@/lib/omageddon/service";
import { openDanger, unlockedIds, UNLOCKS } from "@/lib/omageddon/unlocks";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { BetaBadge, BetaNotice } from "./BetaNotice";
import { RankingTabs } from "./RankingTabs";
import { heroIcon } from "./sprites";

const fmt = (n: number) => n.toLocaleString("de-DE");

interface Props {
  userId: string;
  player: Awaited<ReturnType<typeof getPlayer>>;
  ranking: Awaited<ReturnType<typeof getRanking>>;
  endlessRanking: Awaited<ReturnType<typeof getRanking>>;
  weekRanking: Awaited<ReturnType<typeof getRanking>>;
  weekly: WeeklyRun;
}

export default function OmageddonHub({ userId, player, ranking, endlessRanking, weekRanking, weekly }: Props) {
  const list = (rows: Props["ranking"], detail: (wave: number) => string) => rows.map((r) => ({
    userId: r.userId, name: r.name, image: r.image, value: fmt(r.score),
    detail: [detail(r.wave), r.danger > 0 && `Stufe ${r.danger}`, r.hero && HEROES[r.hero]?.name].filter(Boolean).join(", "),
  }));
  const controls = [
    { icon: Monitor, name: "Tastatur", text: "Laufen mit WASD oder Pfeiltasten, Pause mit P" },
    { icon: Smartphone, name: "Handy", text: "Finger auflegen und ziehen" },
    { icon: Gamepad2, name: "Controller", text: "Laufen mit dem linken Stick, in Menüs A für Auswählen, Pause mit Start" },
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title={<OmaWordmark product="omageddon" size="lg" />}
        description={`${SCENARIO.name}: ${WAVES.length} Wellen in vier Räumen überstehen, Waffen sammeln und den Hausassistenten HELFI abschalten.`}
        actions={<BetaBadge />}
      />
      <BetaNotice />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Dein Stand" className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal")} alt="Mini-Oma" className="h-28 w-auto shrink-0" />
            <div className="min-w-0">
              <p className="text-2xl font-extrabold tabular-nums text-fg">{player.best > 0 ? `${fmt(player.best)} Punkte` : "Dein erster Lauf"}</p>
              <p className="mt-1 text-sm text-muted">{player.place ? `Dein Bestwert, Platz ${player.place}` : "Ein Lauf dauert ungefähr zehn Minuten."}</p>
              {player.endless.best > 0 && <p className="mt-1 text-sm text-muted">Endlos: {fmt(player.endless.best)} Punkte, Welle {player.endless.wave}{player.endless.place && `, Platz ${player.endless.place}`}</p>}
              {player.week.best > 0 && <p className="mt-1 text-sm text-muted">Wochenlauf: {fmt(player.week.best)} Punkte{player.week.place && `, Platz ${player.week.place}`}</p>}
              <p className="mt-1 text-sm text-muted">Stufe {openDanger(player.progress)} von {MAX_DANGER} erreicht, {unlockedIds(player.progress).length} von {UNLOCKS.length} freigeschaltet</p>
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
          <RankingTabs tabs={[
            { id: "beste", label: "Beste Läufe", content: (
              <LeaderboardList
                rows={list(ranking, (w) => `Welle ${w} von ${WAVES.length}`)} viewerId={userId} limit={10}
                note="Bester Lauf je Mitglied. Höhere Stufen geben mehr Punkte."
                emptyText="Noch hat niemand gespielt. Hol dir Platz 1!" absentText="Beende einen Lauf, um hier zu erscheinen."
              />
            ) },
            { id: "endlos", label: "Endlos", content: (
              <LeaderboardList
                rows={list(endlessRanking, (w) => `Bis Welle ${w}`)} viewerId={userId} limit={10}
                note={`Wer HELFI besiegt, spielt ab Welle ${WAVES.length + 1} weiter, bis Schluss ist`}
                emptyText="Noch ist niemand weiter als bis zum Sieg gekommen." absentText="Gewinne einen Lauf und spiel danach weiter, um hier zu erscheinen."
              />
            ) },
            { id: "woche", label: "Woche", content: (
              <LeaderboardList
                rows={list(weekRanking, (w) => `Welle ${w} von ${WAVES.length}`)} viewerId={userId} limit={10}
                note={`Bis Sonntag spielen alle ${HEROES[weekly.hero].name} mit ${WEAPONS[weekly.weapon].name}`}
                emptyText="Diese Woche hat noch niemand den Wochenlauf gespielt." absentText="Spiel den Wochenlauf, um hier zu erscheinen."
              />
            ) },
          ]} />
        </section>
      </div>
    </div>
  );
}
