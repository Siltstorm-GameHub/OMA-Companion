import type { EventCategory } from "@prisma/client";

/** Pfad zum Pokal-Icon (480×480, transparenter Hintergrund) je Event-Kategorie. */
export const POKAL_CATEGORY_IMAGE: Record<EventCategory, string> = {
  competitive: "/pokale/competitive.png",
  fun: "/pokale/fun.png",
  casual: "/pokale/casual.png",
  training: "/pokale/training.png",
  community_event: "/pokale/community_event.png",
  special: "/pokale/special.png",
};

/** Titel des Event-Pokals je Kategorie (früher zugleich die Namen der Kategorie-Wanderpokale). */
const POKAL_CATEGORY_TITLE: Record<EventCategory, string> = {
  competitive:     "Gladiator",
  fun:             "Partylöwe",
  casual:          "Freigeist",
  training:        "Grinder",
  community_event: "Community-Held",
  special:         "Auserwählter",
};

/** Anzeigename der Kategorie eines Event-Pokals. */
export function getPokalCategoryLabel(category: EventCategory): string {
  return POKAL_CATEGORY_TITLE[category] ?? category;
}
