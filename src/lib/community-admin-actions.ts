/** Aktionen im Protokoll des Community-Boards (client-sicher, kein Prisma). */

export const ADMIN_ACTIONS: Record<string, string> = {
  // Aus der Zeit vor den offenen Jobs — bleiben für ältere Protokolleinträge lesbar.
  application_approve: "Bewerbung genehmigt",
  application_reject: "Bewerbung abgelehnt",
  member_revoke: "Job entzogen",
  member_reassign: "Job übergeben",
  member_warn: "Verwarnung ausgesprochen",
  member_contract: "Vertrag angepasst",
  member_badge: "Abzeichen-Stufe gesetzt",
  reputation_set: "Ansehen gesetzt",
  // Gehalt, Ansehen und Einsprüche gibt es seit 2026-12 nicht mehr — nur noch für ältere Einträge.
  daily_limit_change: "Tageslimit geändert",
  dispute_upheld: "Anfechtung: Bewertung bestätigt",
  dispute_overturned: "Anfechtung: Bewertung gestrichen",
  content_hide: "Beitrag ausgeblendet",
  content_unhide: "Beitrag wieder eingeblendet",
  content_delete: "Inhalt gelöscht",
  marketing_confirm: "Marketing-Post als gepostet bestätigt",
  marketing_unconfirm: "Bestätigung zurückgenommen",
  idea_status: "Ideen-Status geändert",
  idea_event_draft: "Event-Entwurf aus Idee angelegt",
  slots_change: "Plätze geändert",
  tiers_change: "Gehaltsstufen geändert",
  bonus_change: "Aktivitäts-Bonus geändert",
  channel_change: "Ankündigungskanal geändert",
  testmode_change: "Testmodus geändert",
  texts_change: "Job-Texte geändert",
  payout_run: "Auszahlung manuell ausgeführt",
};

export function adminActionLabel(action: string): string {
  return ADMIN_ACTIONS[action] ?? action;
}
