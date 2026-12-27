// ============================================
// OMAgeddon — Bereich im Games-Hub: Testversion-Hinweis, eigener Stand, Rangliste
// ============================================

import Link from "next/link";
import LeaderboardList from "@/components/games/LeaderboardList";
import OmaWordmark from "@/components/OmaWordmark";
import { Gamepad2, Monitor, Play, Smartphone } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { HEROES, SCENARIO, WAVES } from "@/lib/omageddon/data";
import type { getPlayer, getRanking } from "@/lib/omageddon/service";
import { unlockedIds, UNLOCKS } from "@/lib/omageddon/unlocks";
import { BetaBadge, BetaNotice } from "./BetaNotice";
import { heroIcon } from "./sprites";

const fmt = (n: number) => n.toLocaleString("de-DE");

interface Props {
  userId: string;
  player: Awaited<ReturnType<typeof getPlayer>>;
  ranking: Awaited<ReturnType<typeof getRanking>>;
  endlessRanking: Awaited<ReturnType<typeof getRanking>>;
}

export default function OmageddonHub({ userId, player, ranking, endlessRanking }: Props) {
  const heroName = (h: Props["ranking"][number]["hero"]) => (h && HEROES[h] ? `, ${HEROES[h].name}` : "");
  const controls = [
    { icon: Monitor, name: "Tastatur", text: "Laufen mit WASD oder Pfeiltasten, Pause mit P" },
    { icon: Smartphone, name: "Handy", text: "Finger auflegen und ziehen" },
    { icon: Gamepad2, name: "Controller", text: "wird automatisch erkannt" },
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
              <p className="mt-1 text-sm text-muted">{unlockedIds(player.progress).length} von {UNLOCKS.length} freigeschaltet</p>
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
        <div className="min-w-0 space-y-5">
          <section aria-labelledby="omageddon-ranking" className="space-y-3">
            <h2 id="omageddon-ranking" className="font-display text-lg font-bold text-fg">Rangliste der Testversion</h2>
            <LeaderboardList
              rows={ranking.map((r) => ({
                userId: r.userId, name: r.name, image: r.image, value: fmt(r.score),
                detail: `Welle ${r.wave} von ${WAVES.length}${heroName(r.hero)}`,
              }))}
              viewerId={userId} limit={10}
              note="Bester Lauf je Mitglied, ohne Belohnungen"
              emptyText="Noch hat niemand gespielt. Hol dir Platz 1!"
              absentText="Beende einen Lauf, um hier zu erscheinen."
            />
          </section>
          <section aria-labelledby="omageddon-endless" className="space-y-3">
            <h2 id="omageddon-endless" className="font-display text-lg font-bold text-fg">Endlos-Rangliste</h2>
            <LeaderboardList
              rows={endlessRanking.map((r) => ({ userId: r.userId, name: r.name, image: r.image, value: fmt(r.score), detail: `Bis Welle ${r.wave}${heroName(r.hero)}` }))}
              viewerId={userId} limit={10}
              note={`Wer HELFI besiegt, spielt ab Welle ${WAVES.length + 1} weiter, bis Schluss ist`}
              emptyText="Noch ist niemand weiter als bis zum Sieg gekommen."
              absentText="Gewinne einen Lauf und spiel danach weiter, um hier zu erscheinen."
            />
          </section>
        </div>
      </div>
    </div>
  );
}
