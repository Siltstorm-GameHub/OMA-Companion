// TOURNAMENT, DUEL_PLAYED, JOB_CLAIM und BATTLE_CARD_DUEL sind aus dem aktiven Rotationspool entfernt
// (Turniere laufen inzwischen vollständig über Events → EVENT_ATTEND; das 1v1-Münzenduell, die
// Idle-Jobs und OMA Gems — BATTLE_CARD_DUEL zählte zuletzt OMA-Gems-Runden — wurden komplett abgeschafft),
// bleiben aber im Union-Typ für die History-Anzeige alter Quests.
//
// Bewusst ausgelagert aus `quests.ts`: diese Datei hat KEINE Imports (kein prisma,
// notify-dispatch, discord-rest, web-push), damit sie gefahrlos auch von Client-Components
// importiert werden kann (z.B. `ProfileQuestsAndTournaments.tsx`), ohne Node-only-Module wie
// `net`/`tls` (via https-proxy-agent) ins Browser-Bundle zu ziehen.
export type QuestType =
  | "VOICE_MINUTES" | "MESSAGES" | "EVENT_ATTEND" | "TOURNAMENT"
  | "POLL_VOTE" | "DAILY_SPIN" | "DUEL_PLAYED" | "PREDICTION_MADE"
  | "JOB_CLAIM" | "BATTLE_CARD_DUEL" | "COMMUNITY_JOB_VOTE" | "GAME_SWIPE"
  | "VOICE_DAYS" | "MESSAGE_DAYS" | "SWIPE_DAYS" | "DAILY_POLL_VOTE" | "CLIP_VOTE" | "NEWS_WATCHED"
  | "BOARD_COMMENT" | "PROPOSAL_SUPPORT" | "BLOCKS_LINES" | "BLOCKS_DUEL"
  | "EVENT_SERIES" | "EVENT_NEW_GAME" | "EVENT_TEAM";

/**
 * Was man für eine Quest tun kann: Los-Button + "So zählt's" — EINE Quelle für die Quests-Seite
 * (statt einer separaten, schnell veraltenden Infobox). href "discord" = Discord-Server öffnen
 * (löst die Seite mit DISCORD_GUILD_ID auf). Abgeschaffte Typen haben keine Aktion.
 */
export const QUEST_ACTIONS: Partial<Record<QuestType, { label: string; href: string; counts: string }>> = {
  VOICE_MINUTES:      { label: "Discord",   href: "discord",            counts: "Deine Minuten im Sprachkanal zählen laufend, etwa alle 5 Minuten." },
  MESSAGES:           { label: "Discord",   href: "discord",            counts: "Jede Nachricht in den Textkanälen des Servers zählt." },
  EVENT_ATTEND:       { label: "Anmelden",  href: "/events",            counts: "Zählt, wenn ein Event, bei dem du dabei warst, abgeschlossen ist." },
  POLL_VOTE:          { label: "Abstimmen", href: "/events",            counts: "Zählt bei deiner ersten Stimme in einer Event-Abstimmung." },
  DAILY_SPIN:         { label: "Drehen",    href: "/shop#gluecksrad",   counts: "Zählt bei jedem täglichen Dreh am Glücksrad im Shop." },
  PREDICTION_MADE:    { label: "Tippen",    href: "/events",            counts: "Zählt bei deiner ersten Sieger-Vorhersage zu einem Event." },
  GAME_SWIPE:         { label: "Swipen",    href: "/spiele",            counts: "Zählt bei deiner ersten Entscheidung zu einem Spiel in OMA GameSwipe." },
  COMMUNITY_JOB_VOTE: { label: "Bewerten",  href: "/community-board",   counts: "Zählt, wenn du Beiträge aus den Community-Jobs bewertest." },
  VOICE_DAYS:         { label: "Discord",   href: "discord",            counts: "Ein Tag zählt ab 15 Minuten im Sprachkanal." },
  MESSAGE_DAYS:       { label: "Discord",   href: "discord",            counts: "Jeder Tag zählt einmal, egal wie viel du schreibst." },
  SWIPE_DAYS:         { label: "Swipen",    href: "/spiele",            counts: "Ein Tag zählt, sobald du dich bei einem neuen Spiel entscheidest." },
  DAILY_POLL_VOTE:    { label: "Abstimmen", href: "/dashboard",         counts: "Zählt bei jeder Tagesumfrage, höchstens einmal am Tag." },
  CLIP_VOTE:          { label: "Abstimmen", href: "/clip-des-monats",   counts: "Zählt bei deiner Stimme zum Clip des Monats." },
  NEWS_WATCHED:       { label: "Ansehen",   href: "/rewind",            counts: "Zählt, wenn du die aktuelle Ausgabe bis zum Ende ansiehst." },
  BOARD_COMMENT:      { label: "Schreiben", href: "/community-board",   counts: "Zählt einmal pro Beitrag und Tag." },
  PROPOSAL_SUPPORT:   { label: "Ansehen",   href: "/community-board",   counts: "Zählt bei einer Idee oder einem Eventvorschlag von jemand anderem." },
  BLOCKS_LINES:       { label: "Spielen",   href: "/games/blocks",           counts: "Alle Reihen aus deinen gewerteten Solo-Runden zählen zusammen." },
  BLOCKS_DUEL:        { label: "Spielen",   href: "/games/blocks",           counts: "Zählt bei jeder beendeten Runde gegen andere Mitglieder." },
  EVENT_SERIES:       { label: "Anmelden",  href: "/events",            counts: "Zählt, wenn der Termin abgeschlossen ist und du dabei warst." },
  EVENT_NEW_GAME:     { label: "Anmelden",  href: "/events",            counts: "Zählt beim ersten Event in einem Spiel, in dem du hier noch nie dabei warst." },
  EVENT_TEAM:         { label: "Anmelden",  href: "/events",            counts: "Zählt, wenn du bei einem Event mit deinem Team angetreten bist." },
};

/** Mengen-Quests, bei denen eine Tagesrate ("~15 Min pro Tag") hilft */
export const QUEST_PACED: Partial<Record<QuestType, { unit: string }>> = {
  VOICE_MINUTES: { unit: "Min" },
  MESSAGES: { unit: "Nachrichten" },
};

export const QUEST_TYPE_META: Record<
  QuestType,
  { label: string; unit: string; icon: string; color: string; bar: string; bg: string }
> = {
  VOICE_MINUTES: {
    label: "Sprachkanal", unit: "Minuten",     icon: "🎙️",
    color: "text-violet-300", bar: "from-violet-600 to-violet-400", bg: "from-violet-500/10",
  },
  MESSAGES: {
    label: "Nachrichten", unit: "Nachrichten", icon: "💬",
    color: "text-blue-300",   bar: "from-blue-600 to-blue-400",     bg: "from-blue-500/10",
  },
  EVENT_ATTEND: {
    label: "Events",      unit: "Events",      icon: "📅",
    color: "text-emerald-300", bar: "from-emerald-600 to-emerald-400", bg: "from-emerald-500/10",
  },
  TOURNAMENT: {
    label: "Turniere",    unit: "Turniere",    icon: "⚔️",
    color: "text-amber-300",  bar: "from-amber-600 to-amber-400",   bg: "from-amber-500/10",
  },
  POLL_VOTE: {
    label: "Umfragen",    unit: "Abstimmungen", icon: "🗳️",
    color: "text-pink-300",   bar: "from-pink-600 to-pink-400",     bg: "from-pink-500/10",
  },
  DAILY_SPIN: {
    label: "Glücksrad",   unit: "Spins",       icon: "🎰",
    color: "text-yellow-300", bar: "from-yellow-600 to-yellow-400", bg: "from-yellow-500/10",
  },
  DUEL_PLAYED: {
    label: "Münzen-Duell (alt)", unit: "Duelle", icon: "⚔️",
    color: "text-rose-300",   bar: "from-rose-600 to-rose-400",     bg: "from-rose-500/10",
  },
  PREDICTION_MADE: {
    label: "Vorhersagen", unit: "Tipps",       icon: "🎯",
    color: "text-cyan-300",   bar: "from-cyan-600 to-cyan-400",     bg: "from-cyan-500/10",
  },
  JOB_CLAIM: {
    label: "Idle-Job",    unit: "Abholungen",  icon: "💼",
    color: "text-violet-300", bar: "from-violet-600 to-violet-400", bg: "from-violet-500/10",
  },
  BATTLE_CARD_DUEL: {
    label: "OMA Gems",     unit: "Runden",     icon: "💎",
    color: "text-red-300",    bar: "from-red-600 to-red-400",       bg: "from-red-500/10",
  },
  GAME_SWIPE: {
    label: "OMA GameSwipe",unit: "Spiele",      icon: "🃏",
    color: "text-emerald-300", bar: "from-emerald-600 to-emerald-400", bg: "from-emerald-500/10",
  },
  COMMUNITY_JOB_VOTE: {
    label: "Community-Bewertungen", unit: "Bewertungen", icon: "👍",
    color: "text-primary-fg",   bar: "from-primary to-primary",     bg: "from-primary/10",
  },
  VOICE_DAYS: {
    label: "Sprachkanal", unit: "Tage", icon: "🎙️",
    color: "text-violet-300", bar: "from-violet-600 to-violet-400", bg: "from-violet-500/10",
  },
  MESSAGE_DAYS: {
    label: "Nachrichten", unit: "Tage", icon: "💬",
    color: "text-blue-300", bar: "from-blue-600 to-blue-400", bg: "from-blue-500/10",
  },
  SWIPE_DAYS: {
    label: "OMA GameSwipe", unit: "Tage", icon: "🃏",
    color: "text-emerald-300", bar: "from-emerald-600 to-emerald-400", bg: "from-emerald-500/10",
  },
  DAILY_POLL_VOTE: {
    label: "Tagesumfragen", unit: "Abstimmungen", icon: "🗳️",
    color: "text-pink-300", bar: "from-pink-600 to-pink-400", bg: "from-pink-500/10",
  },
  CLIP_VOTE: {
    label: "Clip des Monats", unit: "Stimmen", icon: "🎬",
    color: "text-violet-300", bar: "from-violet-600 to-violet-400", bg: "from-violet-500/10",
  },
  NEWS_WATCHED: {
    label: "OMA Rewind", unit: "Ausgaben", icon: "⏪",
    color: "text-cyan-300", bar: "from-cyan-600 to-cyan-400", bg: "from-cyan-500/10",
  },
  BOARD_COMMENT: {
    label: "Community-Board", unit: "Kommentare", icon: "💬",
    color: "text-blue-300", bar: "from-blue-600 to-blue-400", bg: "from-blue-500/10",
  },
  PROPOSAL_SUPPORT: {
    label: "Ideen", unit: "Unterstützungen", icon: "💡",
    color: "text-amber-300", bar: "from-amber-600 to-amber-400", bg: "from-amber-500/10",
  },
  BLOCKS_LINES: {
    label: "OMA Blocks", unit: "Reihen", icon: "🧩",
    color: "text-cyan-300", bar: "from-cyan-600 to-cyan-400", bg: "from-cyan-500/10",
  },
  BLOCKS_DUEL: {
    label: "OMA Blocks", unit: "Runden", icon: "🧩",
    color: "text-rose-300", bar: "from-rose-600 to-rose-400", bg: "from-rose-500/10",
  },
  EVENT_SERIES: {
    label: "Eventreihen", unit: "Termine", icon: "🔁",
    color: "text-emerald-300", bar: "from-emerald-600 to-emerald-400", bg: "from-emerald-500/10",
  },
  EVENT_NEW_GAME: {
    label: "Neues Spiel", unit: "Events", icon: "🌟",
    color: "text-amber-300", bar: "from-amber-600 to-amber-400", bg: "from-amber-500/10",
  },
  EVENT_TEAM: {
    label: "Team-Events", unit: "Events", icon: "🤝",
    color: "text-emerald-300", bar: "from-emerald-600 to-emerald-400", bg: "from-emerald-500/10",
  },
};
