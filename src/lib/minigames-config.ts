import { prisma } from "./prisma";

export type MinigameKey = "prediction";

export interface MinigamesConfig {
  predictionEnabled: boolean;
  predictionMaxWager: number;
}

/** Höchst-Einsatz der Event-Sieger-Vorhersage — fest (die Admin-Seite „OMA Blocks“/Minigames ist entfernt) */
export const PREDICTION_MAX_WAGER = 500;

const DEFAULTS = { predictionEnabled: true };

// BotConfig-Key: ein früher gespeichertes Ein/Aus der Vorhersage gilt weiter (nur noch lesend)
const KEYS = {
  predictionEnabled: "minigames_prediction_enabled",
} as const;

export async function getMinigamesConfig(): Promise<MinigamesConfig> {
  const rows = await prisma.botConfig.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const map = new Map(rows.map(r => [r.key, r.value]));

  const bool = (key: string, fallback: boolean) => {
    const v = map.get(key);
    return v === undefined ? fallback : v === "true";
  };
  return {
    predictionEnabled: bool(KEYS.predictionEnabled, DEFAULTS.predictionEnabled),
    predictionMaxWager: PREDICTION_MAX_WAGER,
  };
}

export async function isMinigameEnabled(game: MinigameKey): Promise<boolean> {
  const config = await getMinigamesConfig();
  if (game === "prediction") return config.predictionEnabled;
  return false;
}
