// ============================================
// OMAgeddon — letzte Auswahl auf dem Startbildschirm (nur in diesem Browser)
// ============================================

import type { HeroId, WeaponId } from "./data";
import { openDanger, unlockedIds, type Progress } from "./unlocks";
import { isAllowedStart } from "./verify";

export interface Choice { hero: HeroId; weapon: WeaponId; danger: number }

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (userId: string) => `omageddon-auswahl-${userId}`;

export function saveChoice(store: Store, userId: string, c: Choice): void {
  try { store.setItem(keyOf(userId), JSON.stringify(c)); } catch { /* privater Modus */ }
}

/** Gespeicherte Auswahl, soweit sie noch erlaubt ist; sonst Mini-Oma mit Stricknadeln auf der höchsten offenen Stufe */
export function loadChoice(store: Store, userId: string, progress: Progress): Choice {
  const open = openDanger(progress);
  const start: Choice = { hero: "oma", weapon: "needles", danger: open };
  try {
    const c = JSON.parse(store.getItem(keyOf(userId)) ?? "null") as Partial<Choice> | null;
    if (!c || !isAllowedStart(String(c.hero), String(c.weapon), unlockedIds(progress))) return start;
    const danger = Number.isInteger(c.danger) && c.danger! >= 1 && c.danger! <= open ? c.danger! : open;
    return { hero: c.hero!, weapon: c.weapon!, danger };
  } catch { return start; }
}
