import { getUserTrophies, type WanderpocalHoldersMap } from "@/lib/wanderpocal";
import WanderpocalBadgeIcons from "@/components/WanderpocalBadgeIcons";

interface Props {
  userId: string;
  holdersMap: WanderpocalHoldersMap;
}

/** Wanderpokal-Icons hinter einem Namen (RSC-Seiten, eine Halter-Map pro Seite). */
export default function WanderpocalBadgeServer({ userId, holdersMap }: Props) {
  const trophies = getUserTrophies(holdersMap, userId);
  return trophies.length ? <WanderpocalBadgeIcons trophies={trophies} /> : null;
}
