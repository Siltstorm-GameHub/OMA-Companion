/**
 * Belohnung fürs Abstimmen bei Event-Umfragen.
 *
 * Gespeichert wird sie (historisch) je Umfrage in pollsConfigJson / EventPoll, ausgezahlt aber nur
 * einmal pro Event: wer bei mindestens einer Umfrage abstimmt, bekommt den höchsten Betrag unter den
 * Umfragen, bei denen er abgestimmt hat (siehe api/admin/events/[id]/complete). Die Editoren zeigen
 * deshalb nur EIN Feld für alle Umfragen und schreiben den Wert in jede Umfrage — so gibt es keinen
 * Unterschied mehr, bei welcher Umfrage man abstimmt.
 */

export type VoteRewardFields = { participationCoins: number; participationSeriesPoints: number };

/** Event-weite Belohnung fürs Abstimmen (höchster Wert unter den Umfragen — genau das, was ausgezahlt wird). */
export function eventVoteReward(polls: readonly Partial<VoteRewardFields>[]): VoteRewardFields {
  let participationCoins = 0;
  let participationSeriesPoints = 0;
  for (const p of polls) {
    participationCoins = Math.max(participationCoins, Number(p.participationCoins) || 0);
    participationSeriesPoints = Math.max(participationSeriesPoints, Number(p.participationSeriesPoints) || 0);
  }
  return { participationCoins, participationSeriesPoints };
}

/** Setzt die Belohnung fürs Abstimmen in allen Umfragen auf denselben Wert. */
export function withVoteReward<T extends VoteRewardFields>(polls: T[], patch: Partial<VoteRewardFields>): T[] {
  return polls.map(p => ({ ...p, ...patch }));
}

/** Hinweistext für User und Verwalter. */
export const VOTE_REWARD_ONCE_HINT = "Einmal pro Event, egal bei wie vielen Umfragen du abstimmst.";
