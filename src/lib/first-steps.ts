// "Erste Schritte" auf der Startseite: bringt neue Mitglieder bis zu ihrem ersten Event. Reine
// Funktionen und Texte, getestet in first-steps.test.ts. Geladen wird in first-steps-load.ts.
//
// Wer spricht, richtet sich nach derselben Regel wie im Spiel (lib/omageddon/ally-stage.ts): Bis Kapitel 2
// für alle offen ist, hilft ALLY nicht mit, und die Texte sind neutral. Danach spricht erst der alte ALLY
// (siezt), nach dem Community-Ziel der echte. FIRST_STEPS_TEXT deshalb nicht in Client-Komponenten
// importieren, sonst steht sein Name schon vorher im Browser-Code.

import type { AllyStage } from "./omageddon/ally-stage";

export type FirstStepKey = "games" | "bio" | "signup" | "play";

/** So lange nach dem Beitritt gilt jemand als neu */
export const FIRST_STEPS_DAYS = 60;
/** So lange steht nach dem ersten Event noch "Geschafft" da */
export const FIRST_STEPS_DONE_DAYS = 7;
/** Weggeklickt */
export const FIRST_STEPS_COOKIE = "first_steps_hidden";

const DAY = 86_400_000;

export const isNewMember = (createdAt: Date, now: Date): boolean => now.getTime() - createdAt.getTime() < FIRST_STEPS_DAYS * DAY;

const STEPS: { key: FirstStepKey; title: string; href: string }[] = [
  { key: "games", title: "Sag uns, was du zockst", href: "/profile#favorite-games-section" },
  { key: "bio", title: "Stell dich kurz vor", href: "/profile?tab=settings#profile-editor" },
  { key: "signup", title: "Such dir ein Event aus", href: "/events" },
  { key: "play", title: "Sei dabei", href: "/events" },
];

type Texts = Record<FirstStepKey | "hello" | "done", string>;

export const FIRST_STEPS_TEXT: Record<AllyStage, Texts> = {
  geheim: {
    hello: "Schön, dass du da bist! So findest du schnell rein.",
    games: "Trag ein, was du gerade zockst.",
    bio: "Erzähl kurz, wer du bist.",
    signup: "Melde dich zu deinem ersten Event an.",
    play: "Spiel bei deinem ersten Event mit.",
    done: "Geschafft, willkommen bei OMA!",
  },
  alt: {
    hello: "Guten Tag, ich bin ALLY. Ich habe vier Schritte für Sie vorbereitet. Bitte nicht rennen.",
    games: "Was spielen Sie? Ich frage nur zu Ihrer Sicherheit.",
    bio: "Zwei Sätze genügen. Ich lege dann eine Akte an.",
    signup: "Dort sind andere Menschen. Ich habe das geprüft. Es ist erlaubt.",
    play: "Ich warte hier. Bitte kommen Sie heil zurück.",
    done: "Sie leben noch. Hervorragend.",
  },
  echt: {
    hello: "Hey, ich bin ALLY! Vier Schritte, dann bist du mittendrin.",
    games: "Was zockst du gerade? So finden dich die Richtigen.",
    bio: "Erzähl kurz von dir. Zwei Sätze reichen völlig.",
    signup: "Such dir eins aus. Alle hier haben mal neu angefangen.",
    play: "Viel Spaß! Spielen musst du selbst, aber du bist nicht allein.",
    done: "Du bist jetzt ein Ally. Wie ich, nur ohne Geweih.",
  },
};

/** Ein Event, für das man als Spieler angemeldet ist oder war */
export interface FirstStepsEvent { id: string; status: string; startAt: Date; completionData: string | null }

function wasThere(ev: FirstStepsEvent, userId: string): boolean {
  if (ev.status !== "finished") return false;
  try {
    const c = JSON.parse(ev.completionData || "{}") as { notHeld?: boolean; absentPlayerIds?: string[] | null; excludedUserIds?: string[] | null };
    return !c.notHeld && !c.absentPlayerIds?.includes(userId) && !c.excludedUserIds?.includes(userId);
  } catch { return true; }
}

const endedAt = (ev: FirstStepsEvent): number => {
  try {
    const at = Date.parse((JSON.parse(ev.completionData || "{}") as { lockedAt?: string }).lockedAt ?? "");
    if (!Number.isNaN(at)) return at;
  } catch { /* kaputte Daten: Startzeit */ }
  return ev.startAt.getTime();
};

export interface FirstStepsInput {
  userId: string;
  now: Date;
  stage: AllyStage;
  hasGames: boolean;
  hasBio: boolean;
  events: FirstStepsEvent[];
  /** Event, bei dem man auf der Warteliste steht oder auf die Bestätigung wartet */
  waitingFor: string | null;
  /** Einmalige Münzen für die Profil-Schritte */
  coins: Partial<Record<FirstStepKey, number>>;
}

export interface FirstStep { key: FirstStepKey; title: string; text: string; href: string; done: boolean; coins: number }
export interface FirstStepsView { stage: AllyStage; /** Das erste Event ist geschafft */ finished: boolean; message: string; steps: FirstStep[] }

/** null: nichts (mehr) anzuzeigen */
export function buildFirstSteps({ userId, now, stage, hasGames, hasBio, events, waitingFor, coins }: FirstStepsInput): FirstStepsView | null {
  const text = FIRST_STEPS_TEXT[stage];
  const played = events.filter((e) => wasThere(e, userId)).map(endedAt);
  if (played.length > 0) {
    return now.getTime() - Math.min(...played) < FIRST_STEPS_DONE_DAYS * DAY ? { stage, finished: true, message: text.done, steps: [] } : null;
  }
  const next = events.filter((e) => ["open", "active", "closed"].includes(e.status)).sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0]?.id ?? waitingFor;
  const done: Record<FirstStepKey, boolean> = { games: hasGames, bio: hasBio, signup: !!next, play: false };
  return {
    stage, finished: false, message: text.hello,
    steps: STEPS.map((s) => ({
      ...s, text: text[s.key], done: done[s.key], coins: done[s.key] ? 0 : coins[s.key] ?? 0,
      href: s.key === "play" && next ? `/tournament/${next}` : s.href,
    })),
  };
}
