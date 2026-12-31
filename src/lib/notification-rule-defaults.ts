// Standard-Regeln der persönlichen Event-Meldungen (Check-in, Auslosung, Nachrücken, Ergebnis-Prüfung …).
//
// Vorher wurden diese Meldungen direkt verschickt — an den Regeln im Admin-Bereich vorbei: nicht
// abschaltbar, Texte fest, keine Discord-DM. Jetzt ist jede eine Regel wie "Dein Match ist bereit".
// Der Seed (scripts/seed-notification-rules.ts) legt sie beim Deploy an; bis dahin — und falls eine
// Zeile fehlt — nimmt notify-dispatch.ts diese Standardwerte. Im Admin GELÖSCHTE Regeln bleiben aus.

export interface RuleSeed {
  key: string;
  label: string;
  description: string;
  category: string;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  discordDmEnabled: boolean;
  discordChanEnabled: boolean;
  titleTemplate: string;
  bodyTemplate: string;
  urlTemplate?: string;
  reminderHoursBefore?: number;
  isEventNotification?: boolean;
  eventAudience?: "all" | "participants";
  /** Schlüssel des alten BotConfig-Eintrags, dessen "{key}_text" übernommen werden soll */
  legacyBotConfigKey?: string;
}

const personal = (r: Omit<RuleSeed, "category" | "discordChanEnabled"> & { discordChanEnabled?: boolean }): RuleSeed =>
  ({ category: "events", discordChanEnabled: false, urlTemplate: "/events", ...r });

export const EVENT_PERSONAL_RULES: RuleSeed[] = [
  personal({
    key: "checkin_open",
    label: "Check-in ist offen",
    description: "Wenn der Check-in öffnet (30 Minuten vor dem Start), an alle angemeldeten Spieler, die noch nicht bereit sind. Nur bei Events mit Check-in.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "✅ Check-in offen: {eventName}",
    bodyTemplate: "{eventName} startet gleich. Drück „Bin bereit“, sonst wirst du nicht ausgelost.",
  }),
  personal({
    key: "checkin_not_drawn",
    label: "Nicht ausgelost (nicht bereit)",
    description: "Nach der Auslosung an angemeldete Spieler, die beim Check-in nicht bereit waren und deshalb nicht im Turnier sind.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Nicht ausgelost: {eventName}",
    bodyTemplate: "Du warst bei der Auslosung nicht bereit und bist diesmal nicht im Turnier. Beim nächsten Mal rechtzeitig „Bin bereit“ drücken.",
  }),
  personal({
    key: "draw_result",
    label: "Turnier: Du bist ausgelost",
    description: "Nach der Auslosung an jeden ausgelosten Spieler — mit erstem Gegner, Gruppe bzw. Freilos ({line}). {drawLabel} ist „Ausgelost“ bzw. „Neu ausgelost“.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "🎲 {drawLabel}: {eventName}",
    bodyTemplate: "{line}",
  }),
  personal({
    key: "draw_posted",
    label: "Turnier: Auslosung im Discord-Kanal",
    description: "Kurzer Post im Discord-Kanal des Events bzw. der Reihe, sobald ausgelost ist (nur wenn das Event einen eigenen Kanal hat).",
    pushEnabled: false, inAppEnabled: false, discordDmEnabled: false, discordChanEnabled: true,
    titleTemplate: "🎲 {drawLabel}: {eventName}",
    bodyTemplate: "{what}: {players} Spieler sind dabei. Jeder hat eine Meldung mit seinem ersten Gegner bekommen.",
  }),
  personal({
    key: "player_replaced_in",
    label: "Turnier: Für einen Spieler nachgerückt",
    description: "Wenn ein Verwalter einen ausgefallenen Spieler ersetzt — an den Nachrücker, mit seinem Einstieg ({line}).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "Du bist nachgerückt: {eventName}",
    bodyTemplate: "{line}",
  }),
  personal({
    key: "player_replaced_out",
    label: "Turnier: Platz an Nachrücker vergeben",
    description: "Wenn ein Verwalter einen Spieler ersetzt — an den ersetzten Spieler.",
    pushEnabled: false, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Du wurdest ersetzt: {eventName}",
    bodyTemplate: "Der Veranstalter hat deinen Platz im Turnier an {replacement} gegeben.",
  }),
  personal({
    key: "results_review",
    label: "Verwalter: Ergebnisse prüfen",
    description: "An die Verwalter eines Events, wenn Spieler Ergebnisse melden. Gesammelt: solange die Meldung ungelesen ist, wird nur die Anzahl aktualisiert.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Ergebnisse prüfen: {eventName}",
    bodyTemplate: "{pendingText}",
  }),
  personal({
    key: "results_conflict",
    label: "Verwalter: Widerspruch bei Ergebnissen",
    description: "An die Verwalter, sobald zwei Spieler unterschiedliche Ergebnisse für dasselbe Match melden.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "⚠️ Widerspruch bei {eventName}",
    bodyTemplate: "Zwei Spieler haben unterschiedliche Ergebnisse gemeldet. Bitte anhand der Screenshots prüfen.",
  }),
  personal({
    key: "challenge_review_started",
    label: "Verwalter: Prüfzeit einer Challenge",
    description: "An die Verwalter, wenn die Meldefrist einer Challenge mit automatischem Abschluss vorbei ist. Ab jetzt läuft die Prüfzeit.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Jetzt prüfen: {eventName}",
    bodyTemplate: "{pendingText} Am {closesAt} Uhr wird automatisch abgeschlossen. Du musst nichts tun, wenn alles passt.",
  }),
  personal({
    key: "challenge_auto_held",
    label: "Verwalter: Automatischer Abschluss steht",
    description: "An die Verwalter, wenn eine Challenge nicht automatisch abgeschlossen werden konnte und jemand draufschauen muss.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "⚠️ Nicht automatisch abgeschlossen: {eventName}",
    bodyTemplate: "{reason}. Bitte schließ das Event selbst ab oder setz den automatischen Abschluss fort.",
  }),
  personal({
    key: "waitlist_promoted",
    label: "Warteliste: Nachgerückt",
    description: "Wenn ein Platz frei wird und der Erste der Warteliste automatisch angemeldet ist.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "🎉 Du bist nachgerückt: {eventName}",
    bodyTemplate: "Ein Platz ist frei geworden. Du bist jetzt angemeldet.",
  }),
  personal({
    key: "registration_requests_open",
    label: "Verwalter: Anmeldungen bestätigen",
    description: "An die Verwalter eines Events mit Bestätigung, wenn sich jemand anmelden möchte. Gesammelt: solange die Meldung ungelesen ist, wird nur die Anzahl aktualisiert.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Anmeldungen prüfen: {eventName}",
    bodyTemplate: "{pendingText}",
  }),
  personal({
    key: "registration_requests_reminder",
    label: "Verwalter: Erinnerung an offene Anmeldungen",
    description: "In den zwei Tagen vor Start, Anmeldeschluss oder Ende an die Verwalter, solange noch Anmeldungen auf Bestätigung warten.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "⏰ Noch offene Anmeldungen: {eventName}",
    bodyTemplate: "{pendingText}",
  }),
  personal({
    key: "registration_approved",
    label: "Anmeldung bestätigt",
    description: "Wenn ein Verwalter eine Anmeldung bestätigt und das Mitglied damit dabei ist.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "✅ Du bist dabei: {eventName}",
    bodyTemplate: "Deine Anmeldung ist bestätigt.",
  }),
  personal({
    key: "registration_approved_waitlist",
    label: "Anmeldung bestätigt, Event voll",
    description: "Wenn eine Anmeldung bestätigt wird, aber kein Platz mehr frei ist. Das Mitglied rückt automatisch nach.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Bestätigt, aber voll: {eventName}",
    bodyTemplate: "Deine Anmeldung ist bestätigt, gerade ist aber kein Platz frei. Du stehst auf der Warteliste und rückst automatisch nach.",
  }),
  personal({
    key: "registration_rejected",
    label: "Anmeldung abgelehnt",
    description: "Wenn ein Verwalter eine Anmeldung ablehnt — mit seinem Grund ({reason}).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "Anmeldung abgelehnt: {eventName}",
    bodyTemplate: "{reason}",
  }),
  personal({
    key: "registration_proof_needed",
    label: "Anmeldung: Bitte nachbessern",
    description: "Wenn ein Verwalter zu einer Anmeldung einen neuen Screenshot oder andere Angaben anfordert — mit seinem Hinweis ({reason}).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "Bitte Anmeldung ergänzen: {eventName}",
    bodyTemplate: "{reason}",
  }),
  personal({
    key: "registration_incomplete",
    label: "Anmeldung: Angaben fehlen noch",
    description: "Wenn für eine Anmeldung noch Screenshot, Name oder Rang fehlen: nach „Interessiert“ in Discord, nach der Spielwahl oder von der Warteliste. {line} sagt, was fehlt.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "Deine Anmeldung ist noch nicht fertig: {eventName}",
    bodyTemplate: "{line}",
  }),
  personal({
    key: "registration_reapply",
    label: "Reihe: Neu anmelden für den nächsten Termin",
    description: "Bei Reihen mit Bestätigung je Termin: an die Spieler der letzten Termine, sobald ein neuer Termin offen ist. Sie werden dort nicht automatisch übernommen.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Neu anmelden: {eventName}",
    bodyTemplate: "Die Anmeldung ist offen. Hier wird jeder Termin neu bestätigt, melde dich also noch einmal an.",
  }),
  personal({
    key: "registered_by_manager",
    label: "Vom Veranstalter eingetragen",
    description: "Wenn ein Verwalter ein Mitglied als Spieler oder Zuschauer einträgt.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Du wurdest eingetragen: {eventName}",
    bodyTemplate: "Du bist {roleText} dabei.",
  }),
  personal({
    key: "event_cancelled",
    label: "Event abgesagt",
    description: "Wenn ein Event vor dem Start gelöscht wird — an alle Angemeldeten (außer dem, der absagt).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "❌ Abgesagt: {eventName}",
    bodyTemplate: "{eventName} am {date} findet nicht statt.",
  }),
  personal({
    key: "game_vote_reminder",
    label: "Spielwahl: endet bald",
    description: "Wenige Stunden vor dem Ende der Spielwahl an Stammspieler (bzw. das Team), die noch nicht abgestimmt haben.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "🗳️ Noch {hours} Std.: Welches Spiel bei {eventName}?",
    bodyTemplate: "Du hast noch nicht abgestimmt. Zur Wahl: {games}.",
  }),
  personal({
    key: "game_vote_candidate_removed",
    label: "Spielwahl: Kandidat entfernt",
    description: "Wenn ein Verwalter einen Kandidaten entfernt — an alle, die dafür gestimmt hatten (ihre Stimme dafür fällt weg).",
    pushEnabled: false, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Spielwahl {eventName}: {game} entfernt",
    bodyTemplate: "{game} steht nicht mehr zur Wahl, deine Stimme dafür ist weggefallen. Schau dir die übrigen Spiele an.",
  }),
  personal({
    key: "game_vote_attention",
    label: "Verwalter: Spielwahl prüfen",
    description: "An die Verwalter, wenn die Spielwahl kein Spiel ergeben hat oder niemand abgestimmt hat ({reason}).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "⚠️ Spielwahl {eventName}: bitte prüfen",
    bodyTemplate: "{reason}",
  }),
  personal({
    key: "poll_winner",
    label: "Umfrage: Du hast gewonnen",
    description: "Nach der Auswertung einer Umfrage nach dem Event (z.B. MVP) an den bzw. die Gewinner.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: true,
    titleTemplate: "🏆 {label} bei {eventName}: Das bist du!",
    bodyTemplate: "Die Community hat abgestimmt. {reward}",
  }),
  personal({
    key: "poll_result",
    label: "Umfrage: Ergebnis",
    description: "Nach der Auswertung einer Umfrage nach dem Event an alle, die abgestimmt haben.",
    pushEnabled: false, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Ergebnis {label} bei {eventName}",
    bodyTemplate: "{winners}",
  }),
  personal({
    key: "prediction_settled",
    label: "Tipp: ausgewertet",
    description: "Wenn der Sieger-Tipp eines Events ausgewertet ist: richtig (mit Auszahlung), falsch oder Einsatz zurück (kein Sieger, ungültiger Tipp, Event abgesagt).",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "🎯 Tipp bei {eventName}: {headline}",
    bodyTemplate: "{detail}",
  }),
  personal({
    key: "prediction_player_left",
    label: "Tipp: getippter Spieler spielt nicht mehr mit",
    description: "Wenn sich vor dem Start der Spieler abmeldet, auf den man getippt hat.",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "🎯 Dein Tipp bei {eventName}: {player} spielt nicht mehr mit",
    bodyTemplate: "Ändere deinen Tipp bis zum Start. Sonst bekommst du deinen Einsatz beim Abschluss zurück.",
  }),
  personal({
    key: "unregister_short_notice",
    label: "Verwalter: Kurzfristige Abmeldung",
    description: "An die Verwalter, wenn sich ein Spieler weniger als 24 Stunden vor dem Start (oder nach dem Einchecken) abmeldet.",
    pushEnabled: false, inAppEnabled: true, discordDmEnabled: false,
    titleTemplate: "Kurzfristige Abmeldung: {eventName}",
    bodyTemplate: "{player} hat sich abgemeldet.",
  }),
];

/** OMA Rewind (lib/news): Monatsausgabe erschienen — Cron /api/cron/monthly-news am 1. um 18 Uhr. */
export const NEWS_RULES: RuleSeed[] = [
  {
    key: "news_monthly_ready",
    label: "OMA Rewind erschienen",
    description: "Am 1. jedes Monats um 18 Uhr (Cron /api/cron/monthly-news): Die neue Ausgabe von OMA Rewind ist da. Geht an alle Mitglieder und in den Discord-Kanal. Platzhalter: {month}, {number}, {events}, {highlight}.",
    category: "system",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: true,
    titleTemplate: "⏪ OMA Rewind #{number}: Das war der {month}",
    bodyTemplate: "{highlight} Schau dir die Story an – fürs Ansehen bis zum Ende gibt's 10 Münzen.",
    urlTemplate: "/rewind",
  },
];

/** Quests und Monatsziel (lib/quests.ts, lib/month-goal-service.ts) — Cron /api/cron/quests, täglich morgens. */
export const SERVER_RULES: RuleSeed[] = [
  {
    key: "server_application_new",
    label: "Neue Gameserver-Bewerbung",
    description: "Wenn sich jemand für einen Gameserver bewirbt und auf eine Entscheidung wartet. Geht an alle Serverwarte, gibt es keine, an die Admins.",
    category: "system",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: false,
    titleTemplate: "🖥️ Neue Bewerbung: {serverName}",
    bodyTemplate: "{userName} möchte auf „{serverName}“ mitspielen.",
    urlTemplate: "/servers",
  },
];

export const QUEST_RULES: RuleSeed[] = [
  {
    key: "quest_week_new",
    label: "Neue Wochenquests",
    description: "Montagmorgens an alle Mitglieder: Die Quests der neuen Woche sind da. Platzhalter: {questTitles}, {needed}, {bonus}.",
    category: "quests",
    pushEnabled: false, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: true,
    titleTemplate: "🎯 Neue Quests für diese Woche",
    bodyTemplate: "{questTitles}\n\n{needed} geschafft? Dann gibt es {bonus} Münzen extra.",
    urlTemplate: "/quests",
  },
  {
    key: "quest_week_bonus",
    label: "Quest-Wochenbonus",
    description: "An ein Mitglied, sobald es genug Wochenquests für den Bonus geschafft hat. Platzhalter: {bonus}.",
    category: "quests",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: false,
    titleTemplate: "⭐ Wochenbonus geholt",
    bodyTemplate: "Du hast genug Quests für diese Woche geschafft und bekommst {bonus} Münzen extra.",
    urlTemplate: "/quests",
  },
  {
    key: "month_goal_new",
    label: "Neues Monatsziel",
    description: "Am Monatsanfang an alle Mitglieder: das gemeinsame Ziel des Monats. Platzhalter: {month}, {goal}, {pitch}.",
    category: "quests",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: true,
    titleTemplate: "🤝 Monatsziel im {month}: {goal}",
    bodyTemplate: "{pitch} Wer mitmacht, bekommt bei 50, 75 und 100 % Münzen.",
    urlTemplate: "/quests#monatsziel",
  },
  {
    key: "month_goal_step",
    label: "Monatsziel: Stufe erreicht",
    description: "An alle, die zum Monatsziel beigetragen haben, wenn 50, 75 oder 100 % erreicht sind. Platzhalter: {goal}, {percent}, {total}, {target}, {unit}, {next}.",
    category: "quests",
    pushEnabled: true, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: true,
    titleTemplate: "🤝 Monatsziel zu {percent} % geschafft",
    bodyTemplate: "{goal}: {total} von {target} {unit}. Alle, die mitgemacht haben, bekommen Münzen. {next}",
    urlTemplate: "/quests#monatsziel",
  },
];

/** Standardwert einer Regel (persönliche Event-Meldungen und Community-News oben). */
export function defaultRule(key: string): RuleSeed | null {
  return EVENT_PERSONAL_RULES.find(r => r.key === key) ?? NEWS_RULES.find(r => r.key === key) ?? QUEST_RULES.find(r => r.key === key) ?? SERVER_RULES.find(r => r.key === key) ?? null;
}
