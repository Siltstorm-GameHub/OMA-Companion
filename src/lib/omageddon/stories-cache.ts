// Veröffentlichte Workshop-Kampagnen und angepasste Figurentexte zwischengespeichert: Seitenaufrufe kosten so keine Datenbankabfrage

import { revalidateTag, unstable_cache } from "next/cache";
import { listOpenStories } from "./campaigns";
import { getHeroTexts } from "./hero-texts-store";

const TAG = "omageddon-stories";
export const cachedStories = unstable_cache(listOpenStories, [TAG], { tags: [TAG], revalidate: 3600 });
/** Nach jedem Veröffentlichen oder Zurückziehen */
export const refreshStories = (): void => revalidateTag(TAG, { expire: 0 });

const HEROES_TAG = "omageddon-hero-texts";
export const cachedHeroTexts = unstable_cache(getHeroTexts, [HEROES_TAG], { tags: [HEROES_TAG], revalidate: 3600 });
export const refreshHeroTexts = (): void => revalidateTag(HEROES_TAG, { expire: 0 });
