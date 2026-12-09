/**
 * Event verschoben (Start und/oder Ende geändert): alles, was an der ALTEN Zeit hing, nachziehen.
 *
 * Ohne das blieb der alte Termin an mehreren Stellen "scharf":
 *  - Discord-Scheduled-Event + Ankündigungs-Post zeigten weiter die alte Zeit (Discord benachrichtigt
 *    Interessierte selbst zum dort hinterlegten Start, also zur alten Zeit)
 *  - reminderSentAt / endingSoonSentAt: war die Erinnerung für den alten Termin schon raus, kam für den
 *    neuen keine mehr
 *  - Anmeldeschluss blieb auf dem alten Datum stehen (zu früh bzw. nach dem neuen Start)
 *  - Spielwahl (lib/game-vote): Fenster wurde einmalig aus dem alten Start berechnet
 */

export type RescheduleBefore = {
  startAt: Date;
  endAt: Date | null;
  registrationClosesAt: Date | null;
};

export type RescheduleAfter = {
  startAt: Date;
  endAt: Date | null;
};

const same = (a: Date | null | undefined, b: Date | null | undefined) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

/**
 * Zusätzliche Felder fürs Event-Update. `requestedRegistrationClosesAt`: was die Anfrage als Anmeldeschluss
 * mitschickt (undefined = nicht mitgeschickt). Hat der Verwalter ihn nicht selbst geändert (gleich dem
 * gespeicherten Wert oder gar nicht mitgeschickt), wandert er um denselben Abstand mit wie der Start.
 */
export function rescheduleFields(
  before: RescheduleBefore,
  after: RescheduleAfter,
  requestedRegistrationClosesAt: Date | null | undefined,
  now: Date = new Date(),
): { reminderSentAt?: null; endingSoonSentAt?: null; registrationClosesAt?: Date } {
  const out: { reminderSentAt?: null; endingSoonSentAt?: null; registrationClosesAt?: Date } = {};
  const startMoved = !same(before.startAt, after.startAt);
  const endMoved = !same(before.endAt, after.endAt);

  if (startMoved && after.startAt > now) out.reminderSentAt = null;
  if (endMoved && after.endAt && after.endAt > now) out.endingSoonSentAt = null;

  const regUntouched = requestedRegistrationClosesAt === undefined || same(requestedRegistrationClosesAt, before.registrationClosesAt);
  if (startMoved && before.registrationClosesAt && regUntouched) {
    const delta = after.startAt.getTime() - before.startAt.getTime();
    out.registrationClosesAt = new Date(before.registrationClosesAt.getTime() + delta);
  }
  return out;
}

export function scheduleChanged(before: RescheduleBefore, after: RescheduleAfter): boolean {
  return !same(before.startAt, after.startAt) || !same(before.endAt, after.endAt);
}
