import Image from "next/image";
import { getWanderpokal, type WanderpocalHolder } from "@/lib/wanderpocal";

/**
 * Pokal-Icons hinter einem Namen — gemeinsam genutzt von WanderpocalBadge (Client, Halter als Array)
 * und WanderpocalBadgeServer (RSC, Halter-Map). Höchstens zwei Icons, in Anzeige-Reihenfolge.
 */
export default function WanderpocalBadgeIcons({ trophies }: { trophies: WanderpocalHolder[] }) {
  return (
    <>
      {trophies.slice(0, 2).map((t) => {
        const def = getWanderpokal(t.scopeValue);
        if (!def) return null;
        const title = `Wanderpokal ${def.title}${t.defenses > 0 ? ` (${t.defenses}× verteidigt)` : ""}`;
        return (
          <span key={t.scopeValue} title={title} className="ml-1 inline-flex items-center" aria-label={title}>
            <Image src={def.icon} alt={title} width={16} height={16} className="inline" />
          </span>
        );
      })}
    </>
  );
}
