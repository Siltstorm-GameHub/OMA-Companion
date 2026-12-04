import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import { getWanderpokal, type WanderpocalHolder } from "@/lib/wanderpocal";

/**
 * Pokal-Embleme hinter einem Namen — gemeinsam genutzt von WanderpocalBadge (Client, Halter als Array)
 * und WanderpocalBadgeServer (RSC, Halter-Map). Höchstens zwei, in Anzeige-Reihenfolge.
 */
export default function WanderpocalBadgeIcons({ trophies }: { trophies: WanderpocalHolder[] }) {
  return (
    <>
      {trophies.slice(0, 2).map((t) => {
        const def = getWanderpokal(t.scopeValue);
        if (!def) return null;
        const title = `Wanderpokal ${def.title}${t.defenses > 0 ? ` (${t.defenses}× verteidigt)` : ""}`;
        return (
          <span key={t.scopeValue} className="ml-1 inline-flex items-center align-middle">
            <WanderpokalEmblem trophy={t.scopeValue} size="xs" title={title} />
          </span>
        );
      })}
    </>
  );
}
