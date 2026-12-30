/*
 * Zusatzrechte: einzelne Aufgaben, die ein Admin zusätzlich zur Rolle vergibt (User.extraRights).
 * Frei kombinierbar, auch mit der Mod-Rolle. Admins haben sie immer, Mods nur, wenn sie eingeschaltet sind. Rein und client-sicher.
 */
export type ExtraRight = "treasurer" | "servers";

export const EXTRA_RIGHTS: { key: ExtraRight; label: string; rights: string }[] = [
  { key: "treasurer", label: "Kassenwart", rights: "Verwaltet den Spendenpool: Spenden, Ausgaben, laufende Kosten und Ziele. Sieht, wer wie viel gegeben hat." },
  { key: "servers", label: "Serverwart", rights: "Verwaltet die Gameserver samt Zugangsdaten und entscheidet über Bewerbungen. Bekommt bei jeder neuen Bewerbung Bescheid." },
];

/** Prüft eine Eingabe: nur bekannte Rechte, jedes einmal. null = ungültig. */
export function parseExtraRights(input: unknown): ExtraRight[] | null {
  if (!Array.isArray(input)) return null;
  const known = EXTRA_RIGHTS.map((r) => r.key as string);
  if (!input.every((r) => typeof r === "string" && known.includes(r))) return null;
  return [...new Set(input)] as ExtraRight[];
}

export function hasRight(user: { role: string; extraRights: string[] }, right: ExtraRight): boolean {
  return user.role === "admin" || user.extraRights.includes(right);
}
