"use client";
import { buildHoldersMap, getUserTrophies, type WanderpocalHolder } from "@/lib/wanderpocal";
import WanderpocalBadgeIcons from "@/components/WanderpocalBadgeIcons";

interface Props {
  userId: string;
  /** Plain array (JSON-serializable) passed from server → client */
  holders: WanderpocalHolder[];
}

/** Wanderpokal-Icons hinter einem Namen (Client-Komponenten). */
export default function WanderpocalBadge({ userId, holders }: Props) {
  const trophies = getUserTrophies(buildHoldersMap(holders), userId);
  return trophies.length ? <WanderpocalBadgeIcons trophies={trophies} /> : null;
}
