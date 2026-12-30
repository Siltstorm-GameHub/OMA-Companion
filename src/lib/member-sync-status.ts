// Letzter Mitglieder-Abgleich mit Discord (lib/member-sync.ts): Ergebnis, Texte und Sicherung. Ohne Datenbank, auch im Client nutzbar.
export const MEMBER_SYNC_KEY = "member_sync_last";

export type MemberSyncSource = "auto" | "manual";
export interface MemberSyncCounts {
  total: number; created: number; updated: number; merged: number; fixed: number; markedLeft: number; markedReturned: number;
}
export type MemberSyncRun = { at: string; source: MemberSyncSource } & ({ ok: true; counts: MemberSyncCounts } | { ok: false; error: string });

export function parseMemberSyncRun(value: string | null | undefined): MemberSyncRun | null {
  if (!value) return null;
  try {
    const run = JSON.parse(value) as MemberSyncRun;
    if (typeof run?.at !== "string") return null;
    return run.ok ? (run.counts ? run : null) : (typeof run.error === "string" ? run : null);
  } catch {
    return null;
  }
}

export function memberSyncSummary(c: MemberSyncCounts): string {
  return [
    `${c.total} Mitglieder`,
    `${c.created} neu`,
    c.merged > 0 ? `${c.merged} zusammengeführt` : null,
    c.fixed > 0 ? `${c.fixed} repariert` : null,
    c.markedLeft > 0 ? `${c.markedLeft} als ausgetreten markiert` : null,
    c.markedReturned > 0 ? `${c.markedReturned} zurückgekehrt` : null,
  ].filter(Boolean).join(" · ");
}

/** Mehr als 10 und mehr als ein Fünftel auf einmal weg: eher eine Störung bei Discord als echte Austritte. */
export function suspiciousLeave(present: number, missing: number): boolean {
  return missing > 10 && missing > present * 0.2;
}
