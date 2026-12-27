// ============================================
// OMAgeddon — letzte Auswahl auf dem Startbildschirm (nur in diesem Browser)
// ============================================

import { isScenario, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { isScenarioOpen, openDanger, unlockedIds, type Progress } from "./unlocks";
import { isAllowedStart } from "./verify";

export interface Choice { hero: HeroId; weapon: WeaponId; danger: number; scenario: ScenarioId }

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (userId: string) => `omageddon-auswahl-${userId}`;

export function saveChoice(store: Store, userId: string, c: Choice): void {
  try { store.setItem(keyOf(userId), JSON.stringify(c)); } catch { /* privater Modus */ }
}

/** Gespeicherte Auswahl, soweit sie noch erlaubt ist; sonst Mini-Oma mit Stricknadeln im Haus auf der höchsten offenen Stufe */
export function loadChoice(store: Store, userId: string, progress: Progress, tester = false): Choice {
  const start: Choice = { hero: "oma", weapon: "needles", danger: openDanger(progress), scenario: "haus" };
  try {
    const c = JSON.parse(store.getItem(keyOf(userId)) ?? "null") as Partial<Choice> | null;
    if (!c || !isAllowedStart(String(c.hero), String(c.weapon), unlockedIds(progress))) return start;
    const scenario = isScenario(c.scenario) && isScenarioOpen(c.scenario, progress, tester) ? c.scenario : "haus", open = openDanger(progress, scenario);
    const danger = Number.isInteger(c.danger) && c.danger! >= 1 && c.danger! <= open ? c.danger! : open;
    return { hero: c.hero!, weapon: c.weapon!, danger, scenario };
  } catch { return start; }
}
