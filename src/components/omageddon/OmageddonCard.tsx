// OMAgeddon in der Games-Übersicht (/games), als Testversion gekennzeichnet

import Link from "next/link";
import OmaWordmark, { OMA_PRODUCTS } from "@/components/OmaWordmark";
import { Play } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button-styles";
import { BetaBadge } from "./BetaNotice";
import { heroIcon } from "./sprites";

export default function OmageddonCard() {
  return (
    <section aria-labelledby="og-title" className="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card sm:flex-row md:col-span-2">
      <div className="flex h-36 shrink-0 items-end justify-center gap-1 pb-3 sm:h-auto sm:w-72 sm:items-center sm:pb-0"
        style={{ background: `radial-gradient(120% 90% at 50% 0%, ${OMA_PRODUCTS.omageddon.color}33, transparent 70%)` }}>
        {(["hilde", "oma", "rosi"] as const).map((h) => (
          // eslint-disable-next-line @next/next/no-img-element -- SVG aus dem Code, kein Bild-Asset
          <img key={h} src={heroIcon("normal", h)} alt="" className={h === "oma" ? "h-28 w-auto" : "h-20 w-auto"} />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3"><h2 id="og-title"><OmaWordmark product="omageddon" size="md" /></h2><BetaBadge /></div>
        <p className="text-sm text-muted">Erlebe in der Kampagne, wie die Old Masters Allies entstanden sind, oder kämpfe im Endlos-Modus um die Rangliste. Das Spiel ist noch nicht fertig, vieles kann sich ändern.</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <Link href="/games/omageddon" className={buttonClasses("primary", "md")}><Play className="size-4" /> Testversion ansehen</Link>
        </div>
      </div>
    </section>
  );
}
