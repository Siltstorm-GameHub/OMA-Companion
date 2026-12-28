// ============================================
// OMAgeddon — letzte Auswahl auf dem Startbildschirm (nur in diesem Browser)
// ============================================

import { isScenario, SCENARIO_IDS, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { isScenarioOpen, modesOpen, openDanger, unlockedIds, type Progress } from "./unlocks";
import { isAllowedStart } from "./verify";

export interface Choice { mode: "campaign" | "endless"; hero: HeroId; weapon: WeaponId; danger: number; scenario: ScenarioId }

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (userId: string) => `omageddon-auswahl-${userId}`;

export function saveChoice(store: Store, userId: string, c: Choice): void {
  try { store.setItem(keyOf(userId), JSON.stringify(c)); } catch { /* privater Modus */ }
}

/** Gespeicherte Auswahl, soweit sie noch erlaubt ist; sonst die Altmeisterin mit Stricknadeln in der ersten Kampagne auf der höchsten offenen Stufe */
export function loadChoice(store: Store, userId: string, progress: Progress, tester = false): Choice {
  const start: Choice = { mode: "campaign", hero: "oma", weapon: "needles", danger: openDanger(progress, SCENARIO_IDS[0]), scenario: SCENARIO_IDS[0] };
  try {
    const c = JSON.parse(store.getItem(keyOf(userId)) ?? "null") as Partial<Choice> | null;
    if (!c || !isAllowedStart(String(c.hero), String(c.weapon), unlockedIds(progress))) return start;
    const scenario = isScenario(c.scenario) && isScenarioOpen(c.scenario, progress, tester) ? c.scenario : SCENARIO_IDS[0], open = openDanger(progress, scenario);
    const danger = Number.isInteger(c.danger) && c.danger! >= 1 && c.danger! <= open ? c.danger! : open;
    return { mode: c.mode === "endless" && modesOpen(progress) ? "endless" : "campaign", hero: c.hero!, weapon: c.weapon!, danger, scenario };
  } catch { return start; }
}
