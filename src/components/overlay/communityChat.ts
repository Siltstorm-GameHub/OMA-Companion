/**
 * Community-Chats im Overlay-Chat (OBS-Chat-Quelle und Kamera-Szene „Kamera + Chat“): zusätzlich zum
 * eigenen (bzw. gemeinsamen) Chat die Chats anderer Mitglieder, die gerade live sind — alle oder nur
 * ausgewählte. Wie der Multichat der App und von OMA Hub Studio; gelesen wird anonym über Twitch-IRC.
 * Reine Regeln ohne Datenbank, damit sie testbar bleiben.
 */

export type CommunityChatMode = "off" | "live" | "picked";
export const COMMUNITY_CHAT_MODES: CommunityChatMode[] = ["off", "live", "picked"];

export type CommunityChatConfig = {
  mode: CommunityChatMode;
  /** Ausgewählte Mitglieder (User-IDs) für "picked" — erscheinen nur, solange sie live sind. */
  picked: string[];
};

export const DEFAULT_COMMUNITY_CHAT: CommunityChatConfig = { mode: "off", picked: [] };
/** Höchstens so viele Community-Chats zusätzlich — sonst rauscht die Spalte nur noch durch. */
export const COMMUNITY_CHAT_MAX = 6;
export const COMMUNITY_CHAT_MAX_PICKED = 30;

export type ChatChannelRef = { login: string; name: string };

export function sanitizeCommunityChat(raw: unknown, base: CommunityChatConfig = DEFAULT_COMMUNITY_CHAT): CommunityChatConfig {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const mode = COMMUNITY_CHAT_MODES.includes(r.mode as CommunityChatMode) ? r.mode as CommunityChatMode : base.mode;
  const picked = Array.isArray(r.picked)
    ? [...new Set(r.picked.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 40))].slice(0, COMMUNITY_CHAT_MAX_PICKED)
    : base.picked;
  return { mode, picked };
}

/** Welche Community-Chats gerade dazukommen: live, nicht man selbst, je nach Einstellung — die meisten Zuschauer zuerst. */
export function pickCommunityChats(
  live: { userId: string; name: string; twitchLogin: string; viewers: number }[],
  userId: string,
  config: CommunityChatConfig,
): ChatChannelRef[] {
  if (config.mode === "off") return [];
  const picked = new Set(config.picked);
  return live
    .filter(m => m.userId !== userId && (config.mode === "live" || picked.has(m.userId)))
    .sort((a, b) => b.viewers - a.viewers)
    .slice(0, COMMUNITY_CHAT_MAX)
    // Feste Reihenfolge nach Name, damit die Kanalfarben nicht springen, wenn sich Zuschauerzahlen ändern.
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(m => ({ login: m.twitchLogin.toLowerCase(), name: m.name }));
}

/** Kanäle eines Overlay-Chats: eigener bzw. gemeinsamer Chat zuerst, dann die Community-Chats (ohne Doppelte). */
export function overlayChatChannels(base: ChatChannelRef[], community: ChatChannelRef[]): ChatChannelRef[] {
  const seen = new Set(base.map(c => c.login));
  return [...base, ...community.filter(c => !seen.has(c.login) && seen.add(c.login))];
}
