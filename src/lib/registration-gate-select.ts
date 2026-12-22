/** Prisma-Auswahl für effectiveGate (lib/registration-gate.ts) — alles, was entscheidet, ob eine Bestätigung nötig ist. */
export const GATE_SELECT = {
  category: true, type: true, game: true, teamMode: true, squadId: true, registrationGateJson: true,
  series: { select: { category: true, squadId: true, registrationGateJson: true } },
} as const;
