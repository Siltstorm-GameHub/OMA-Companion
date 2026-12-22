import { prisma } from "@/lib/prisma";
import { buildHoldersMap, getUserTrophies, getScopeTitle, WANDERPOKALE, WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";

/** Wanderpokal-Scope, den `userId` gerade hält (siehe wanderpocal.ts). */
export interface OwnedWanderpokal {
  scopeType:  string;
  scopeValue: string;
  title:      string;
  winCount:   number;
  heldSince:  string;
  defenses:   number;
}

export interface WanderpokalHolderPerson {
  userId:    string;
  name:      string;
  avatarUrl: string | null;
  winCount:  number;
}

/**
 * ALLE 7 Wanderpokale (lib/wanderpocal.ts → WANDERPOKALE), unabhängig vom eigenen
 * Besitz — für die "wer hält gerade die anderen Wanderpokale"-Anzeige.
 * `holders` ist leer, wenn der Scope noch nie vergeben wurde; nach einem Teamsieg oder Gleichstand
 * stehen alle Halter drin (`userId` selbst zuerst).
 * `myWinCount` kommt aus `WanderpocalStat` (kumulierte Siege pro Scope,
 * unabhängig davon wer GERADE hält) — für den Vergleich "eigene Siege vs.
 * aktueller Halter", auch wenn man selbst nie Halter war.
 */
export interface WanderpokalHolderStatus {
  scopeType:        string;
  scopeValue:       string;
  title:            string;
  ownedByMe:        boolean;
  holders:          WanderpokalHolderPerson[];
  heldSince:        string | null;
  defenses:         number | null;
  myWinCount:       number;
}

/**
 * Wanderpokal-Daten für den 3D-Pokal-Viewer + die "wer hält den Rest"-Anzeige
 * auf der Profilseite.
 */
export async function loadWanderpokalStatus(userId: string): Promise<{
  wanderpokale: OwnedWanderpokal[];
  wanderpokalStatus: WanderpokalHolderStatus[];
}> {
  // Alle 7 Pokale zusammen sind eine Handvoll Zeilen — genauso teuer, ALLE
  // Halter auf einmal zu laden (statt nur die des Users), damit die Anzeige
  // zeigen kann, wer die Wanderpokale hält, die man selbst nicht besitzt.
  // Inkl. Avatar für die Profilbild-Anzeige.
  const [wanderpokalHolders, myWanderpokalStats] = await Promise.all([
    prisma.wanderpocalHolder.findMany({
      where: { scopeType: WANDERPOKAL_SCOPE },
      include: { user: { select: { id: true, username: true, name: true, image: true } } },
    }),
    // Eigene kumulierte Siege pro Scope (WanderpocalStat, unabhängig vom
    // AKTUELLEN Halter) — für den "Du: X Siege"-Vergleich, auch bei Scopes,
    // die man selbst nie gehalten hat.
    prisma.wanderpocalStat.findMany({ where: { userId, scopeType: WANDERPOKAL_SCOPE } }),
  ]);

  const holdersMap = buildHoldersMap(wanderpokalHolders);
  const wanderpokale: OwnedWanderpokal[] = getUserTrophies(holdersMap, userId).map(h => ({
    scopeType:  h.scopeType,
    scopeValue: h.scopeValue,
    title:      getScopeTitle(h.scopeType, h.scopeValue),
    winCount:   h.winCount,
    heldSince:  h.heldSince.toISOString(),
    defenses:   h.defenses,
  }));

  const allScopes: [string, string][] = WANDERPOKALE.map(w => [WANDERPOKAL_SCOPE, w.key]);
  const myStatsMap = new Map(myWanderpokalStats.map(s => [`${s.scopeType}:${s.scopeValue}`, s.winCount]));
  const wanderpokalStatus: WanderpokalHolderStatus[] = allScopes.map(([scopeType, scopeValue]) => {
    const rows = wanderpokalHolders
      .filter(h => h.scopeType === scopeType && h.scopeValue === scopeValue)
      .sort((a, b) => Number(b.userId === userId) - Number(a.userId === userId));
    return {
      scopeType, scopeValue,
      title:            getScopeTitle(scopeType, scopeValue),
      ownedByMe:        rows.some(h => h.userId === userId),
      holders:          rows.map(h => ({
        userId: h.userId, name: h.user.username ?? h.user.name ?? "Unbekannt", avatarUrl: h.user.image, winCount: h.winCount,
      })),
      heldSince:        rows[0]?.heldSince.toISOString() ?? null,
      defenses:         rows[0]?.defenses ?? null,
      myWinCount:       myStatsMap.get(`${scopeType}:${scopeValue}`) ?? 0,
    };
  });

  return { wanderpokale, wanderpokalStatus };
}
