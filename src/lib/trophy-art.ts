import { getWanderpokal } from "@/lib/wanderpocal";

/**
 * Pfade der Pokalbilder in public/pokale (gezeichnet von scripts/generate-trophies.mjs).
 * Kristall = Wanderpokal (nur geliehen), Gold = Turnier- oder Saisonsieg (für immer).
 * Alle Bilder sind quadratisch.
 */
export type GoldKind = "tournament" | "season";

/** Wanderpokal; small = nur die Figur ohne Sockel, für kleine Größen neben Namen. */
export function crystalTrophySrc(trophy: string, small = false): string | null {
  const def = getWanderpokal(trophy);
  return def ? `/pokale/kristall-${def.key}${small ? "-klein" : ""}.svg` : null;
}

/** Goldpokal; ohne (bekannte) Spielart der klassische Kelch. */
export function goldTrophySrc(motif: string | null, kind: GoldKind): string {
  const key = getWanderpokal(motif ?? "")?.key ?? "klassik";
  return `/pokale/gold-${key}${kind === "season" ? "-saison" : ""}.svg`;
}
