// ============================================
// Anmeldung mit Bestätigung und Nachweis — Einstellung ("Gate") je Event oder Reihe
// ============================================
// Reine Funktionen ohne DB, auch im Browser genutzt. Die Anfragen selbst: lib/registration-requests.ts.
//
//   - Nur bei Turnieren (competitive) und Specials mit Siegern. Nicht bei Spieleabend, Training, OMA Blocks
//     und Team-Events — dort gilt eine gespeicherte Einstellung einfach nicht.
//   - Nachweis setzt immer eine Bestätigung voraus.
//   - Termine einer Reihe erben live: registrationGateJson null = wie die Reihe, { approval: false } =
//     ausdrücklich ohne Bestätigung.
//   - scope: "season" = einmal bestätigt gilt für alle Termine der Saison, "term" = je Termin neu.

import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import { ruleCategory } from "@/lib/event-rules-guard";

export type GateScope = "season" | "term";
export type RegistrationGate = {
  approval: boolean;
  proof: boolean;
  /** Was auf dem Screenshot zu sehen sein soll */
  proofText: string;
  askName: boolean;
  askRank: boolean;
  scope: GateScope;
};

export const MAX_PROOF_TEXT = 500;
export const MAX_GATE_FIELD = 80;
export const MAX_GATE_SCREENSHOTS = 3;
export const EMPTY_GATE: RegistrationGate = { approval: false, proof: false, proofText: "", askName: false, askRank: false, scope: "season" };

/** Eingabe (Objekt oder JSON) → geprüfte Einstellung. null = keine eigene Einstellung. */
export function parseGate(input: unknown): RegistrationGate | null {
  let raw = input;
  if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch { return null; } }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const proof = r.proof === true;
  const approval = r.approval === true || proof;
  if (!approval) return { ...EMPTY_GATE };
  return {
    approval, proof,
    proofText: typeof r.proofText === "string" ? r.proofText.trim().slice(0, MAX_PROOF_TEXT) : "",
    askName: r.askName === true,
    askRank: r.askRank === true,
    scope: r.scope === "term" ? "term" : "season",
  };
}

/** Zum Speichern. Einzel-Event/Reihe ohne Bestätigung → null; Termin einer Reihe behält das ausdrückliche "aus". */
export function gateToJson(input: unknown, opts: { keepOff: boolean }): string | null {
  const g = parseGate(input);
  if (!g) return null;
  if (!g.approval) return opts.keepOff ? JSON.stringify({ approval: false }) : null;
  return JSON.stringify(g);
}

export type GateEvent = {
  category: string | null;
  type: string | null;
  game: string | null;
  teamMode?: boolean | null;
  squadId?: string | null;
  registrationGateJson?: string | null;
  series?: { category?: string | null; squadId?: string | null; registrationGateJson?: string | null } | null;
};

/** Gibt es die Einstellung bei diesem Event überhaupt? (Turnier oder Special mit Siegern) */
export function gateAvailable(e: Omit<GateEvent, "registrationGateJson">): boolean {
  if (e.type !== "tournament" || e.teamMode || e.game === BLOCKS_GAME) return false;
  const teamBound = !!(e.squadId ?? e.series?.squadId);
  const cat = ruleCategory(e.series?.category ?? e.category, teamBound);
  return cat === "competitive" || cat === "special";
}

/** Was für das Event gilt: eigene Einstellung, sonst die der Reihe. null = normale Anmeldung. */
export function effectiveGate(e: GateEvent): RegistrationGate | null {
  if (!e.registrationGateJson && !e.series?.registrationGateJson) return null;
  if (!gateAvailable(e)) return null;
  const gate = parseGate(e.registrationGateJson) ?? parseGate(e.series?.registrationGateJson);
  return gate?.approval ? gate : null;
}

export type RequestData = { screenshotUrls: string[]; ingameName: string | null; rank: string | null };
export type MissingPart = "proof" | "name" | "rank";

/** Was an einer Anfrage noch fehlt, bevor sie geprüft werden kann. */
export function missingParts(gate: RegistrationGate, data: RequestData): MissingPart[] {
  const out: MissingPart[] = [];
  if (gate.proof && data.screenshotUrls.length === 0) out.push("proof");
  if (gate.askName && !data.ingameName) out.push("name");
  if (gate.askRank && !data.rank) out.push("rank");
  return out;
}

const PART_LABEL: Record<MissingPart, string> = { proof: "ein Screenshot", name: "dein Name im Spiel", rank: "dein Rang" };

/** "ein Screenshot und dein Rang" */
export function missingLabel(parts: MissingPart[]): string {
  const l = parts.map(p => PART_LABEL[p]);
  return l.length <= 1 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} und ${l[l.length - 1]}`;
}

/** Kurzfassung für Zusammenfassungen: "Bestätigung + Screenshot, einmal pro Saison" */
export function gateSummary(gate: RegistrationGate | null, inSeries: boolean): string {
  if (!gate?.approval) return "Keine Bestätigung nötig";
  const extra = [gate.proof && "Screenshot", gate.askName && "Name im Spiel", gate.askRank && "Rang"].filter(Boolean).join(", ");
  return `Bestätigung nötig${extra ? ` (mit ${extra})` : ""}${inSeries ? (gate.scope === "season" ? ", einmal pro Saison" : ", bei jedem Termin neu") : ""}`;
}

/** Bilder einer Anfrage: Pfad-Präfix im Blob-Store (Upload-Kind "registration-proof") */
export const REGISTRATION_PROOF_PREFIX = "registration-proof/";
export function isRegistrationProofUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && u.pathname.startsWith(`/${REGISTRATION_PROOF_PREFIX}`);
  } catch { return false; }
}

const DAY = 24 * 60 * 60 * 1000;
export const REGISTRATION_PROOF_DAYS = 7;
/** Screenshots werden REGISTRATION_PROOF_DAYS Tage nach dem Event gelöscht, bei Absage sofort. */
export function isRegistrationProofExpired(event: { status: string; startAt: Date; endAt: Date | null }, now = Date.now()): boolean {
  if (event.status === "cancelled") return true;
  return now - (event.endAt ?? event.startAt).getTime() > REGISTRATION_PROOF_DAYS * DAY;
}
